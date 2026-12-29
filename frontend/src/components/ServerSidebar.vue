<template>
    <nav class="sidebar" :aria-label="$t('servers')">
        <h2>{{ $t("servers") }}</h2>

        <router-link to="/" class="server focusable" :class="{ current: $route.path === '/' }">
            <span class="label">{{ $t("allServers") }}</span>
            <small>{{ Object.keys($root.completeStackList).length }}</small>
        </router-link>

        <template v-for="key in keys" :key="key">
            <router-link :to="serverURL(key)" class="server focusable" :class="{ current: $route.path.startsWith('/server/') && key === currentKey }">
                <span class="label" :class="{ away: !online(key) }">
                    {{ $root.serverName(key) }}
                    <span v-if="$root.serverAddresses[key]" class="address mono">{{ $root.serverAddresses[key] }}</span>
                    <span v-if="!online(key)" class="offline">{{ $root.agentStatusList[key] === "connecting" ? $t("connecting") : $t("agentOffline") }}</span>
                </span>
                <span v-if="$root.updatableServers.includes(key)" class="update-dot" role="img" :aria-label="$t('selfUpdateAvailable')" :title="$t('selfUpdateAvailable')"></span>
                <small>{{ $root.stacksOn(key).length }}</small>
            </router-link>

            <template v-if="expanded(key)">
                <router-link
                    v-for="stack in $root.stacksOn(key)" :key="stack.name" :to="stackURL(stack)" class="stack focusable"
                    :class="{ current: $route.params.stackName === stack.name, off: isOff(stack) }"
                >
                    <span class="stack-status" :class="'tone-' + stackState(stack)" :title="$t('state_' + stackState(stack))"></span>
                    <LookIcon :name="stack.name" :look="stack.info?.look" :images="stackImages(stack)" :color="stackColor(stack)" :size="24" />
                    <span>{{ stack.name }}</span>
                </router-link>
            </template>
        </template>

        <router-link to="/servers/add" class="server add focusable" :class="{ current: $route.path === '/servers/add' }">
            <span class="label"><font-awesome-icon icon="plus" /> {{ $t("addServer") }}</span>
        </router-link>
    </nav>
</template>

<script>
import LookIcon from "./LookIcon.vue";
import { stackColor, stackImages } from "../logos";
import { isOff, stackState, stackURL } from "../util-stack";

export default {
    components: {
        LookIcon,
    },
    computed: {
        /** This instance first, then the others by name */
        keys() {
            return Object.keys(this.$root.agentList).sort((a, b) => {
                if (a === "" || b === "") {
                    return a === "" ? -1 : 1;
                }
                return this.$root.serverName(a).localeCompare(this.$root.serverName(b));
            });
        },
        /** Server of the page being shown, or undefined */
        currentKey() {
            const params = this.$route.params;
            if (this.$route.path.startsWith("/server/")) {
                const endpoint = decodeURIComponent(params.endpoint);
                return endpoint === "current" ? "" : endpoint;
            }
            return params.stackName ? params.endpoint || "" : undefined;
        },
    },
    methods: {
        isOff,

        /** "All servers" opens every server, otherwise only the one being looked at */
        expanded(key) {
            return this.$route.path === "/" || key === this.currentKey;
        },

        stackColor,
        stackImages,
        stackState,
        stackURL,
        online(key) {
            return this.$root.agentStatusList[key] === "online";
        },
        serverURL(key) {
            return "/server/" + encodeURIComponent(key || "current");
        },
    },
};
</script>

<style lang="scss" scoped>
.sidebar {
    position: sticky;
    top: 0;
    display: grid;
    gap: 6px;
    max-height: 100vh;
    padding: 40px 4px 24px;
    overflow-y: auto;

    h2 {
        margin: 0;
        padding: 0 10px 4px;
        color: var(--soft);
        font-size: 16px;
    }
}

.server,
.stack {
    display: flex;
    align-items: center;
    color: var(--ink) !important;
    text-decoration: none;

    &:hover {
        background: var(--card);
    }
}

.server {
    gap: 12px;
    min-height: 54px;
    padding: 0 10px;
    border-radius: 10px;
    font-weight: 700;

    &.current {
        background: var(--card);
        box-shadow: inset 0 0 0 2px var(--ink);
    }

    small {
        color: var(--soft);
        font-size: 14px;
        font-weight: 600;
    }
}

.label {
    flex: 1;
    min-width: 0;
    line-height: 1.25;
    overflow-wrap: anywhere;
}

.stack-status {
    flex: none;
    width: 5px;
    height: 24px;
    border-radius: 2px;
    background: var(--strip);
}

// Same as an off row in the list
.stack.off:not(:hover, :focus-visible) {
    .look {
        filter: saturate(0.2);
    }

    > * {
        opacity: 0.38;
    }
}

.away {
    opacity: 0.6;
}

.offline {
    display: block;
    color: var(--bad-text);
    font-size: 13px;
}

.address {
    display: block;
    color: var(--soft);
    font-size: 13px;
    font-weight: 400;
}

.update-dot {
    width: 10px;
    height: 10px;
    border-radius: 3px;
    background: var(--sun);
}

.stack {
    gap: 10px;
    min-height: 40px;
    margin-left: 10px;
    padding: 4px 8px;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 600;

    span:last-child {
        min-width: 0;
        overflow-wrap: anywhere;
    }

    &.current {
        background: var(--card);
        box-shadow: inset 0 0 0 2px var(--ink);
    }
}

@media (max-width: 900px) {
    .sidebar {
        position: static;
        display: flex;
        padding: 16px 2px 4px;
        overflow-x: auto;

        h2,
        .stack {
            display: none;
        }
    }

    .server {
        flex: none;
        background: var(--card);
    }

    .label {
        white-space: nowrap;
    }
}
</style>
