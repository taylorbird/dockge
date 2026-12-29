<template>
    <div>
        <div class="tools">
            <h1>{{ $t("allStacks") }}</h1>

            <button v-if="$root.updatableServers.length > 1" type="button" class="act update" :disabled="updating" @click="showUpdateDialog = true">
                <font-awesome-icon :icon="updating ? 'rotate' : 'arrow-up'" :spin="updating" />
                {{ updating ? $t("updatingServers") : $t("updateServers", [ $root.updatableServers.length ]) }}
            </button>

            <div class="segments" role="group" :aria-label="$t('groupBy')">
                <button v-for="option in [ 'server', 'status' ]" :key="option" type="button" class="focusable" :aria-pressed="groupBy === option" @click="groupBy = option">
                    {{ $t("groupBy_" + option) }}
                </button>
            </div>
        </div>

        <ul class="key" :aria-label="$t('statusKey')">
            <li v-for="state in [ 'running', 'partial', 'failed', 'stopped' ]" :key="state"><span :class="'tone-' + state"></span>{{ $t("key_" + state) }}</li>
        </ul>

        <section v-for="group in groups" :key="group.id">
            <div class="group-head">
                <template v-if="groupBy === 'server'">
                    <h2><router-link :to="'/server/' + encodeURIComponent(group.id || 'current')">{{ group.title }}</router-link><span v-if="$root.serverAddresses[group.id]" class="address mono">{{ $root.serverAddresses[group.id] }}</span></h2>
                    <ServerVersion :agent-key="group.id" />
                </template>
                <h2 v-else>{{ group.title }}</h2>
            </div>

            <div class="rows">
                <StackRow v-for="stack in group.stacks" :key="stack.name + '_' + stack.endpoint" :stack="stack" :show-server="groupBy === 'status'" />
            </div>
            <p v-if="group.stacks.length === 0" class="soft">{{ $root.agentStatusList[group.id] === "online" ? $t("noStacksOnServer") : $t("serverNotConnected") }}</p>
        </section>

        <p v-if="groups.length === 0" class="empty">{{ $root.stackSearch ? $t("noStacksMatch") : $t("noStacksYet") }}</p>

        <BModal v-model="showUpdateDialog" :title="$t('selfUpdateButton')" :okTitle="$t('selfUpdateButton')" :cancelTitle="$t('cancel')" @ok="$root.updateAllServers()">
            {{ $t("updateServersConfirm") }}
        </BModal>
    </div>
</template>

<script>
import ServerVersion from "../components/ServerVersion.vue";
import StackRow from "../components/StackRow.vue";
import { stackState } from "../util-stack";

const STATES = [ "failed", "unhealthy", "partial", "starting", "running", "finished", "stopped", "inactive", "unknown" ];

export default {
    components: {
        ServerVersion,
        StackRow,
    },
    data() {
        return {
            groupBy: localStorage.stackGroupBy === "status" ? "status" : "server",
            showUpdateDialog: false,
        };
    },
    computed: {
        updating() {
            return this.$root.updatingAll || this.$root.updatableServers.some(key => this.$root.selfUpdates[key].inProgress);
        },

        groups() {
            const servers = Object.keys(this.$root.agentList)
                .map(key => ({
                    id: key,
                    title: this.$root.serverName(key),
                    stacks: this.$root.stacksOn(key).filter(this.matches),
                }))
                .sort((a, b) => (a.id === "" ? -1 : b.id === "" ? 1 : a.title.localeCompare(b.title)));

            if (this.groupBy === "server") {
                // Hide servers without a match while searching, but show an empty server otherwise
                return this.$root.stackSearch ? servers.filter(server => server.stacks.length > 0) : servers;
            }

            const stacks = servers.flatMap(server => server.stacks);
            return STATES.map(state => ({
                id: state,
                title: this.$t("state_" + state),
                stacks: stacks.filter(stack => stackState(stack) === state),
            })).filter(group => group.stacks.length > 0);
        },
    },
    watch: {
        groupBy(groupBy) {
            localStorage.stackGroupBy = groupBy;
        },
    },
    methods: {
        matches(stack) {
            const search = this.$root.stackSearch.trim().toLowerCase();
            return search === ""
                || stack.name.toLowerCase().includes(search)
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
    gap: 10px 14px;

    h1 {
        flex: 1 1 220px;
        margin: 0;
    }
}

.key {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 20px;
    margin: 16px 0 0;
    padding: 0;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
    list-style: none;

    li {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    span {
        width: 10px;
        height: 18px;
        border-radius: 2px;
        background: var(--strip);
    }
}

section {
    margin-top: 30px;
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
    font-size: 14px;
    font-weight: 400;
}

.rows {
    display: grid;
    gap: 18px;
}

.empty {
    padding: 60px 0;
    text-align: center;
}
</style>
