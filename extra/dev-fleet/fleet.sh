#!/bin/bash
# Local fake fleet for UI work and self-update testing. See compose.yaml.
#   fleet.sh up       build Dockge from the working tree, start three fake Pis and fill them with demo stacks
#   fleet.sh publish  build again and publish it to the fleet's registry (then use "Update Dockge" in the UI)
#   fleet.sh ui       start the frontend with hot reload at http://localhost:5173
#   fleet.sh down     remove the fleet and all its data
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
image="127.0.0.1:5055/dockge:1"
version="$(node -p "require('$repo/package.json').version")"

fleet() { docker compose -f "$here/compose.yaml" "$@"; }
pi() { local name="$1"; shift; fleet exec -T "pi-$name" "$@"; }

build() {
    # Vite rewrites this tracked file on every build; put it back as it was
    local types="$repo/frontend/components.d.ts" saved
    saved="$(mktemp)"
    cp "$types" "$saved"
    (cd "$repo" && npm_package_version="$version" node_modules/.bin/vite build --config ./frontend/vite.config.ts --logLevel warn)
    mv "$saved" "$types"
    docker build -q -t "$image" --target release -f "$repo/docker/Dockerfile" "$repo"
}

publish() { docker push -q "$image"; }

# Wait for background jobs and fail if any of them failed
wait_all() {
    local pid
    for pid in "$@"; do wait "$pid"; done
}

# stack <pi> <name>, compose file on stdin
stack() {
    pi "$1" sh -c "mkdir -p /opt/stacks/$2 && cat > /opt/stacks/$2/compose.yaml"
}

start() {
    pi "$1" docker compose --project-directory "/opt/stacks/$2" up -d --quiet-pull
}

# A normal mix
demo_main() {
    stack main reverse-proxy <<'YAML'
services:
  nginx:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - 8080:80
YAML
    stack main home-dashboard <<'YAML'
services:
  web:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - 8081:80
  cache:
    image: redis:alpine
    restart: unless-stopped
  worker:
    image: alpine:3
    restart: unless-stopped
    command: sh -c "while true; do echo working; sleep 5; done"
YAML
    stack main nightly-backup <<'YAML'
services:
  backup:
    image: alpine:3
    command: sh -c "echo backup finished; exit 0"
YAML
    stack main old-experiment <<'YAML'
services:
  app:
    image: nginx:alpine
YAML
    # Runs, but its health check fails
    stack main weather-station <<'YAML'
services:
  station:
    image: binwiederhier/ntfy
    command: serve
    restart: unless-stopped
    healthcheck:
      test: "false"
      interval: 5s
      retries: 1
YAML
    start main weather-station; start main reverse-proxy; start main home-dashboard; start main nightly-backup

}

demo_media() {
    # nginx is an old image behind the current tag, so it shows an available update
    pi media docker pull -q nginx:1.25-alpine
    pi media docker tag nginx:1.25-alpine nginx:alpine
    stack media photo-library <<'YAML'
services:
  server:
    image: nginx:alpine
    restart: unless-stopped
    ports:
      - 8080:80
  redis:
    image: redis:alpine
    restart: unless-stopped
YAML
    stack media media-server-with-a-rather-long-name <<'YAML'
services:
  server:
    image: alpine:3
    restart: unless-stopped
    command: sleep infinity
  transcoder:
    image: alpine:3
    restart: unless-stopped
    command: sh -c "while true; do head -c 20000000 /dev/urandom | md5sum; sleep 1; done"
YAML
    start media photo-library; start media media-server-with-a-rather-long-name

}

demo_garage() {
    # One healthy stack, one that keeps crashing
    stack garage sensors <<'YAML'
services:
  collector:
    image: alpine:3
    restart: unless-stopped
    command: sh -c "while true; do echo 21.4C; sleep 10; done"
YAML
    stack garage door-controller <<'YAML'
services:
  controller:
    image: alpine:3
    command: sh -c "echo cannot reach the door >&2; exit 1"
YAML
    start garage sensors; start garage door-controller
}

# dockge <pi> <network lines> <NODE_ENV> <DOCKGE_AUTH>
dockge() {
    pi "$1" sh -c "mkdir -p /opt/dockge /opt/stacks && cat > /opt/dockge/compose.yaml" <<YAML
services:
  dockge:
    image: localhost:5000/dockge:1
    restart: unless-stopped
    $2
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ./data:/app/data
      - /opt/stacks:/opt/stacks
    environment:
      - DOCKGE_STACKS_DIR=/opt/stacks
      # Lets the hot-reload frontend on another port connect
      - UPTIME_KUMA_WS_ORIGIN_CHECK=bypass
      - NODE_ENV=${3:-production}
      - DOCKGE_AUTH=${4:-false}
YAML
    pi "$1" docker compose --project-directory /opt/dockge up -d --quiet-pull
}

case "${1:-}" in
    up)
        build & building=$!
        fleet up -d --wait
        wait_all "$building"
        publish
        { dockge main "network_mode: host" development; demo_main; } & a=$!
        { dockge media "network_mode: host"; demo_media; } & b=$!
        { dockge garage 'ports: [ "5001:5001" ]' production true; demo_garage; } & c=$!
        wait_all "$a" "$b" "$c"
        node "$here/seed.mjs"
        echo "Dockge:      http://localhost:5001  (no sign-in; the Garage Pi requires admin / dockge-dev-1)"
        echo "Hot reload:  $0 ui"
        ;;
    publish)
        build
        publish
        ;;
    ui)
        cd "$repo"
        NODE_ENV=development npm_package_version="$version" exec node_modules/.bin/vite --config ./frontend/vite.config.ts --port 5173 --strictPort
        ;;
    down)
        fleet down --volumes
        ;;
    *)
        sed -n '2,7p' "$0"
        exit 1
        ;;
esac
