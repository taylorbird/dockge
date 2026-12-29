import logos from "./assets/logos.json";
import { autoColor, cleanLook, Look, LOOK_COLORS } from "../../common/stack-look";

export interface Logo {
    title : string;
    color : string;
    path : string;
}

const LOGOS = logos as Record<string, Logo>;

/** Image names that differ from the logo's name */
const ALIASES : Record<string, string> = {
    adguardhome: "adguard",
    cloudflared: "cloudflare",
    codercodeserver: "coder",
    collabora: "collaboraonline",
    firefox: "firefoxbrowser",
    mongo: "mongodb",
    mongoexpress: "mongodb",
    nats: "natsdotio",
    nginxproxymanager: "nginxproxymanager",
    paperless: "paperlessngx",
    pgadmin4: "postgresql",
    plexinc: "plex",
    pmsdocker: "plex",
    postgres: "postgresql",
    postgis: "postgresql",
    rocketchat: "rocketdotchat",
    timescaledb: "timescale",
    traefik: "traefikproxy",
    wgeasy: "wireguard",
    wiki: "wikidotjs",
};

/** Usually there to support the app the stack is about */
const HELPERS = new Set([
    "caddy", "couchbase", "docker", "elasticsearch", "influxdb", "mariadb", "meilisearch", "mongodb", "mysql", "nginx",
    "postgresql", "rabbitmq", "redis", "tailscale", "timescale", "traefikproxy", "cloudflare", "valkey",
]);

/** Words around the app's name, as in "immich-server" or "portainer-ce" */
const EXTRA_WORDS = [ "server", "web", "webserver", "app", "ce", "ee", "oss", "docker", "core", "backend", "frontend", "ui", "latest" ];

export function getLogo(slug? : string) : Logo | undefined {
    return slug && Object.prototype.hasOwnProperty.call(LOGOS, slug) ? LOGOS[slug] : undefined;
}

export function searchLogos(text : string) : { slug : string, title : string }[] {
    const search = text.trim().toLowerCase();
    return Object.entries(LOGOS)
        .filter(([ slug, logo ]) => search === "" || slug.includes(search) || logo.title.toLowerCase().includes(search))
        .map(([ slug, logo ]) => ({
            slug,
            title: logo.title,
        }))
        .sort((a, b) => a.title.localeCompare(b.title));
}

/**
 * Logo that belongs to a Docker image
 * @param image e.g. "ghcr.io/immich-app/immich-server:release"
 * @returns Slug, or undefined if there is none
 */
export function logoOfImage(image? : string) : string | undefined {
    if (!image) {
        return undefined;
    }
    // Drop the digest and the tag, then look at the image name first and its owner second
    const name = image.split("@")[0].replace(/:[^/]*$/, "").toLowerCase();
    const parts = name.split("/").filter(part => !/[.:]/.test(part) && part !== "localhost").reverse();

    for (const part of parts.slice(0, 2)) {
        const words = part.split(/[-_.]+/).filter(word => word !== "");
        const candidates = [ words.join(""), words.filter(word => !EXTRA_WORDS.includes(word)).join("") ];
        for (const candidate of candidates) {
            const slug = Object.prototype.hasOwnProperty.call(ALIASES, candidate) ? ALIASES[candidate] : candidate;
            if (getLogo(slug)) {
                return slug;
            }
        }
    }
    return undefined;
}

/**
 * What to draw for something: the user's choice first, then the logo of its image, then letters
 * @param look Choice from the compose file
 * @param images Images to recognize, most important first
 * @returns Slug of a logo, or name of an icon, or neither for letters
 */
export function resolveSymbol(look : Look | undefined | null, images : (string | undefined)[] = []) : { logo? : string, icon? : string } {
    const { icon, logo } = cleanLook(look);
    if (icon) {
        return icon === "letters" ? {} : { icon };
    }
    if (getLogo(logo)) {
        return { logo };
    }
    const found = images.map(logoOfImage).filter((slug) : slug is string => slug !== undefined);
    return {
        logo: found.find(slug => !HELPERS.has(slug)) ?? found[0],
    };
}

/**
 * Color of a stack: chosen, from its logo, or from its name
 * @param stack Stack from the stack list
 * @returns CSS color
 */
export function stackColor(stack) : string {
    const look = cleanLook(stack?.info?.look);
    if (look.color) {
        return LOOK_COLORS[look.color];
    }
    const logo = getLogo(resolveSymbol(look, stackImages(stack)).logo);
    return logo && !isNearlyBlack(logo.color) ? logo.color : LOOK_COLORS[autoColor(stack?.name ?? "")];
}

export function stackImages(stack) : string[] {
    return (stack?.info?.services ?? []).map(service => service.image);
}

/** Such a logo would make the block disappear on the dark theme */
function isNearlyBlack(hex : string) : boolean {
    return [ 1, 3, 5 ].every(at => parseInt(hex.slice(at, at + 2), 16) < 0x40);
}
