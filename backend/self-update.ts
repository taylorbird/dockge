import fs from "fs";
import os from "os";
import path from "path";
import childProcessAsync from "promisify-child-process";
import { R } from "redbean-node";
import packageJSON from "../package.json";
import { log } from "./log";
import { getLocalDigests, getRemoteDigest, parseImageRef } from "./image-update-checker";
import { isFinished, readState, SelfUpdateJob, SelfUpdateState, writeState } from "./self-update-status";

/**
 * Dockge updating itself.
 * A container cannot replace itself: the command doing it dies with the container. So this pulls the new image and
 * backs up the database, then hands over to a separate container running self-update-helper.ts.
 */

const HELPER_NAME = "dockge-self-updater";
/** Keeps the old image while pulling, before we know whether there is anything new */
const PENDING_IMAGE = "dockge-self-update:pending";
const ROLLBACK_IMAGE = "dockge-self-update:previous";
const BACKUPS_TO_KEEP = 3;
const REMOTE_CHECK_TTL_MS = 60 * 1000;

interface SelfContainer {
    id : string;
    image : string;
    imageID : string;
    project : string;
    service : string;
    workingDir : string;
    configFiles : string[];
    envFiles : string[];
}

export interface SelfUpdateInfo {
    supported : boolean;
    /** Why this server cannot update itself */
    unsupportedReason? : string;
    image? : string;
    /** undefined = could not be determined */
    updateAvailable? : boolean;
    inProgress : boolean;
    state? : SelfUpdateState;
}

let running = false;
let remoteCheck : { imageID : string, checkedAt : number, updateAvailable? : boolean } | undefined;

async function docker(...args : string[]) : Promise<string> {
    try {
        const res = await childProcessAsync.spawn("docker", args, {
            encoding: "utf-8",
            maxBuffer: 10 * 1024 * 1024,
        });
        return String(res.stdout ?? "").trim();
    } catch (e) {
        const stderr = String((e as { stderr? : unknown })?.stderr ?? "").trim();
        throw new Error(stderr || (e instanceof Error ? e.message : String(e)));
    }
}

async function getImageID(image : string) : Promise<string | undefined> {
    try {
        return await docker("image", "inspect", "--format", "{{.Id}}", image);
    } catch (_) {
        return undefined;
    }
}

/**
 * IDs this container may be known by: the hostname (Docker's default), or the ID in the paths Docker mounts into it
 */
function getSelfIDCandidates() : string[] {
    const candidates : string[] = [];
    try {
        const match = /\/containers\/([0-9a-f]{64})\//.exec(fs.readFileSync("/proc/self/mountinfo", "utf-8"));
        if (match) {
            candidates.push(match[1]);
        }
    } catch (_) {
        // Not Linux
    }
    if (/^[0-9a-f]{12}$/.test(os.hostname())) {
        candidates.push(os.hostname());
    }
    return candidates;
}

function splitLabel(value : string | undefined) : string[] {
    return (value ?? "").split(",").map(s => s.trim()).filter(s => s !== "");
}

/**
 * Find the container this process runs in and how Compose created it
 * @param dataDir Dockge data dir
 * @returns Container details
 * @throws {Error} With the reason, if this server cannot update itself
 */
