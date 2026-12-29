<template>
    <article class="stack-row" :class="{ off }">
        <div class="info">
            <button type="button" class="tile focusable" :disabled="!stack.isManagedByDockge" :aria-label="$t('lookChange', [ title ])" @click="$root.pickStackLook(stack, null)">
                <LookIcon :name="stack.name" :look="stack.info?.look" :images="images" :color="off ? '' : color" :size="46" />
            </button>

            <router-link :to="url" class="main focusable">
                <span class="title">
                    <h3>{{ title }}</h3>
                    <span v-if="title !== stack.name" class="real-name mono">{{ stack.name }}</span>
                    <span v-if="updatable" class="update-tag">{{ $t("updateTag") }}</span>
                </span>
                <span class="line">
                    <span class="dot" :class="'tone-' + state"></span>
                    <StackState :stack="stack" />
                    <span>{{ meta }}</span>
                </span>
                <span v-if="stack.info?.errorLine" class="error-line mono" :title="stack.info.errorLine">{{ stack.info.errorLine }}</span>
            </router-link>

            <div class="containers">
                <span v-for="service in stack.info?.services" :key="service.name" class="container-chip mono">
                    <LookIcon :name="service.name" :look="service.look" :images="[ service.image ]" :size="18" />{{ service.name }}
                </span>
            </div>

            <div class="details">
                <span v-if="links.length > 0" class="links mono">
                    <a v-for="link in links" :key="link.url" :href="link.url" target="_blank" rel="noopener" :aria-label="link.label" :title="link.url">{{ link.text }}</a>
                </span>
                <span v-if="deployed" :title="deployedTitle">{{ $t("deployedAgo", [ deployed ]) }}</span>
                <span v-if="!stack.isManagedByDockge">{{ $t("notManaged") }}</span>
            </div>
        </div>

        <!-- Always the same buttons in the same place; the ones that make no sense right now are disabled -->
        <div class="controls" role="group" :aria-label="$t('controls', [ title ])">
            <button
                v-for="action in actions" :key="action.event" type="button" class="control focusable" :class="[ action.icon, { working: running === action.event } ]"
                :disabled="!action.enabled || busy" :title="action.title ?? $t(action.event)" :aria-label="$t(action.event) + ' ' + title" @click="run(action.event)"
            >
                <font-awesome-icon v-if="running === action.event" icon="spinner" spin />
                <LineIcon v-else :name="action.icon" />
            </button>
        </div>
    </article>
</template>

<script>
import dayjs from "dayjs";
import LineIcon from "./LineIcon.vue";
import LookIcon from "./LookIcon.vue";
import StackState from "./StackState.vue";
import { stackColor, stackImages } from "../logos";
import { isOff, stackState, stackTitle, stackURL } from "../util-stack";

const MAX_LINKS = 2;

export default {
    components: {
        LineIcon,
        LookIcon,
        StackState,
    },
    props: {
        stack: {
            type: Object,
            required: true,
        },
        /** Name the server after how long the stack has been in this state */
        showServer: {
            type: Boolean,
            default: false,
        },
    },
    data() {
        return {
            /** Event being carried out, or null */
            running: null,
        };
    },
    computed: {
        title() {
            return stackTitle(this.stack);
        },
        state() {
            return stackState(this.stack);
        },
        active() {
            // A crash-looping stack can be stopped too
            return this.state === "running" || !!this.stack.info?.services.some(s => [ "running", "restarting", "paused" ].includes(s.state));
        },
        busy() {
            return this.running !== null;
        },
        updatable() {
            return this.stack.isManagedByDockge && !!this.stack.imageUpdate?.updateAvailable;
        },
        actions() {
            const managed = this.stack.isManagedByDockge;
            return [
                {
                    event: "updateStack",
                    icon: "update",
                    title: this.updatable ? this.$t("imageUpdateAvailable") : this.$t("noImageUpdate"),
                    enabled: this.updatable,
                },
                {
                    event: "restartStack",
                    icon: "restart",
                    enabled: managed && this.active,
                },
                {
                    event: "stopStack",
                    icon: "stop",
                    enabled: managed && this.active,
                },
                {
                    event: "startStack",
                    icon: "start",
                    enabled: managed && !this.active,
                },
            ];
        },
        off() {
            return isOff(this.stack);
        },
        color() {
            return stackColor(this.stack);
        },
        images() {
            return stackImages(this.stack);
        },
        url() {
            return stackURL(this.stack);
        },
        since() {
            const since = this.stack.info?.since;
            if (!since) {
                return "";
            }
            // Docker writes "About a minute"
            const text = since.charAt(0).toLowerCase() + since.slice(1);
            // Docker says "20 minutes ago" for containers that stopped
            return text.endsWith("ago") ? text : this.$t("forDuration", [ text ]);
        },
        /** How long the stack has been in this state, and the server when it matters */
        meta() {
            const server = this.showServer ? "· " + this.$root.serverName(this.stack.endpoint || "") : "";
            return `${this.since} ${server}`.trim();
        },
        links() {
            const url = this.stack.info?.url;
            if (url) {
                return [{
                    url,
                    text: url.replace(/^\w+:\/\//, "").replace(/\/$/, ""),
                }];
            }
            let host = this.$root.info.primaryHostname || location.hostname;
            if (this.stack.endpoint) {
                host = new URL("http://" + this.stack.endpoint).hostname;
            }
            return (this.stack.info?.ports ?? []).slice(0, MAX_LINKS).map(port => ({
                url: `${port === 443 ? "https" : "http"}://${host}:${port}`,
                text: ":" + port,
                label: this.$t("openPort", [ port ]),
            }));
        },
        deployed() {
            return this.stack.info?.deployedAt ? dayjs(this.stack.info.deployedAt).fromNow() : "";
        },
        deployedTitle() {
            return new Date(this.stack.info.deployedAt).toLocaleString();
        },
    },
    methods: {
        run(event) {
            this.running = event;
            this.$root.emitAgent(this.stack.endpoint || "", event, this.stack.name, (res) => {
                this.running = null;
                this.$root.toastRes(res);
            });
        },
    },
};
</script>

<style lang="scss" scoped>
.stack-row {
    display: flex;
    flex-wrap: wrap;
    align-items: stretch;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--card);
    container-type: inline-size;

    &:hover {
        background: var(--card-hover);
    }

    // Quieter colors instead of transparency, so the text stays readable
    &.off {
        --ink: var(--soft);
        --line: var(--off-line);
        --tile: var(--off-tile);
        --controls: var(--off-controls);

        &:not(:hover) {
            background: none;
        }
    }
}

