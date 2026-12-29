<template>
    <article class="stack-row" :class="{ off }">
        <span class="strip" :class="'tone-' + state" :title="$t('state_' + state)"></span>
        <button type="button" class="block dimmed focusable" :style="{ '--c': color }" :disabled="!stack.isManagedByDockge" :aria-label="$t('lookChange', [ stack.name ])" @click="$root.pickStackLook(stack, null)">
            <LookIcon :name="stack.name" :look="stack.info?.look" :images="images" :size="64" bare class="block-icon" />
        </button>

        <router-link :to="url" class="main focusable">
            <h3>{{ stack.name }}</h3>
            <span class="line">
                <StackState :stack="stack" />
                <span class="soft">{{ showServer ? $root.serverName(stack.endpoint || "") : since }}</span>
            </span>
            <span v-if="stack.info?.errorLine" class="error-line mono" :title="stack.info.errorLine">{{ stack.info.errorLine }}</span>
        </router-link>

        <div class="containers">
            <span v-for="service in stack.info?.services" :key="service.name" class="container-chip mono">
                <LookIcon :name="service.name" :look="service.look" :images="[ service.image ]" :size="24" />{{ service.name }}
            </span>
        </div>

        <div class="details">
            <a v-for="link in links" :key="link.url" :href="link.url" target="_blank" rel="noopener" class="mono">{{ link.text }}</a>
            <span v-if="deployed" class="soft" :title="deployedTitle">{{ $t("deployedAgo", [ deployed ]) }}</span>
            <span v-if="!stack.isManagedByDockge" class="soft">{{ $t("notManaged") }}</span>
        </div>

        <!-- Always the same buttons in the same place; the ones that make no sense right now are disabled -->
        <div class="actions">
            <button type="button" class="act" :class="{ update: updatable }" :disabled="!updatable || busy" :title="updatable ? $t('imageUpdateAvailable') : $t('noImageUpdate')" :aria-label="$t('updateStack') + ' ' + stack.name" @click="run('updateStack')">
                <font-awesome-icon icon="arrow-up" :spin="running === 'updateStack'" /> <span class="update-label">{{ $t("updateStack") }}</span>
            </button>
            <button
                v-for="action in actions" :key="action.event" type="button" class="act square" :disabled="!action.enabled || busy"
                :title="$t(action.event)" :aria-label="$t(action.event) + ' ' + stack.name" @click="run(action.event)"
            >
                <font-awesome-icon :icon="running === action.event ? 'spinner' : action.icon" :spin="running === action.event" />
            </button>
        </div>
    </article>
</template>

<script>
import dayjs from "dayjs";
import LookIcon from "./LookIcon.vue";
import StackState from "./StackState.vue";
import { stackColor, stackImages } from "../logos";
import { isOff, stackState, stackURL } from "../util-stack";

const MAX_LINKS = 2;

export default {
    components: {
        LookIcon,
        StackState,
    },
    props: {
        stack: {
            type: Object,
            required: true,
        },
        /** Show the server instead of how long the stack has been in this state */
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
                    event: "restartStack",
                    icon: "rotate",
                    enabled: managed && this.active,
                },
                {
                    event: "stopStack",
                    icon: "stop",
                    enabled: managed && this.active,
                },
                {
                    event: "startStack",
                    icon: "play",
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
        links() {
            if (this.stack.info?.url) {
                return [{
                    url: this.stack.info.url,
                    text: this.$t("openLink"),
                }];
            }
            let host = this.$root.info.primaryHostname || location.hostname;
            if (this.stack.endpoint) {
                host = new URL("http://" + this.stack.endpoint).hostname;
            }
            return (this.stack.info?.ports ?? []).slice(0, MAX_LINKS).map(port => ({
                url: `${port === 443 ? "https" : "http"}://${host}:${port}`,
                text: this.$t("openPort", [ port ]),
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
    display: grid;
    grid-template-columns: 15px 68px minmax(0, 1.3fr) minmax(0, 1.25fr) 168px 296px;
    align-items: center;
    gap: 0 20px;
    min-height: 96px;
    padding-right: 18px;
    overflow: hidden;
    border-radius: 14px;

    // Status strip, icon and the rest are three pieces with a gap between them, so the background starts after the icon
    --body-start: 107px;
    background: linear-gradient(to right, transparent var(--body-start), var(--card) var(--body-start));
}

// Status
.strip {
    align-self: stretch;
    background: var(--strip);
}

// Off: only an outline of a row, until it is pointed at
.stack-row.off {
    border: 1px dotted color-mix(in srgb, var(--soft) 70%, transparent);
    background: none;

    .block {
        filter: saturate(0.2);
    }

    &:not(:hover, :focus-within) > * {
        opacity: 0.38;
    }
}

// Closer to the strip than the grid gap, but not touching: the two colors can be alike
.block {
    display: grid;
    place-items: center;
    align-self: stretch;
    margin-left: -16px;
    padding: 0;
    border: 0;

    &:focus-visible {
        outline-color: #fff;
        outline-offset: -5px;
    }
}

.block .block-icon {
    width: auto;
    height: auto;
}

.main {
    padding: 14px 0;
    color: var(--ink) !important;
    text-decoration: none;

    h3 {
        margin: 0 0 6px;
        overflow-wrap: anywhere;
    }

    &:hover h3 {
        color: var(--link);
    }
}

.line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    font-size: 15px;
}

.error-line {
    display: block;
    margin-top: 6px;
    overflow: hidden;
    color: var(--bad-text);
    font-size: 13px;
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
    gap: 8px;
    padding: 4px 10px 4px 4px;
    border-radius: 7px;
    background: var(--inset);
    font-size: 13px;
    overflow-wrap: anywhere;
}

.details {
    font-size: 15px;

    a,
    span {
        display: block;
    }

    a {
        color: var(--link) !important;
        font-size: 14px;
    }
}

.actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;

    .act:disabled {
        opacity: 0.35;
    }
}

@media (max-width: 1320px) {
    .stack-row {
        grid-template-columns: 15px 64px minmax(0, 1fr) auto;
        gap: 0 16px;
        padding-right: 14px;
        --body-start: 99px;
    }

    .block {
        margin-left: -12px;
    }

    .strip,
    .block {
        grid-row: 1 / 4;
    }

    .containers,
    .details {
        grid-column: 3 / 5;
        padding-bottom: 10px;
    }

    .details {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 16px;
    }

    .actions {
        grid-row: 1;
        grid-column: 4;
    }
}

@media (max-width: 700px) {
    .block .block-icon {
        font-size: 20px;
    }

    .update-label {
        display: none;
    }

    .stack-row {
        grid-template-columns: 12px 48px minmax(0, 1fr);
        --body-start: 80px;
    }

    .strip,
    .block {
        grid-row: 1 / 5;
    }

    .containers,
    .details {
        grid-column: 3;
    }

    .actions {
        grid-row: auto;
        grid-column: 3;
        justify-content: flex-start;
        padding-bottom: 14px;
    }
}
</style>