async function getSelfContainer(dataDir : string) : Promise<SelfContainer> {
    if (process.env.DOCKER_HOST && !process.env.DOCKER_HOST.startsWith("unix://")) {
        throw new Error("Dockge reaches Docker over the network (DOCKER_HOST), which self-update does not support.");
    }

    let info;
    for (const id of getSelfIDCandidates()) {
        try {
            info = JSON.parse(await docker("inspect", "--type", "container", "--format", "{{json .}}", id));
            break;
        } catch (_) {
            // Try the next one
        }
    }
    if (!info) {
        throw new Error("Dockge is not running in a Docker container on this server.");
    }

    const labels = info.Config.Labels ?? {};
    const project = labels["com.docker.compose.project"];
    const service = labels["com.docker.compose.service"];
    const workingDir = labels["com.docker.compose.project.working_dir"];
    const configFiles = splitLabel(labels["com.docker.compose.project.config_files"]);
    if (!project || !service || !workingDir || configFiles.length === 0) {
        throw new Error("Dockge was not started with Docker Compose on this server.");
    }

    const envFiles = splitLabel(labels["com.docker.compose.project.environment_file"]);
    if ([ workingDir, ...configFiles, ...envFiles ].some(p => !path.isAbsolute(p) || path.dirname(p) === p)
        || [ ...configFiles, ...envFiles ].some(p => path.dirname(p) === "/")) {
        throw new Error("Dockge's compose file is in a location self-update does not support.");
    }

    const image : string = info.Config.Image;
    if (!parseImageRef(image) || image.startsWith("sha256:")) {
        throw new Error("Dockge's compose file pins the image by digest, so there is no tag to update from.");
    }

    // Recreating the container would lose a data dir that only exists inside it
    const resolvedDataDir = path.resolve(dataDir);
    const mounts : { Destination : string }[] = info.Mounts ?? [];
    if (!mounts.some(m => resolvedDataDir === m.Destination || resolvedDataDir.startsWith(m.Destination + "/"))) {
        throw new Error("Dockge's data directory is not on a volume, so replacing the container would lose it.");
    }

    return {
        id: info.Id,
        image,
        imageID: info.Image,
        project,
        service,
        workingDir,
        configFiles,
        envFiles,
    };
}

async function isHelperRunning() : Promise<boolean> {
    return (await docker("ps", "--quiet", "--filter", `name=^/?${HELPER_NAME}$`)) !== "";
}

/**
 * Whether the registry has a different image behind Dockge's own tag
 * @param self This container
 * @returns undefined if the registry cannot tell
 */
async function checkRemote(self : SelfContainer) : Promise<boolean | undefined> {
    if (remoteCheck && remoteCheck.imageID === self.imageID && Date.now() - remoteCheck.checkedAt < REMOTE_CHECK_TTL_MS) {
        return remoteCheck.updateAvailable;
    }

    let updateAvailable : boolean | undefined;
    try {
        const local = await getLocalDigests(self.imageID);
        if (local.length > 0) {
            updateAvailable = !local.includes(await getRemoteDigest(parseImageRef(self.image)!));
        }
    } catch (e) {
        log.debug("self-update", `Cannot check ${self.image}: ${e instanceof Error ? e.message : e}`);
    }

    remoteCheck = {
        imageID: self.imageID,
        checkedAt: Date.now(),
        updateAvailable,
    };
    return updateAvailable;
}

/**
 * Current state, for the UI
 * @param dataDir Dockge data dir
 * @returns Info
 */
export async function getSelfUpdateInfo(dataDir : string) : Promise<SelfUpdateInfo> {
    let state = readState(dataDir);
    let inProgress = false;

    if (state && !isFinished(state)) {
        inProgress = running || await isHelperRunning();
        if (!inProgress) {
            // The helper may have finished between the two checks
            state = readState(dataDir);
            if (state && !isFinished(state)) {
                state.phase = "failed";
                state.message = "The update was interrupted.";
                writeState(dataDir, state);
            }
        }
    }

    // Skip the slower checks while the UI polls for progress
    if (inProgress) {
        return {
            supported: true,
            inProgress,
            state,
        };
    }

    try {
        const self = await getSelfContainer(dataDir);
        return {
            supported: true,
            image: self.image,
            updateAvailable: await checkRemote(self),
            inProgress,
            state,
        };
    } catch (e) {
        return {
            supported: false,
            unsupportedReason: e instanceof Error ? e.message : String(e),
            inProgress,
            state,
        };
    }
}

/**
 * Copy the database next to itself before a new version may migrate it
 * @param dataDir Dockge data dir
 */
async function backupDatabase(dataDir : string) {
    const dir = path.join(path.resolve(dataDir), "backup");
    fs.mkdirSync(dir, {
        recursive: true,
        mode: 0o700,
    });

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const file = path.join(dir, `dockge-${stamp}-${packageJSON.version}.db`);
    // Unlike copying the file, this is consistent while the database is in use
    await R.exec("VACUUM INTO ?", [ file ]);
    fs.chmodSync(file, 0o600);

    // The names start with the date, so they sort oldest first
    const backups = fs.readdirSync(dir).filter(name => /^dockge-\d{4}-.*\.db$/.test(name)).sort();
    for (const name of backups.slice(0, -BACKUPS_TO_KEEP)) {
        fs.unlinkSync(path.join(dir, name));
    }
    log.info("self-update", `Database backed up to ${file}`);
}