.info {
    flex: 1 1 0;
    display: grid;
    grid-template-columns: 46px minmax(0, 1.2fr) minmax(0, 1fr) 150px;
    align-items: center;
    gap: 10px 18px;
    min-width: 0;
    padding: 20px 18px;
}

.tile {
    display: grid;
    padding: 0;
    border: 0;
    border-radius: 12px;
    background: none;
}

.main {
    display: grid;
    gap: 5px;
    border-radius: 6px;
    color: var(--ink) !important;
    text-decoration: none;

    &:hover h3 {
        color: var(--link);
    }
}

.title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 10px;

    h3 {
        margin: 0;
        font-size: 15.5px;
        font-weight: 500;
        line-height: 1.35;
        overflow-wrap: anywhere;
    }
}

.real-name {
    color: var(--soft);
    font-size: 12px;
    overflow-wrap: anywhere;
}

.update-tag {
    padding: 1px 9px;
    border: 1px solid var(--update-line);
    border-radius: 11px;
    color: var(--update);
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
}

.line {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--soft);
    font-size: 13px;

    > .state {
        flex: none;
    }
}

.dot {
    flex: none;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--tone);
}

.error-line {
    overflow: hidden;
    color: var(--bad-text);
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.containers {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
}

.container-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 9px 2px 3px;
    border: 1px solid var(--line);
    border-radius: 12px;
    color: var(--soft);
    font-size: 12px;
    overflow-wrap: anywhere;

    .look {
        border-radius: 50%;
    }
}

.details {
    display: grid;
    gap: 5px;
    color: var(--soft);
    font-size: 12.5px;
}

.links {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;

    a {
        color: var(--link) !important;
        text-decoration: none;
        overflow-wrap: anywhere;

        &:hover {
            text-decoration: underline;
        }
    }
}

.controls {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    padding: 12px 16px;
    border-left: 1px solid var(--line);
    background: var(--controls);
}

.control {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 1px solid var(--edge);
    border-radius: 12px;
    color: var(--c);
    background: var(--fill);

    &:hover {
        border-color: var(--c);
    }

    // The one being carried out keeps its color
    &:disabled:not(.working) {
        border-color: var(--disabled-line);
        color: var(--disabled);
        background: none;
    }
}

@each $name in update, restart, stop, start {
    .#{$name} {
        --c: var(--#{$name});
        --edge: var(--#{$name}-line);
        --fill: var(--#{$name}-fill);
    }
}

// Containers and links move below the name
@container (max-width: 940px) {
    .info {
        grid-template-columns: 46px minmax(0, 1fr);
    }

    .tile {
        align-self: start;
    }

    .containers,
    .details {
        grid-column: 2;
    }

    .containers:empty,
    .details:empty {
        display: none;
    }

    .details {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 14px;
    }
}

// Controls move below everything else
@container (max-width: 620px) {
    .info {
        flex-basis: 100%;
    }

    .controls {
        flex: 1 0 100%;
        border-top: 1px solid var(--line);
        border-left: 0;
    }
}
</style>
