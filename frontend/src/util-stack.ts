import { CREATED_FILE, CREATED_STACK, EXITED, RUNNING } from "../../common/util-common";

/**
 * State of a stack for display
 * @param stack Stack from the stack list
 * @returns A StackState from backend/stack-info.ts, or unknown
 */
export function stackState(stack) : string {
    if (stack?.info) {
        return stack.info.state;
    }
    // Servers with an older Dockge only send the number
    switch (stack?.status) {
        case RUNNING:
            return "running";
        case EXITED:
            return "stopped";
        case CREATED_FILE:
        case CREATED_STACK:
            return "inactive";
        default:
            return "unknown";
    }
}

/** States that share a color and a filter. Each group is named after one of its states. */
export const STATE_GROUPS : Record<string, string[]> = {
    running: [ "running" ],
    partial: [ "partial", "unhealthy", "starting" ],
    failed: [ "failed" ],
    stopped: [ "finished", "stopped", "inactive", "unknown" ],
};

/**
 * Whether a stack is in one of the groups of states
 * @param stack Stack from the stack list
 * @param group Key of STATE_GROUPS
 * @returns true if it is
 */
export function inStateGroup(stack, group : string) : boolean {
    return STATE_GROUPS[group].includes(stackState(stack));
}

/**
 * Whether nothing of a stack is running, without that being a problem
 * @param stack Stack from the stack list
 * @returns true if it is off or finished
 */
export function isOff(stack) : boolean {
    return inStateGroup(stack, "stopped");
}

export function stackURL(stack) : string {
    return `/compose/${stack.name}` + (stack.endpoint ? `/${stack.endpoint}` : "");
}

/**
 * Name of a stack for display. URLs and requests need the real one, stack.name.
 * @param stack Stack from the stack list
 * @returns The title the user gave it, or else its name
 */
export function stackTitle(stack) : string {
    return stack.info?.title || stack.name;
}

/**
 * Sort stacks by the name shown, ignoring case
 * @param a Stack
 * @param b Stack
 * @returns Negative if a comes first
 */
export function compareStacks(a, b) : number {
    return stackTitle(a).localeCompare(stackTitle(b), undefined, { sensitivity: "accent" }) || a.name.localeCompare(b.name);
}
