<template>
    <div>
        <div class="tools">
            <h1>{{ $t("allStacks") }}</h1>
            <span class="count">{{ shownCount }}</span>

            <button v-if="$root.updatableServers.length > 1" type="button" class="act update update-servers" :disabled="updating" @click="showUpdateDialog = true">
                <font-awesome-icon :icon="updating ? 'rotate' : 'arrow-up'" :spin="updating" />
                {{ updating ? $t("updatingServers") : $t("updateServers", [ $root.updatableServers.length ]) }}
            </button>

            <div class="segments" role="group" :aria-label="$t('groupBy')">
                <button v-for="option in [ 'name', 'server', 'status' ]" :key="option" type="button" class="focusable" :aria-pressed="groupBy === option" @click="groupBy = option">
                    {{ $t("groupBy_" + option) }}
                </button>
            </div>
        </div>

        <div class="chips" role="group" :aria-label="$t('filterByStatus')">
            <button v-for="chip in chips" :key="chip.id" type="button" class="focusable" :class="'tone-' + chip.id" :aria-pressed="filter === chip.id" @click="filter = chip.id">
                <span class="dot"></span>{{ $t("key_" + chip.id) }}<span class="number">{{ chip.count }}</span>
            </button>
        </div>

        <section v-for="group in groups" :key="group.id">
            <div v-if="groupBy !== 'name'" class="group-head">
                <template v-if="groupBy === 'server'">
                    <h2><router-link :to="'/server/' + encodeURIComponent(group.id || 'current')">{{ group.title }}</router-link><span v-if="$root.serverAddresses[group.id]" class="address mono">{{ $root.serverAddresses[group.id] }}</span></h2>
                    <ServerVersion :agent-key="group.id" />
                </template>
                <h2 v-else>{{ group.title }}</h2>
            </div>

            <div class="rows">
                <StackRow v-for="stack in group.stacks" :key="stack.name + '_' + stack.endpoint" :stack="stack" :show-server="groupBy !== 'server' && $root.agentCount > 1" />
            </div>
            <p v-if="groupBy === 'server' && group.stacks.length === 0" class="soft">{{ $root.agentStatusList[group.id] === "online" ? $t("noStacksOnServer") : $t("serverNotConnected") }}</p>
        </section>

        <p v-if="groups.length === 0" class="empty">{{ emptyText }}</p>

        <BModal v-model="showUpdateDialog" :title="$t('selfUpdateButton')" :okTitle="$t('selfUpdateButton')" :cancelTitle="$t('cancel')" @ok="$root.updateAllServers()">
            {{ $t("updateServersConfirm") }}
        </BModal>
    </div>
</template>

<script>
import ServerVersion from "../components/ServerVersion.vue";
import StackRow from "../components/StackRow.vue";
import { compareStacks, inStateGroup, stackState, stackTitle, STATE_GROUPS } from "../util-stack";

const STATES = [ "failed", "unhealthy", "partial", "starting", "running", "finished", "stopped", "inactive", "unknown" ];

export default {
    components: {
        ServerVersion,
        StackRow,
    },
    data() {
        return {
            groupBy: [ "server", "status" ].includes(localStorage.stackView) ? localStorage.stackView : "name",
            /** Key of STATE_GROUPS, or "all" */
            filter: "all",
            showUpdateDialog: false,
        };
    },
    computed: {
        updating() {
            return this.$root.updatingAll || this.$root.updatableServers.some(key => this.$root.selfUpdates[key].inProgress);
        },

        /** Stacks that match the search, by server */
        servers() {
            return Object.keys(this.$root.agentList)
                .map(key => ({
                    id: key,
                    title: this.$root.serverName(key),
                    stacks: this.$root.stacksOn(key).filter(this.matches),
                }))
                .sort((a, b) => (a.id === "" ? -1 : b.id === "" ? 1 : a.title.localeCompare(b.title)));
        },

        chips() {
            const stacks = this.servers.flatMap(server => server.stacks);
            return [
                {
                    id: "all",
                    count: stacks.length,
                },
                ...Object.keys(STATE_GROUPS).map(id => ({
                    id,
                    count: stacks.filter(stack => inStateGroup(stack, id)).length,
                })),
            ];
        },

        shownCount() {
            return this.chips.find(chip => chip.id === this.filter).count;
        },

        emptyText() {
            if (this.$root.stackSearch) {
                return this.$t("noStacksMatch");
            }
            return this.filter === "all" ? this.$t("noStacksYet") : this.$t("noStacksWithStatus");
        },

        groups() {
            const servers = this.filter === "all" ? this.servers : this.servers.map(server => ({
                ...server,
                stacks: server.stacks.filter(stack => inStateGroup(stack, this.filter)),
            }));

            if (this.groupBy === "server") {
                // Hide servers without a match while narrowing down, but show an empty server otherwise
                return this.$root.stackSearch || this.filter !== "all" ? servers.filter(server => server.stacks.length > 0) : servers;
            }

            const stacks = servers.flatMap(server => server.stacks);
            if (this.groupBy === "name") {
                return stacks.length === 0 ? [] : [{
                    id: "all",
                    title: "",
                    stacks: stacks.sort(compareStacks),
                }];
            }
            return STATES.map(state => ({
                id: state,
                title: this.$t("state_" + state),
                stacks: stacks.filter(stack => stackState(stack) === state),
            })).filter(group => group.stacks.length > 0);
        },
    },
    watch: {
        groupBy(groupBy) {
            localStorage.stackView = groupBy;
        },
    },
    methods: {
        matches(stack) {
            const search = this.$root.stackSearch.trim().toLowerCase();
            return search === ""
                || stack.name.toLowerCase().includes(search)
                || stackTitle(stack).toLowerCase().includes(search)
                || this.$root.serverName(stack.endpoint || "").toLowerCase().includes(search)
                || (stack.info?.services ?? []).some(service => service.name.toLowerCase().includes(search));
        },
    },
};
</script>

<style lang="scss" scoped>
.tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
    padding-bottom: 22px;
    border-bottom: 1px solid var(--rule);

    h1 {
        margin: 0;
    }
}

.count {
    padding: 2px 10px;
    border: 1px solid var(--line);
    border-radius: 8px;
    color: var(--label);
    font-size: 13px;
}

// Whichever comes first is pushed to the right
.update-servers,
.count + .segments {
    margin-left: auto;

    @media (max-width: 760px) {
        margin-left: 0;
    }
}

.chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 20px 0;

    button {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 44px;
        padding: 0 14px;
        border: 1px solid var(--line);
        border-radius: 22px;
        color: var(--label);
        background: none;
        font-size: 14px;
        font-weight: 500;

        &:hover {
            border-color: var(--soft);
        }

        &[aria-pressed="true"] {
            border-color: transparent;
            color: var(--pill-ink);
            background: var(--pill);
        }
    }

    .tone-all {
        --tone: var(--sky);
    }

    .dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--tone);
    }

    .number {
        color: var(--soft);
    }

    [aria-pressed="true"] .number {
        color: color-mix(in srgb, var(--pill-ink) 72%, var(--pill));
    }
}

section + section {
    margin-top: 32px;
}

.group-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;

    h2 {
        flex: 1 1 180px;
        margin: 0;
    }

    a {
        color: var(--ink) !important;
        text-decoration: none;

        &:hover {
            color: var(--link) !important;
        }
    }
}

.address {
    display: block;
    margin-top: 4px;
    color: var(--soft);
    font-size: 12px;
    font-weight: 400;
}

.rows {
    display: grid;
    gap: 8px;
}

.empty {
    padding: 60px 0;
    color: var(--soft);
    text-align: center;
}
</style>
