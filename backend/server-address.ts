import dns from "node:dns/promises";
import net from "node:net";
import { log } from "./log";

const LOOKUP_TIMEOUT_MS = 3000;

/**
 * IP address to show for a server
 * @param host Host name or IP, optionally with a port, e.g. "pi.local:5001" or "[fe80::1]:5001"
 * @returns IP address, or the host name if it cannot be resolved
 */
export async function getServerAddress(host : string) : Promise<string> {
    let hostname;
    try {
        hostname = new URL("http://" + host).hostname.replace(/^\[|\]$/g, "");
    } catch (_) {
        return host;
    }

    // An IP needs no lookup, and the IP of "localhost" says nothing
    if (net.isIP(hostname) || hostname === "localhost") {
        return hostname;
    }

    let timer : NodeJS.Timeout | undefined;
    try {
        const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("timed out")), LOOKUP_TIMEOUT_MS);
        });
        return (await Promise.race([ dns.lookup(hostname, { family: 4 }), timeout ])).address;
    } catch (e) {
        log.debug("server-address", `Cannot resolve ${hostname}: ${e instanceof Error ? e.message : e}`);
        return hostname;
    } finally {
        clearTimeout(timer);
    }
}
