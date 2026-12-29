import fs from "fs";
import yaml from "yaml";
import childProcessAsync from "promisify-child-process";
import { cleanLook, Look } from "../common/stack-look";
import { cleanTitle } from "../common/stack-title";
import { ValidationError } from "./util-server";

/**
 * What a stack row shows beyond its name: containers, how long they have been running, ports, last deploy, icons and a title.
 * Icons and the title live in the compose file under "x-dockge", which Docker Compose ignores, so they travel with the stack.
 */

/** Exit codes of a container that was asked to stop: SIGINT, SIGKILL, SIGTERM */
const STOPPED_EXIT_CODES = [ 130, 137, 143 ];
const ERROR_LINE_TTL_MS = 60 * 1000;
const ERROR_LINE_MAX_LENGTH = 200;

/**
 * running: everything that should run does
 * partial, unhealthy, starting: something needs a look
 * failed: nothing works
 * finished, stopped, inactive: off
 */
export type StackState = "running" | "partial" | "unhealthy" | "starting" | "failed" | "finished" | "stopped" | "inactive";

export interface ContainerInfo {
    id : string;
    service : string;
    state : string;
    exitCode : number;
    /** Result of the image's health check, if it has one */
    health? : "healthy" | "unhealthy" | "starting";
    image : string;
    /** From Docker, e.g. "41 days" while running, "20 minutes ago" after it stopped */
    since : string;
    ports : number[];
    createdAt : string;
}

interface ServiceMeta extends Look {
    image? : string;
    restart? : string;
}

export interface ComposeMeta {
    look : Look;
    title? : string;
    services : Record<string, ServiceMeta>;
    url? : string;
}

export interface StackInfo {
    state : StackState;
    since : string;
    deployedAt? : string;
    /** Display name, if the user gave it one */
    title? : string;
    look : Look;
    services : { name : string, state : string, look : Look, image? : string }[];
    ports : number[];
    /** First URL the user listed for this stack */
    url? : string;
    errorLine? : string;
}

/**
 * Parse one line of `docker ps` output, see getContainers()
 * @param line Tab-separated values
 * @returns Project name and container
 */
export function parseContainerLine(line : string) : { project : string, container : ContainerInfo } | null {
    const [ project, service, id, state, status, ports, createdAt, image ] = line.split("\t");
    if (!project || !createdAt) {
        return null;
    }

    const exit = /^(?:Exited|Restarting) \((\d+)\) ?(.*)$/.exec(status);
    const up = /^Up (.+?)(?: \([^)]*\))?$/.exec(status);
    const health = /\((?:health: )?(healthy|unhealthy|starting)\)$/.exec(status)?.[1] as ContainerInfo["health"];

    // "0.0.0.0:8080->80/tcp, [::]:8080->80/tcp, 9000/tcp": only published TCP ports, the first one of a range
    const published = new Set<number>();
    for (const match of (ports ?? "").matchAll(/:(\d+)(?:-\d+)?->[\d-]+\/tcp/g)) {
        published.add(Number(match[1]));
    }

    // "2026-12-28 23:50:34 +0000 UTC"
    const date = /^(\S+) (\S+) ([+-]\d{2})(\d{2})/.exec(createdAt);

    return {
        project,
        container: {
            id,
            service,
            state,
            exitCode: exit ? Number(exit[1]) : 0,
            health,
            image: image ?? "",
            since: up?.[1] ?? exit?.[2] ?? "",
            ports: [ ...published ],
            createdAt: date ? `${date[1]}T${date[2]}${date[3]}:${date[4]}` : "",
        },
    };
}

/**
 * Every Compose container on this host, with one Docker call
 * @returns Project name -> containers
 */
export async function getContainers() : Promise<Map<string, ContainerInfo[]>> {
    const label = (name : string) => `{{.Label "com.docker.compose.${name}"}}`;
    const res = await childProcessAsync.spawn("docker", [
        "ps", "--all", "--no-trunc",
        "--filter", "label=com.docker.compose.project",
        "--filter", "label=com.docker.compose.oneoff=False",
        "--format", [ label("project"), label("service"), "{{.ID}}", "{{.State}}", "{{.Status}}", "{{.Ports}}", "{{.CreatedAt}}", "{{.Image}}" ].join("\t"),
    ], {
        encoding: "utf-8",
        maxBuffer: 10 * 1024 * 1024,
    });

    const list = new Map<string, ContainerInfo[]>();
    for (const line of String(res.stdout ?? "").split("\n")) {
        const parsed = parseContainerLine(line);
        if (parsed) {
            list.set(parsed.project, [ ...(list.get(parsed.project) ?? []), parsed.container ]);
        }
    }
    return list;
}

const metaCache = new Map<string, { mtimeMs : number, meta : ComposeMeta }>();

/**
 * Icons, title, service names and restart policies from a compose file. Read again only when the file changed.
 * @param file Path of the compose file
 * @returns Meta, empty if the file cannot be read
 */
