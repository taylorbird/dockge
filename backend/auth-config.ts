import { log } from "./log";

const ON = [ "true", "1", "yes", "on" ];
const OFF = [ "", "false", "0", "no", "off" ];

/**
 * Whether people have to sign in, from DOCKGE_AUTH. Off unless it is set.
 * A value that is neither on nor off counts as on: a typo must not leave the server open.
 * @param value Value of the environment variable
 * @returns true if sign-in is required
 */
export function parseAuthEnabled(value : string | undefined) : boolean {
    const normalized = (value ?? "").trim().toLowerCase();
    if (!ON.includes(normalized) && !OFF.includes(normalized)) {
        log.warn("auth", `DOCKGE_AUTH="${value}" is not true or false. Requiring sign-in to be safe.`);
        return true;
    }
    return ON.includes(normalized);
}
