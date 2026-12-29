# Dockge Development Environment & Socket Patterns

Durable technical learnings about local dev setup, socket seeding, live agent communication, and deployment patterns.

## Local Dev CORS & NODE_ENV

Dockge production backend rejects browser socket connections when the Origin header host doesn't match the Host header, and sends no CORS headers:
```
Origin (...) does not match host (...)
```

**Solution for local dev** (separate Vite frontend against containerized backend):
- Set `NODE_ENV=development` on the backend container
- This enables `cors: {origin: "*"}` and bypasses the origin check
- Alternative env var `UPTIME_KUMA_WS_ORIGIN_CHECK=bypass` skips the check but does NOT add CORS headers
- Node/socket.io scripts run outside the browser (no Origin header), so they connect regardless

## Vite Port Auto-Increment Behavior

Dev frontend (`npm run dev:frontend`) hard-codes backend at `location.hostname:5001` when `NODE_ENV=development`.

**Caveat**: Vite auto-increments its own port if 5000/5001 are busy. On macOS, AirPlay commonly holds 5000, so Vite may start at 5001 (colliding with the backend) or 5002+. Check the dev server startup log to confirm the frontend port.

## Socket.io Seeding (Headless Setup)

Dockge instances can be seeded programmatically without a browser UI via socket.io-client:
```javascript
// Emit sequence:
1. emit("setup", username, password)
2. emit("login", {username, password, token: ""})
3. emit("addAgent", {url, username, password, name})
```

**Important**: ESM scripts running outside the repo cannot use `NODE_PATH`; import socket.io-client by absolute path:
```javascript
import io from ".../node_modules/socket.io-client/build/esm/index.js"
```

## Self-Agent Pattern & Demo Fleets

A Dockge instance can add **itself** as an agent (url: `http://localhost:5001`) — useful to force `agentCount > 1` for UI testing without running multiple backends.

