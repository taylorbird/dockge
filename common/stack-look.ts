/*
 * Icons for stacks, containers, servers and the user, and colors for stacks.
 * Shared by the frontend (to draw them) and the backend (to validate them).
 */

/** A choice of symbol and color. Without a symbol, the logo of the Docker image is shown, or else the first letters of the name. */
export interface Look {
    /** One of LOOK_ICONS, or "letters" to never show a logo */
    icon? : string;
    /** Name of a logo in frontend/src/assets/logos.json */
    logo? : string;
    /** Only used for stacks */
    color? : string;
}

export const LOOK_COLORS : Record<string, string> = {
    sky: "#74c2ff",
    mint: "#7fe3a5",
    coral: "#ff9184",
    sun: "#ffcb57",
    violet: "#b9a5ff",
    pink: "#ff9fcf",
    teal: "#5fdcd6",
    orange: "#ffad66",
};

/** Picked automatically. Leaves out the ones that look like a status: green, yellow and red. */
const AUTO_COLORS = [ "sky", "violet", "pink", "teal", "orange" ];

/** Font Awesome icon names. An icon added here must also be imported in frontend/src/icon.ts. */
export const LOOK_ICONS = [
    "house", "images", "film", "music", "book", "camera", "gamepad", "video",
    "globe", "cloud", "shield-halved", "lock", "network-wired", "wifi", "server", "database",
    "box-archive", "download", "envelope", "calendar", "chart-line", "gear", "bolt", "robot",
    "door-closed", "temperature-half", "lightbulb", "car", "utensils", "mug-hot", "leaf", "heart",
    "flask", "rocket", "ghost", "cat",
];

/**
 * Color for a stack without a chosen one. Depends only on the name, so it never changes.
 * @param name Stack name
 * @returns Key of LOOK_COLORS
 */
export function autoColor(name : string) : string {
    let hash = 7;
    for (const char of name) {
        hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    }
    return AUTO_COLORS[hash % AUTO_COLORS.length];
}

/**
 * Letters shown when there is no icon, e.g. "old-experiment" -> "OE", "redis" -> "RE"
 * @param name Stack, container or server name
 * @returns Two letters (one for a single-character name)
 */
export function initials(name : string) : string {
    const words = name.split(/[^\p{L}\p{N}]+/u).filter(word => word !== "");
    const letters = words.length > 1 ? words[0].charAt(0) + words[1].charAt(0) : (words[0] ?? "?").slice(0, 2);
    return letters.toUpperCase();
}

/**
 * Keep only valid choices, since they may come from a hand-edited compose file
 * @param value Anything
 * @returns Valid look, possibly empty
 */
export function cleanLook(value : unknown) : Look {
    const look : Look = {};
    if (value && typeof value === "object") {
        const { icon, logo, color } = value as Record<string, unknown>;
        if (typeof icon === "string" && (icon === "letters" || LOOK_ICONS.includes(icon))) {
            look.icon = icon;
        } else if (typeof logo === "string" && /^[a-z0-9]{1,60}$/.test(logo)) {
            look.logo = logo;
        }
        if (typeof color === "string" && Object.prototype.hasOwnProperty.call(LOOK_COLORS, color)) {
            look.color = color;
        }
    }
    return look;
}