export function getComposeMeta(file : string) : ComposeMeta {
    const meta : ComposeMeta = {
        look: {},
        services: {},
    };

    try {
        const mtimeMs = fs.statSync(file).mtimeMs;
        const cached = metaCache.get(file);
        if (cached && cached.mtimeMs === mtimeMs) {
            return cached.meta;
        }

        const config = yaml.parse(fs.readFileSync(file, "utf-8")) ?? {};
        const own = config["x-dockge"] ?? {};
        meta.look = cleanLook(own);
        if (typeof own.title === "string") {
            // Written as "$$", see setTitleInCompose()
            meta.title = cleanTitle(own.title.replaceAll("$$", "$")) || undefined;
        }
        if (Array.isArray(own.urls) && typeof own.urls[0] === "string" && /^https?:\/\//.test(own.urls[0])) {
            meta.url = own.urls[0];
        }
        for (const [ name, service ] of Object.entries(config.services ?? {})) {
            const { restart, image } = (service ?? {}) as { restart? : unknown, image? : unknown };
            meta.services[name] = {
                ...cleanLook(own.services?.[name]),
                restart: typeof restart === "string" ? restart : undefined,
                image: typeof image === "string" ? image : undefined,
            };
        }
        metaCache.set(file, {
            mtimeMs,
            meta,
        });
    } catch (_) {
        // Missing or invalid file: the editor reports that, the row just shows less
    }
    return meta;
}

function isRunning(container : ContainerInfo) : boolean {
    return container.state === "running" || container.state === "paused";
}

function hasFailed(container : ContainerInfo) : boolean {
    return container.state === "restarting" || container.state === "dead"
        || (container.state === "exited" && container.exitCode !== 0 && !STOPPED_EXIT_CODES.includes(container.exitCode));
}

/**
 * Overall state of a stack. A job that ended normally does not count against the services still running.
 * @param containers Containers of the stack
 * @param meta Meta from its compose file
 * @returns State, and the container that explains it
 */
export function getState(containers : ContainerInfo[], meta : ComposeMeta) : { state : StackState, container? : ContainerInfo } {
    // Without a restart policy, ending with code 0 is what the container was meant to do
    const isDone = (c : ContainerInfo) => c.state === "exited" && c.exitCode === 0
        && [ undefined, "no", "on-failure" ].includes(meta.services[c.service]?.restart);

    const failed = containers.find(hasFailed);
    const running = containers.find(isRunning);

    if (!running) {
        const exited = containers.filter(c => c.state === "exited");
        if (failed) {
            return {
                state: "failed",
                container: failed,
            };
        }
        if (exited.length === 0) {
            return {
                state: "inactive",
            };
        }
        return {
            state: exited.every(isDone) ? "finished" : "stopped",
            container: exited[0],
        };
    }

    // Some of it runs: look for the part that does not
    const missing = failed ?? containers.find(c => !isRunning(c) && !isDone(c));
    if (missing) {
        return {
            state: "partial",
            container: missing,
        };
    }
    for (const health of [ "unhealthy", "starting" ] as const) {
        const container = containers.find(c => c.health === health);
        if (container) {
            return {
                state: health,
                container,
            };
        }
    }
    return {
        state: "running",
        container: running,
    };
}

const errorLines = new Map<string, { checkedAt : number, line : string }>();

/**
 * Last log line of a failed container. Kept for a minute, since the stack list is sent every few seconds.
 * @param id Container ID
 * @returns Line without colors, or undefined if there is none
 */
async function getErrorLine(id : string) : Promise<string | undefined> {
    const cached = errorLines.get(id);
    if (cached && Date.now() - cached.checkedAt < ERROR_LINE_TTL_MS) {
        return cached.line || undefined;
    }

    let line = "";
    try {
        const res = await childProcessAsync.spawn("docker", [ "logs", "--tail", "5", id ], {
            encoding: "utf-8",
        });
        line = (String(res.stdout ?? "") + "\n" + String(res.stderr ?? ""))
            // eslint-disable-next-line no-control-regex
            .replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "")
            .split("\n").map(text => text.trim()).filter(text => text !== "").pop() ?? "";
    } catch (_) {
        // The container was removed in the meantime
    }

    // Containers come and go; do not remember them forever
    for (const [ key, value ] of errorLines) {
        if (Date.now() - value.checkedAt > ERROR_LINE_TTL_MS) {
            errorLines.delete(key);
        }
    }
    errorLines.set(id, {
        checkedAt: Date.now(),
        line: line.slice(0, ERROR_LINE_MAX_LENGTH),
    });
    return line.slice(0, ERROR_LINE_MAX_LENGTH) || undefined;
}

