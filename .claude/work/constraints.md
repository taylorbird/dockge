# Constraints Ledger

Entries carry date + rationale; one-liners live in current.md.

## Identity & Publishing
- **Docker Hub namespace is `taylorlbird` (with L); GitHub fork is `taylorbird` (no L).** (2026-07-08) Rationale: the two names are easy to swap by mistake; a wrong namespace causes `insufficient_scope` push failures.
- **Never publish under `louislam`.** (2026-07-08) Rationale: our images must be identifiable as ours; only the base layers in the Dockerfile still come from upstream.
- **Do not rebrand the app; keep the name "Dockge" for now.** (2026-07-08, amended 2026-12-28) Rationale: user decision; only targeted changes, with "based on Dockge" attribution in About. Amended: the fork is now a hard fork (see Product below), but the name stays until the user asks for a rename.
- **Bump `1.5.0-tbird.N` on every deployable push, in both package.json and package-lock.json.** (2026-07-08) Rationale: immutable tags plus a visible version on About confirm which build is running on each Pi.

## Product
- **Hard fork: the project goes its own way.** (2026-12-28) Rationale: the interface and behavior now differ from upstream. The project may be renamed later, when the user asks.
- **Thin overlay: deleting the app must leave every stack running from plain files.** (2026-12-28) Rationale: Compose files and `.env` stay plain files on each host. Judge each new feature by what breaks if the app is deleted.

## Sign-in & Security
- **Sign-in is off by default. The `DOCKGE_AUTH` environment variable turns it on. An unrecognized value counts as on.** (2026-12-28) Rationale: user request. Consequence: updating an existing Pi to 1.5.0-tbird.7 stops asking for a login unless `DOCKGE_AUTH=true` is set first. This replaces the old in-app "disable auth" setting.
- **No competing product names in tracked files, commit messages or issues.** (2026-12-28) Rationale: the repo is public. Describe a borrowed idea in the project's own words. Naming a tool the project depends on or integrates with is fine.

## Scope & Target
- **Images are built for arm64 and amd64.** (2026-07-08, amended 2026-12-29) Rationale: most servers are Raspberry Pi 4/5 (arm64), but at least one is an Intel/AMD machine: an arm64-only tbird.8 failed there with "no matching manifest for linux/amd64". Publish with `--platform linux/arm64,linux/amd64`; the amd64 half builds under emulation on the Apple Silicon host and takes a few minutes. `build:docker` still lists all 3 platforms for later.
- **Personal project: not tracked in Linear; deploy only to personal accounts and infrastructure (taylorlbird Docker Hub, home Pis). Never use work accounts or work tooling.** (2026-10-21, user instruction) Rationale: the repo is a personal fork; work accounts must not receive it. Linear project: none.

## CI
- **Upstream GitHub CI workflows are removed.** (2026-07-08) Rationale: the five workflows were deleted rather than disabled for a clean tree; recoverable from git history. Revisit before relying on any automation (open question: re-add targeting `taylorlbird`, or stay CI-free).

## Runtime
- **Dockge sets `DOCKER_CONFIG=<dataDir>/docker` at startup (unless already set).** (2026-10-21) Rationale: registry credentials live in Docker's own config.json under the persisted ./data volume, with no secret duplication in the Dockge DB. Every docker/compose spawn and the node-pty terminal inherit it, so custom spawn env must preserve it.
