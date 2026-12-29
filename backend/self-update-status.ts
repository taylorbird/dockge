import fs from "fs";
import path from "path";

/**
 * Shared between the server and the self-update helper container.
 * Keep this file free of other backend imports: the helper only needs Node built-ins.
 */

export type SelfUpdatePhase =
    // In progress
    "pulling" | "restarting" | "verifying" | "rolling-back" |
    // Finished
    "succeeded" | "up-to-date" | "rolled-back" | "failed";

export const FINISHED_PHASES : SelfUpdatePhase[] = [ "succeeded", "up-to-date", "rolled-back", "failed" ];

export interface SelfUpdateState {
    phase : SelfUpdatePhase;
    /** Version that was running when the update started */
    fromVersion : string;
    /** Why it failed or was rolled back */
    message? : string;
    /** Last log lines of the version that did not start */
    logs? : string;
    startedAt : string;
    updatedAt : string;
}

/** Everything the helper needs; passed as JSON in an environment variable */
export interface SelfUpdateJob {
    dataDir : string;
    project : string;
    service : string;
    workingDir : string;
    configFiles : string[];
    envFiles : string[];
    /** Image reference from the compose file, e.g. "taylorlbird/dockge:1" */
    image : string;
    /** Local tag that keeps the old image available for rollback */
    rollbackImage : string;
    newImageID : string;
    /** Rollback image of the update before this one, no longer needed afterwards */
    staleImageID? : string;
    state : SelfUpdateState;
}

export function isFinished(state : SelfUpdateState) : boolean {
    return FINISHED_PHASES.includes(state.phase);
}

function statePath(dataDir : string) : string {
    return path.join(dataDir, "self-update.json");
}

export function readState(dataDir : string) : SelfUpdateState | undefined {
    try {
        return JSON.parse(fs.readFileSync(statePath(dataDir), "utf-8"));
    } catch (_) {
        return undefined;
    }
}

export function writeState(dataDir : string, state : SelfUpdateState) {
    state.updatedAt = new Date().toISOString();
    const file = statePath(dataDir);
    // Rename, so a reader never sees a half-written file
    fs.writeFileSync(file + ".tmp", JSON.stringify(state, null, 4), {
        mode: 0o600,
    });
    fs.renameSync(file + ".tmp", file);
}
