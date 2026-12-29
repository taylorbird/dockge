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
- Images are arm64-only (Pi 4/5).
- Bump `1.5.0-tbird.N` in package.json AND package-lock.json on each deployable push.
- Never publish under `louislam`.
- Upstream CI workflows are removed for now.
- Personal project: not tracked in Linear; deploy only to personal accounts (taylorlbird Docker Hub, home Pis). Never work accounts/tooling.
- Dockge sets `DOCKER_CONFIG=<dataDir>/docker` at startup; don't pass custom env to docker spawns that drops it.

## Current Focus
Session 2026-12-28 to 2026-12-29: built 1.5.0-tbird.7. Nothing is committed, pushed or published. HEAD is still e27d1d1 (tbird.6).
- Self-update from the UI, with health check and rollback.
- New interface: header, server sidebar with IPs, stack rows, stack page, per-stack looks.
- Tested on the local demo fleet (extra/dev-fleet) and in the browser. Not tried on a real Pi.
- Waiting on the user: OK to commit and push, and the last stack page design changes.

## Last Checkpoint
2026-12-29 10:59 PST

## Next Actions
1. Get the user's OK, then commit everything and push to origin/custom. Check new text for competing product names first.
2. Finish any last design changes the user wants (stack page).
3. Release 1.5.0-tbird.7: publish the arm64 image as latest, 1 and 1.5.0-tbird.7.
4. Before updating any Pi reachable from outside the home, set `DOCKGE_AUTH=true` in its Dockge compose file. Then update each Pi by hand once (`docker compose pull`, then `up -d`), least important first. After that the in-app update button works.
5. Carried over: rotate the Docker Hub token pasted into chat (Oct 2026), and remove the stale registry login from the wrong server. No record that either was done.
