# Current Work

**Project**: Dockge (personal hard fork)
**Objective**: Run a personal fork of Dockge with its own interface, and publish arm64 images to the `taylorlbird` Docker Hub namespace for Raspberry Pi 4/5 deployment. Stacks must keep running if the app is removed (thin overlay).

## Constraints
Full ledger: .claude/work/constraints.md.
- Docker Hub namespace is `taylorlbird` (WITH an L); GitHub fork is `taylorbird` (NO L). Do not confuse them.
- Hard fork: keep the name "Dockge" for now; rename only when the user asks.
- Thin overlay: deleting the app must leave every stack running from plain files.
- Sign-in is off by default (`DOCKGE_AUTH`). An unrecognized value counts as on.
- Public repo: no competing product names in tracked files, commits or issues.
- Images are built for arm64 (Pi 4/5) and amd64: at least one server is an Intel/AMD machine.
- Bump `1.5.0-tbird.N` in package.json AND package-lock.json on each deployable push.
- Never publish under `louislam`.
- Upstream CI workflows are removed for now.
- Personal project: not tracked in Linear; deploy only to personal accounts (taylorlbird Docker Hub, home Pis). Never work accounts/tooling.
- Dockge sets `DOCKER_CONFIG=<dataDir>/docker` at startup; don't pass custom env to docker spawns that drops it.

## Current Focus
Session 2026-12-29: released 1.5.0-tbird.7 (self-update, optional sign-in, new interface), then 1.5.0-tbird.8 (flat interface: contrasting header and sidebar, thin outlines, status filter chips, a separate control panel on each stack row).
- Then 1.5.0-tbird.9: optional display names for stacks, stored as `title` under `x-dockge` in the compose file. From tbird.8 on, images are published for arm64 and amd64.
- The user updated at least one real server to tbird.7 by hand and it works.
- tbird.8 is the first release that real servers can take with the in-app update button.
- Design directions and the approved mockup are in a private design canvas, not in the repo.

## Last Checkpoint
2026-12-29 13:30 PST

## Next Actions
1. Update the remaining servers to tbird.7 or later by hand once (`docker compose pull`, then `up -d`); after that use the update button. Set `DOCKGE_AUTH=true` first on any server that should ask for a login.
2. Add an HTTPS route for the Dockge hostname in the reverse proxy on the main host (today only plain HTTP is routed).
3. Follow-ups from the flat interface: a failed-stack dot on a collapsed server in the sidebar; port, volume and network inputs in the light theme; the stack and server pages still use the older layout.
4. Carried over: rotate the Docker Hub token pasted into chat (Oct 2026), and remove the stale registry login from the wrong server. No record that either was done.
