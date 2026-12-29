# Open Questions

## Open
- Commit and push now, before the 1.5.0-tbird.7 release? (2026-12-29)
- Which Pis need `DOCKGE_AUTH=true` set before their update? Any Pi reachable from outside the home. (2026-12-29)
- Should the browser checks become a permanent test in the repo? Today they are throwaway scripts. (2026-12-29)
- New name for the hard fork, whenever the user wants one. (2026-12-29)
- Should image-update results persist across restarts? Currently in memory, so flags are absent until the first check ~1 min after start. (2026-10-21)
- Should the fork re-add a CI workflow (nightly/release) targeting the `taylorlbird` namespace, or stay CI-free? (deferred 2026-07-08)
- Full independence: build our own `taylorlbird` base/healthcheck images, or keep depending on `louislam` public base layers at build time?

## Resolved
- Docker Hub namespace for the fork? → `taylorlbird` (2026-07-08)
- Remove vs disable-in-place the CI workflows? → Delete them; recover from git history if revisited (2026-07-08)
- Do we want a full rebrand of the app / remaining `louislam/dockge` GitHub URLs and in-app update-check links? → NO rebrand; keep the name "Dockge" (2026-07-08)
- Misbehaving global git hook → Fixed via if-conditions in `~/.claude/settings.json` (2026-07-08)
- Sidebar agent friendly-name display → Done (2026-07-08)
- About-page version display (fork version + "Based on Dockge" base version; mismatch warning removed) → Done (2026-07-08)
- Stack version management phase 2 (semver tag bumps, compose history, auto-update)? → Saved as GitHub issues #4 (compose file history with restore) and #5 (scheduled updates per stack). Semver tag bump detection is not planned. (2026-12-28)
- Clear agentVersionList entries when an agent is removed? → Done in ServerDetail.vue removeAgent (2026-12-28)
- Implement backend metrics history (sampler + SQLite store + query API) for server graphs? → Not wanted now. The user removed CPU and memory from the server pages (2026-12-28)