export async function getStackInfo(containers : ContainerInfo[], meta : ComposeMeta) : Promise<StackInfo> {
    const { state, container } = getState(containers, meta);

    // Services from the compose file first, in its order, then any that only exist as containers
    const names = [ ...new Set([ ...Object.keys(meta.services), ...containers.map(c => c.service) ]) ];
    const created = containers.map(c => c.createdAt).filter(date => date !== "").sort();

    return {
        state,
        since: container?.since ?? "",
        deployedAt: created[created.length - 1],
        title: meta.title,
        look: meta.look,
        services: names.map(name => ({
            name,
            state: containers.find(c => c.service === name)?.state ?? "",
            look: cleanLook(meta.services[name]),
            image: meta.services[name]?.image ?? containers.find(c => c.service === name)?.image,
        })),
        ports: [ ...new Set(containers.filter(isRunning).flatMap(c => c.ports)) ].sort((a, b) => a - b),
        url: meta.url,
        errorLine: container && hasFailed(container) ? await getErrorLine(container.id) : undefined,
    };
}

function deleteIfEmpty(doc : yaml.Document, path : string[]) {
    const node = doc.getIn(path);
    if (yaml.isMap(node) && node.items.length === 0) {
        doc.deleteIn(path);
    }
}

/**
 * Change the "x-dockge" block of a compose file.
 * Only that block is rewritten, so the rest of the file keeps its exact formatting and comments.
 * @param text Current compose file
 * @param change Changes a document that holds only the block. Gets the whole compose file too, to check against.
 * @returns New compose file
 */
function changeOwnBlock(text : string, change : (block : yaml.Document, doc : yaml.Document) => void) : string {
    const doc = yaml.parseDocument(text);
    if (doc.errors.length > 0 || !yaml.isMap(doc.contents) || doc.contents.flow) {
        throw new ValidationError("The compose file cannot be read. Fix it first, then try again.");
    }

    // Take the existing block out of the text
    const pair = doc.contents.items.find(item => String(item.key) === "x-dockge");
    let start = text.length;
    let end = text.length;
    if (pair) {
        start = (pair.key as yaml.Scalar).range![0];
        const nextLine = text.indexOf("\n", start) + 1;
        end = (pair.value as yaml.Node | null)?.range?.[2] ?? (nextLine > 0 ? nextLine : text.length);
    }

    const block = yaml.parseDocument(pair ? text.slice(start, end) : "x-dockge: {}\n");
    if (!yaml.isMap(block.getIn([ "x-dockge" ]))) {
        block.setIn([ "x-dockge" ], block.createNode({}));
    }
    (block.getIn([ "x-dockge" ]) as yaml.YAMLMap).flow = false;

    change(block, doc);

    // Leave nothing empty behind
    deleteIfEmpty(block, [ "x-dockge", "services" ]);
    deleteIfEmpty(block, [ "x-dockge" ]);

    const newBlock = block.has("x-dockge") ? block.toString({ lineWidth: 0 }) : "";
    let before = text.slice(0, start);
    if (!pair && newBlock) {
        before = before.replace(/\n*$/, "\n\n");
    }
    const result = before + newBlock + text.slice(end);

    // Never write a file that means something else than before
    const rest = (source : string) => {
        const config = yaml.parse(source);
        delete config["x-dockge"];
        return JSON.stringify(config);
    };
    if (rest(result) !== rest(text)) {
        throw new Error("This change would have altered the rest of the compose file, so nothing was saved.");
    }
    return result;
}

/**
 * Set the icon and color of a stack or one of its services in a compose file
 * @param text Current compose file
 * @param service Service name, or undefined for the stack itself
 * @param look New look
 * @returns New compose file
 */
export function setLookInCompose(text : string, service : string | undefined, look : Look) : string {
    return changeOwnBlock(text, (block, doc) => {
        if (service !== undefined && !doc.hasIn([ "services", service ])) {
            throw new ValidationError("Service not found");
        }

        const at = service === undefined ? [ "x-dockge" ] : [ "x-dockge", "services", service ];
        if (service !== undefined && !yaml.isMap(block.getIn([ "x-dockge", "services" ]))) {
            block.setIn([ "x-dockge", "services" ], block.createNode({}));
        }
        if (service !== undefined && !yaml.isMap(block.getIn(at))) {
            block.setIn(at, block.createNode({}));
        }
        for (const key of [ "icon", "logo", "color" ] as const) {
            if (look[key]) {
                block.setIn([ ...at, key ], look[key]);
            } else {
                block.deleteIn([ ...at, key ]);
            }
        }
        deleteIfEmpty(block, at);
    });
}

/**
 * Set the title of a stack in a compose file
 * @param text Current compose file
 * @param title New title, empty to remove it
 * @returns New compose file
 */
export function setTitleInCompose(text : string, title : string) : string {
    const clean = cleanTitle(title);
    return changeOwnBlock(text, (block) => {
        if (clean) {
            // Docker Compose looks for variables in this block too, and refuses the whole file over a stray "$"
            block.setIn([ "x-dockge", "title" ], clean.replaceAll("$", "$$$$"));
        } else {
            block.deleteIn([ "x-dockge", "title" ]);
        }
    });
}
