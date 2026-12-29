// Collects app logos for the stack list into frontend/src/assets/logos.json.
// Source: Simple Icons (https://simpleicons.org), CC0-1.0. The logos remain trademarks of their owners.
// To add one: put its slug in the list below and run `node extra/update-logos.mjs`.
import fs from "node:fs";
import path from "node:path";

const VERSION = "13.21.0";
const BASE = `https://cdn.jsdelivr.net/npm/simple-icons@${VERSION}`;

const SLUGS = `
actualbudget adguard airtable ansible apache apachecassandra apachekafka apachesolr appwrite audiobookshelf authelia authentik
baserow bitwarden bookstack caddy calibreweb changedetection cloudflare codeserver collaboraonline concourse consul couchbase
crowdsec deluge directus discourse docker dozzle drone duplicati eclipsemosquitto elasticsearch emby esphome etherpad excalidraw
filebrowser firefoxbrowser firefly fireflyiii forgejo freshrss frigate ghost gitea gitlab gotify grafana graylog grocy
handbrake hashicorp hedgedoc homarr homeassistant homebridge homepage immich influxdb invidious invoiceninja jellyfin jenkins jitsi joplin
kavita keycloak kibana komga kong lidarr logstash mariadb mastodon matomo matrix mattermost mealie meilisearch memcached
metabase minecraft minio mongodb mosquitto mqtt mysql n8n natsdotio navidrome neo4j netbox netdata nextcloud nginx nginxproxymanager ngrok nocodb
nodered ntfy obsidian octoprint odoo ollama onlyoffice openai openhab opensearch openvpn outline overseerr owncloud
paperlessngx peertube penpot photoprism pihole piwigo plausibleanalytics plex pocketbase portainer postgresql postman prometheus prowlarr proxmox
qbittorrent questdb rabbitmq radarr readarr readthedocs redis renovate rocketdotchat rss rustdesk sabnzbd scrutiny searxng selenium sentry
signal snipeit sonarqube sonarr stirlingpdf strapi supabase surrealdb synapse syncthing tailscale tautulli teamspeak telegraf telegram
timescale traccar traefikproxy traefikmesh transmission trilium typesense umami unifi unity unraid uptimekuma valkey vault vaultwarden vikunja
wallabag watchtower wekan wikidotjs wireguard woocommerce wordpress youtube zabbix zigbee zigbee2mqtt zulip zwave
`.trim().split(/\s+/);

const meta = await (await fetch(`${BASE}/_data/simple-icons.json`)).json();
const byTitle = new Map((meta.icons ?? meta).map(icon => [ icon.title, icon.hex ]));

const logos = {};
const missing = [];
for (let i = 0; i < SLUGS.length; i += 20) {
    await Promise.all(SLUGS.slice(i, i + 20).map(async (slug) => {
        const res = await fetch(`${BASE}/icons/${slug}.svg`);
        if (!res.ok) {
            missing.push(slug);
            return;
        }
        const svg = await res.text();
        const title = /<title>([^<]+)<\/title>/.exec(svg)[1].replace(/&amp;/g, "&");
        logos[slug] = {
            title,
            color: "#" + byTitle.get(title),
            path: / d="([^"]+)"/.exec(svg)[1],
        };
    }));
}

const file = path.join(import.meta.dirname, "../frontend/src/assets/logos.json");
const lines = Object.keys(logos).sort().map(slug => `    ${JSON.stringify(slug)}: ${JSON.stringify(logos[slug])}`);
fs.writeFileSync(file, `{\n${lines.join(",\n")}\n}\n`);
console.log(`${lines.length} logos, ${Math.round(fs.statSync(file).size / 1024)} KB`);
console.log("Not in Simple Icons:", missing.sort().join(" "));