async function startHelper(job : SelfUpdateJob, selfID : string) {
    // Compose must see its files at their host paths. --mount fails on a missing path, where --volume would create it.
    const dirs = new Set([ job.workingDir, ...[ ...job.configFiles, ...job.envFiles ].map(file => path.dirname(file)) ]);

    const env = [ "--env", `DOCKGE_SELF_UPDATE_JOB=${JSON.stringify(job)}` ];
    for (const name of [ "DOCKER_HOST", "DOCKGE_SELF_UPDATE_TIMEOUT_MS" ]) {
        if (process.env[name]) {
            env.push("--env", `${name}=${process.env[name]}`);
        }
    }

    await docker(
        "run", "--detach", "--rm",
        "--name", HELPER_NAME,
        "--pull", "never",
        "--network", "none",
        "--no-healthcheck",
        // The Docker socket and the data dir, exactly as Dockge has them
        "--volumes-from", selfID,
        ...[ ...dirs ].flatMap(dir => [ "--mount", `type=bind,source=${dir},target=${dir},readonly` ]),
        ...env,
        // The version that is running now, since the new one is not proven yet
        ROLLBACK_IMAGE,
        "tsx", "./backend/self-update-helper.ts",
    );
}

async function runUpdate(dataDir : string, self : SelfContainer, state : SelfUpdateState) {
    await docker("tag", self.imageID, PENDING_IMAGE);
    try {
        await docker("pull", "--quiet", self.image);

        const newImageID = await getImageID(self.image);
        if (!newImageID) {
            throw new Error(`${self.image} is missing after pulling it.`);
        }
        remoteCheck = undefined;

        if (newImageID === self.imageID) {
            state.phase = "up-to-date";
            writeState(dataDir, state);
            return;
        }

        await backupDatabase(dataDir);

        const previousID = await getImageID(ROLLBACK_IMAGE);
        await docker("tag", self.imageID, ROLLBACK_IMAGE);

        state.phase = "restarting";
        writeState(dataDir, state);
        log.info("self-update", `Updating ${self.image}: ${self.imageID} -> ${newImageID}`);

        await startHelper({
            dataDir: path.resolve(dataDir),
            project: self.project,
            service: self.service,
            workingDir: self.workingDir,
            configFiles: self.configFiles,
            envFiles: self.envFiles,
            image: self.image,
            rollbackImage: ROLLBACK_IMAGE,
            newImageID,
            staleImageID: previousID !== self.imageID && previousID !== newImageID ? previousID : undefined,
            state,
        }, self.id);
    } finally {
        await docker("image", "rm", PENDING_IMAGE).catch((e) => log.debug("self-update", e.message));
    }
}

/**
 * Start updating this Dockge. Resolves once the update has started; progress is available from getSelfUpdateInfo().
 * @param dataDir Dockge data dir
 */
export async function startSelfUpdate(dataDir : string) {
    if (running) {
        throw new Error("An update is already running.");
    }
    running = true;

    let self : SelfContainer;
    let state : SelfUpdateState;
    try {
        if (await isHelperRunning()) {
            throw new Error("An update is already running.");
        }
        self = await getSelfContainer(dataDir);
        const now = new Date().toISOString();
        state = {
            phase: "pulling",
            fromVersion: packageJSON.version,
            startedAt: now,
            updatedAt: now,
        };
        writeState(dataDir, state);
    } catch (e) {
        running = false;
        throw e;
    }

    // Pulling can take minutes, so do not keep the caller waiting
    runUpdate(dataDir, self, state).catch((e) => {
        log.error("self-update", e);
        state.phase = "failed";
        state.message = e instanceof Error ? e.message : String(e);
        writeState(dataDir, state);
    }).finally(() => {
        running = false;
    });
}
