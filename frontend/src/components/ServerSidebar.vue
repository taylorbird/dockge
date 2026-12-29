<template>
    <nav class="sidebar" :aria-label="$t('servers')">
        <div ref="list" class="list">
            <h2>{{ $t("servers") }}</h2>

            <router-link to="/" class="item all focusable" :class="{ current: $route.path === '/' }">
                <span class="label">{{ $t("allServers") }}</span>
                <small>{{ Object.keys($root.completeStackList).length }}</small>
            </router-link>

            <div v-for="key in keys" :key="key" class="group">
                <div class="item" :class="{ current: $route.path.startsWith('/server/') && key === currentKey }">
                    <router-link :to="serverURL(key)" class="server focusable">
                        <LineIcon name="server" :size="17" class="server-icon" :class="{ away: !online(key) }" />
                        <span class="label" :class="{ away: !online(key) }">
                            {{ $root.serverName(key) }}
                            <span v-if="$root.serverAddresses[key]" class="address mono">{{ $root.serverAddresses[key] }}</span>
                            <span v-if="!online(key)" class="offline">{{ $root.agentStatusList[key] === "connecting" ? $t("connecting") : $t("agentOffline") }}</span>
                        </span>
                        <span v-if="$root.updatableServers.includes(key)" class="update-dot" role="img" :aria-label="$t('selfUpdateAvailable')" :title="$t('selfUpdateAvailable')"></span>
                        <small>{{ $root.stacksOn(key).length }}</small>
                    </router-link>
                    <button
                        v-if="$root.stacksOn(key).length > 0" type="button" class="toggle focusable"
                        :aria-expanded="expanded(key)" :aria-label="$t('toggleStacks', [ $root.serverName(key) ])" @click="toggle(key)"
                    >
                        <LineIcon :name="expanded(key) ? 'up' : 'down'" :size="11" />
                    </button>
                </div>

                <div v-if="expanded(key)" class="stacks">
                    <router-link
                        v-for="stack in $root.stacksOn(key)" :key="stack.name" :to="stackURL(stack)" class="stack focusable"
                        :class="{ current: $route.params.stackName === stack.name, off: isOff(stack) }"
                    >
                        <span class="status-dot" role="img" :class="'tone-' + stackState(stack)" :aria-label="$t('state_' + stackState(stack))" :title="$t('state_' + stackState(stack))"></span>
                        <span :title="stack.name">{{ stackTitle(stack) }}</span>
                    </router-link>
                </div>
            </div>
        </div>

        <div class="foot">
            <router-link to="/servers/add" class="act add">
                <LineIcon name="plus" :size="14" /> {{ $t("addServer") }}
            </router-link>
        </div>
    </nav>
</template>

<script>
import LineIcon from "./LineIcon.vue";
import { isOff, stackState, stackTitle, stackURL } from "../util-stack";

/** Servers opened or closed by hand, remembered in this browser */
const STORAGE_KEY = "sidebarOpen";

function loadToggled() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
    } catch (_) {
        return {};
    }
}

export default {
    components: {
        LineIcon,
    },
    data() {
        return {
            toggled: loadToggled(),
        };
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
        /** False while the list with the stack being shown has not arrived yet */
        currentStackListed() {
            const { stackName } = this.$route.params;
            return !!stackName && this.$root.stacksOn(this.currentKey).some(stack => stack.name === stackName);
        },
    },
    watch: {
        "$route.path"() {
            // Going to a server or one of its stacks opens it, even if it was closed by hand
            if (this.toggled[this.currentKey] === false) {
                delete this.toggled[this.currentKey];
                this.saveToggled();
            }
            this.showCurrent();
        },
        currentStackListed() {
            this.showCurrent();
        },
    },
    methods: {
        isOff,

        /** Open: what was opened by hand, the server being looked at, or the only server there is */
        expanded(key) {
            return this.toggled[key] ?? (key === this.currentKey || this.keys.length === 1);
        },

        toggle(key) {
            this.toggled[key] = !this.expanded(key);
            this.saveToggled();
        },

        saveToggled() {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.toggled));
        },

        /** Keep the selected row in sight, moving only the list and not the page */
        async showCurrent() {
            await this.$nextTick();
            const list = this.$refs.list;
            const row = list?.querySelector(".current");
            if (!row) {
                return;
            }
            const box = list.getBoundingClientRect();
            const { top, bottom } = row.getBoundingClientRect();
            if (top < box.top || bottom > box.bottom) {
                list.scrollTop += top - box.top - box.height / 3;
            }
        },

        stackState,
        stackTitle,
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
    // Docked to the window: fills the space below the header, only the list in it scrolls
    position: sticky;
    top: var(--header-height);
    display: flex;
    flex-direction: column;
    height: calc(100vh - var(--header-height));
    z-index: 10;
    border-right: 1px solid var(--hairline);
    background: var(--side);

    // Outlines on the sidebar are a step brighter than on the page
    --line: var(--side-line);
}

