import { execFile } from "child_process";
import { promisify } from "util";
import { SelfUpdateJob, SelfUpdatePhase, writeState } from "./self-update-status";

/**
 * Runs in its own short-lived container (started by self-update.ts), so it survives Dockge being replaced.
 * Recreates the Dockge service on the already pulled image, checks that it answers, and otherwise puts the old image back.
 */

const execFileAsync = promisify(execFile);

/** Time for a new version to start, including database migrations on a slow host */
const HEALTH_TIMEOUT_MS = Number(process.env.DOCKGE_SELF_UPDATE_TIMEOUT_MS) || 3 * 60 * 1000;
const HEALTH_INTERVAL_MS = 3 * 1000;
const MAX_RESTARTS = 3;

const job : SelfUpdateJob = JSON.parse(process.env.DOCKGE_SELF_UPDATE_JOB ?? "");

function sleep(ms : number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function setPhase(phase : SelfUpdatePhase, message? : string) {
    console.log(phase + (message ? ": " + message : ""));
    job.state.phase = phase;
    if (message) {
        job.state.message = message;
    }
    try {
        writeState(job.dataDir, job.state);
    } catch (e) {
        // Reporting must never stop the swap or the rollback
        console.error("Cannot write the update state", e);
    }
}

function errorText(e : unknown) : string {
    const stderr = (e as { stderr? : string })?.stderr?.trim();
    return stderr || (e instanceof Error ? e.message : String(e));
}

async function docker(...args : string[]) : Promise<string> {
    const res = await execFileAsync("docker", args, {
        maxBuffer: 10 * 1024 * 1024,
    });
    return res.stdout.trim();
}

async function composeUp(...extraArgs : string[]) {
    await docker(
        "compose",
        "--project-name", job.project,
        "--project-directory", job.workingDir,
        ...job.configFiles.flatMap(file => [ "--file", file ]),
        ...job.envFiles.flatMap(file => [ "--env-file", file ]),
        "up", "--detach", "--no-deps", "--no-build", "--pull", "never",
        ...extraArgs,
        job.service,
    );
}

async function findContainer() : Promise<string | undefined> {
    const ids = await docker(
        "ps", "--all", "--quiet", "--no-trunc",
        "--filter", `label=com.docker.compose.project=${job.project}`,
        "--filter", `label=com.docker.compose.service=${job.service}`,
        "--filter", "label=com.docker.compose.oneoff=False",
    );
    return ids.split("\n")[0] || undefined;
}

/**
 * Wait until Dockge answers its own health check
 * @param expectedImageID Image the container must be running, if known
 * @returns undefined when healthy, otherwise the reason
 */
async function waitUntilHealthy(expectedImageID? : string) : Promise<string | undefined> {
    const deadline = Date.now() + HEALTH_TIMEOUT_MS;
    let reason = "it did not start";
    let passes = 0;

    while (Date.now() < deadline) {
        await sleep(HEALTH_INTERVAL_MS);
        try {
            const id = await findContainer();
            if (!id) {
                reason = "its container is missing";
                passes = 0;
                continue;
            }

            const info = JSON.parse(await docker("inspect", "--format", "{{json .}}", id));
            if (expectedImageID && info.Image !== expectedImageID) {
                return "the container was not recreated on the new image";
            }
            if (info.RestartCount >= MAX_RESTARTS) {
                return "it keeps crashing on startup";
            }
            if (!info.State.Running || info.State.Restarting) {
                reason = `its container is ${info.State.Status}`;
                passes = 0;
                continue;
            }

            reason = "it did not answer its health check in time";
            await docker("exec", id, "extra/healthcheck");

            // Twice in a row, so a version that answers once and then crashes does not count
            if (++passes >= 2) {
                return undefined;
            }
        } catch (_) {
            passes = 0;
        }
    }
    return reason;
}

async function captureLogs() {
    try {
        const id = await findContainer();
        if (id) {
            const res = await execFileAsync("docker", [ "logs", "--tail", "40", id ]);
            job.state.logs = (res.stdout + res.stderr).trim().slice(-8000);
        }
    } catch (_) {
        // Logs are only a hint
    }
}

async function isOldVersionRunning() : Promise<boolean> {
    const id = await findContainer();
    if (!id) {
        return false;
    }
    const oldImageID = await docker("image", "inspect", "--format", "{{.Id}}", job.rollbackImage);
    return await docker("inspect", "--format", "{{.State.Running}} {{.Image}}", id) === `true ${oldImageID}`;
}

async function removeImage(image : string) {
    await docker("image", "rm", image).catch(() => {
        // Still used by something else
    });
}

async function removeStaleImage() {
    if (job.staleImageID) {
        await removeImage(job.staleImageID);
    }
}

async function rollBack(reason : string) {
    setPhase("rolling-back", reason);

    try {
        await docker("tag", job.rollbackImage, job.image);
        // If Compose failed before touching the old container (e.g. a broken compose file), there is nothing to put back
        if (!await isOldVersionRunning()) {
            await captureLogs();
            await composeUp("--force-recreate");
        }
    } catch (e) {
        setPhase("failed", `${reason} Putting the old version back also failed: ${errorText(e)}`);
        return;
    }

    const problem = await waitUntilHealthy();
    if (problem) {
        setPhase("failed", `${reason} The old version was put back, but ${problem}.`);
    } else {
        setPhase("rolled-back", reason);
        await removeImage(job.newImageID);
        await removeStaleImage();
    }
}

async function main() {
    // Let the running Dockge deliver its last status to the browser
    await sleep(2000);

    setPhase("restarting");
    try {
        await composeUp();
    } catch (e) {
        await rollBack(`Docker Compose could not start the new version: ${errorText(e)}`);
        return;
    }

    setPhase("verifying");
    const problem = await waitUntilHealthy(job.newImageID);
    if (problem) {
        await rollBack(`The new version was not healthy: ${problem}.`);
        return;
    }

    setPhase("succeeded");
    await removeStaleImage();
}

main().catch(async (e) => {
    console.error(e);
    setPhase("failed", errorText(e));
    process.exitCode = 1;
});
