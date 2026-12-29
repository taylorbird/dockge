/*
 * Optional display name of a stack. The stack's real name is its folder and Compose project name, which allows few characters.
 * Shared by the frontend and the backend.
 */

export const TITLE_MAX_LENGTH = 60;

/**
 * Make a title safe to show and store, since it may come from a hand-edited compose file
 * @param value Anything
 * @returns Title without control characters and line breaks, or "" if there is none
 */
export function cleanTitle(value : unknown) : string {
    if (typeof value !== "string") {
        return "";
    }
    const text = value.replace(/[\p{Cc}\u2028\u2029]/gu, "").trim();
    // By code point, so an emoji at the end is not cut in half
    return [ ...text ].slice(0, TITLE_MAX_LENGTH).join("").trim();
}