**Multi-agent demo fleet** (headless seeding):
- Run N dockge containers on one shared docker network
- Seed each with addAgent calls to the other containers' http://<container-name>:5001 endpoints
- **Caveat**: all containers share the host daemon, so `docker compose ls`-derived stack lists show every project on every agent as unmanaged entries (not just the agent's own)
- `extra/dev-fleet` replaces this hand-seeded approach (see Demo Fleet below).

## dockerStats Socket Event & Live Polling

The backend's `dockerStats` event (from upstream PR #700) runs `docker stats --format json --no-stream` and returns per-container stats:
```json
{
  Name: "container_name",
  CPUPerc: "0.12%",
  MemUsage: "4.5MiB / 7.6GiB",
  MemPerc: "0.06%",
  NetIO: "...",
  BlockIO: "..."
}
```

**Frontend polling pattern** (from Compose.vue):
```javascript
const stats = ref([])
const poll = () => {
  $root.emitAgent(agentKey, "dockerStats", (response) => {
    stats.value = response  // keyed by container name
    setTimeout(poll, 5000)  // 5s intervals
  })
}
```

For live server graphs: client-side rolling buffer of 120 samples = 10 minutes at 5s intervals. CPU = sum of per-container CPUPerc; Memory = sum of parsed MemUsage bytes.

## Docker CLI Config & Plugins (DOCKER_CONFIG)

- Dockge sets `DOCKER_CONFIG=<dataDir>/docker` at startup (unless already set), so registry credentials live in the persisted data volume.
- Relocating DOCKER_CONFIG hides CLI plugins installed under `~/.docker/cli-plugins` (Docker Desktop/OrbStack on macOS): `docker compose` and `docker buildx` become "unknown command". Startup symlinks `~/.docker/cli-plugins` and `~/.docker/contexts` into the new dir.
- In the Dockge image, compose comes from apt `docker-compose-plugin` in `/usr/libexec/docker/cli-plugins`, so it is unaffected. buildx is NOT installed in the image; `docker manifest` is.
- Every docker/compose spawn (childProcessAsync) and node-pty Terminal (defaults env to process.env) inherits DOCKER_CONFIG. Don't pass a custom env to spawns without preserving it.

## Registry Auth & Network Namespaces

- `docker login` / `docker pull` auth checks are performed by the **daemon** (host network namespace). Dockge's own registry HEAD lookups run **inside the Dockge container**, so a registry at `localhost:<port>` on the host is unreachable for lookups (shows "unknown") while pulls still work.
- Test trick: run the registry with `REGISTRY_HTTP_ADDR=:5055`, publish `5055:5055` and the Dockge port, then start Dockge with `--network container:<registry>` so `localhost:5055` works for both.
- `registry:2` with htpasswd uses a Basic auth challenge. Docker Hub and ghcr.io use the Bearer token flow (an anonymous token works for public images). Docker Hub HEAD requests don't count toward pull limits.
- When testing Dockge's registry login on macOS, use a fake HOME so the real `~/.docker` is untouched.

## Agent Socket Behavior

- Agents send `info` twice: before login with version hidden (undefined), then after login (afterLogin → sendInfo) with the version. Only forward string versions.
- Agents on older Dockge versions silently never call back for unknown socket events, so the UI must time out (used for the registries page: 10 s).

## Test Scripts (tsx)

- The repo is `"type": "module"`. tsx test scripts outside the repo must use `.mts`; otherwise they load as CJS and default imports like `promisify-child-process` come back undefined.
- Import node_modules by absolute path to the `.mjs` entry, and run tsx with `--tsconfig /Users/tbird/dev/dockge/tsconfig.json`.

## Agent Key Translation

- `agentList` and `agentStatusList` are keyed by endpoint: `""` (empty string) = local agent, or `"host:port"` = remote agent
- StackList groups use `"current"` for the local agent
- **Need to translate** between the two in code that switches between scopes (e.g., `"current"` ↔ `""`)

## Frontend Linting Rules

`eslint` is configured to cover only `**/*.{ts,vue}` (JSON files false-error).

**Enforcement**: `object-property-newline` — always run `npx eslint --fix` after adding object literals to components. Auto-gen output like `components.d.ts` may violate this but should be reverted anyway (check git diff).

## Dataviz Palette Validator Bands

For accessible color charts, use OKLCH lightness ranges validated via the dataviz skill:
- **Light mode**: L 0.43–0.77
- **Dark mode**: L 0.48–0.67

**Known failure**: Dockge's `$primary` color #74c2ff has contrast 1.93:1 against white (fails WCAG AA). Valid alternatives: #2e86d9 (light) / #3d90dc (dark) for stat charts.

## Demo Fleet (extra/dev-fleet)

`extra/dev-fleet/fleet.sh up | publish | ui | down` runs the demo fleet.
- Three fake servers, each a Docker-in-Docker container. Dockge never sees the Mac's own containers.
- App at http://localhost:5001 (no sign-in). Sign-in variant at http://localhost:5003. Hot reload (Vite) at 5173.
- `publish` builds the working tree and pushes it to the fleet's registry. Then use Update Dockge in the UI.
- The registry shares each server's network, so nested Docker reaches it as `localhost:5000` without TLS.
- The bridge-network demo server cannot check for updates, because Dockge's own lookup runs inside its container.

## Self-Update of the Dockge Container

- A container cannot replace itself: the command dies with it. Use a separate helper container with `--volumes-from` plus a read-only bind mount of the compose folder at the same path.
- Tag the old image before pulling. Otherwise it can be garbage collected once the tag moves.

## Container Exit Codes

- `docker stop` exit codes 130, 137 and 143 mean the container was asked to stop, not that it failed.
- Exit 0 without a restart policy means a finished job, not a crash.

## Login Rate Limit

- The login limit is 20 per minute per server. Every page load signs in to each agent that requires sign-in.
- Fast browser tests hit the limit, and the agent then shows offline.

## Vue Scoped Styles

- Scoped styles also match the root element of a child component. A generic class such as `.off` in a parent leaks into the child. Use a more specific selector.

## Frontend Build Notes

- A vite build rewrites `frontend/components.d.ts`. `extra/dev-fleet/fleet.sh` restores it. A new component needs its line in that file.

## Shell Notes

- zsh does not split unquoted variables into words, so `$CMD args` fails in ad hoc checks. Use a bash script file instead.