.list {
    flex: 1;
    min-height: 0;
    padding: 22px 14px;
    overflow-y: auto;
    // Reaching the end must not start scrolling the page
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: var(--line) transparent;

    h2 {
        margin: 0;
        padding: 0 12px 10px;
        color: var(--soft);
        font-size: 12px;
        font-weight: 500;
        letter-spacing: 1.2px;
        text-transform: uppercase;
    }
}

.group + .group::before {
    content: "";
    display: block;
    height: 1px;
    margin: 10px 12px;
    background: var(--divider);
}

.all {
    margin-bottom: 10px;
    padding: 0 12px;
}

.foot {
    padding: 14px;
}

.add {
    width: 100%;
    color: var(--label) !important;

    &:hover {
        background: var(--side-active);
    }
}

// All servers, or one server with its button to show the stacks
.item {
    display: flex;
    align-items: center;
    min-height: 44px;
    border: 1px solid transparent;
    border-radius: 10px;
    color: var(--ink) !important;
    font-weight: 500;
    text-decoration: none;

    &:hover,
    &.current {
        background: var(--side-active);
    }

    &.current {
        border-color: var(--line);
    }

    small {
        color: var(--soft);
        font-size: 13px;
        font-weight: 400;
    }
}

.server {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    min-height: 46px;
    padding: 0 0 0 11px;
    border-radius: 10px;
    color: var(--ink) !important;
    text-decoration: none;

    &:last-child {
        padding-right: 11px;
    }
}

.toggle {
    flex: none;
    display: grid;
    place-items: center;
    width: 34px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 10px;
    color: var(--soft);
    background: none;

    &:hover {
        color: var(--ink);
    }
}

.label {
    flex: 1;
    min-width: 0;
    line-height: 1.3;
    overflow-wrap: anywhere;
}

.server-icon {
    color: var(--soft);
}

.away {
    color: var(--soft);
}

.offline {
    display: block;
    color: var(--bad-text);
    font-size: 12px;
    font-weight: 400;
}

.address {
    display: block;
    color: var(--soft);
    font-size: 12px;
    font-weight: 400;
}

.update-dot,
.status-dot {
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;
}

.update-dot {
    width: 8px;
    height: 8px;
    background: var(--sun);
}

.status-dot {
    background: var(--tone);
}

.stack {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 32px;
    margin: 1px 0 0 12px;
    padding: 3px 10px;
    border: 1px solid transparent;
    border-radius: 8px;
    color: var(--label) !important;
    font-size: 14px;
    line-height: 1.3;
    text-decoration: none;

    &.off {
        color: var(--soft) !important;
    }

    span:last-child {
        min-width: 0;
        overflow-wrap: anywhere;
    }

    &:hover,
    &.current {
        color: var(--ink) !important;
        background: var(--side-active);
    }

    &.current {
        border-color: var(--line);
    }
}

@media (max-width: 900px) {
    .sidebar {
        position: static;
        flex-direction: row;
        align-items: center;
        gap: 6px;
        height: auto;
        padding: 12px 16px;
        border-right: 0;
        border-bottom: 1px solid var(--hairline);
        overflow-x: auto;

        h2,
        .stacks,
        .toggle,
        .group::before {
            display: none;
        }
    }

    .list {
        display: flex;
        flex: none;
        gap: 6px;
        padding: 2px;
        overflow: visible;
    }

    .all {
        gap: 12px;
        margin: 0;
    }

    .foot,
    .group {
        flex: none;
        padding: 0;
    }

    .item {
        height: 100%;
        border-color: var(--line);
    }

    .server {
        padding-right: 11px;
    }

    .label {
        white-space: nowrap;
    }
}
</style>
