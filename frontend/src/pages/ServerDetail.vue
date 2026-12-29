<template>
    <div>
        <div class="head">
            <div>
                <h1>{{ name }}</h1>
                <span v-if="$root.serverAddresses[agentKey]" class="address mono">{{ $root.serverAddresses[agentKey] }}</span>
                <span class="soft">
                    {{ online ? $t("agentOnline") : $t("agentOffline") }}<template v-if="version"> · Dockge {{ version }}</template>
                </span>
            </div>
        </div>

        <div class="rows">
            <StackRow v-for="stack in stacks" :key="stack.name" :stack="stack" />
        </div>
        <p v-if="stacks.length === 0" class="soft">{{ online ? $t("noStacksOnServer") : $t("serverNotConnected") }}</p>

        <!-- Dockge itself. Stays while the server restarts during an update. -->
        <template v-if="online || $root.selfUpdates[agentKey]">
            <h2>{{ $t("selfUpdateTitle") }}</h2>
            <SelfUpdate :key="agentKey" :agent-key="agentKey" />
        </template>

        <h2>{{ $t("manageServer") }}</h2>
        <div class="shadow-box big-padding">
            <form @submit.prevent="updateName">
                <label for="updatedName" class="form-label">{{ $t("Friendly Name") }}</label>
                <div class="update-name">
                    <input id="updatedName" v-model="updatedName" type="text" class="form-control" maxlength="60" :placeholder="name" />
                    <button type="submit" class="act">{{ $t("Update Name") }}</button>
                </div>
            </form>

            <template v-if="agentKey !== ''">
                <button type="button" class="btn btn-danger mt-4" @click="showRemoveDialog = true">{{ $t("removeAgent") }}</button>

                <BModal v-model="showRemoveDialog" :okTitle="$t('removeAgent')" okVariant="danger" @ok="removeAgent">
                    <p>{{ agent?.url }}</p>
                    {{ $t("removeAgentMsg") }}
                </BModal>
            </template>
        </div>
    </div>
</template>

<script>
import SelfUpdate from "../components/SelfUpdate.vue";
import StackRow from "../components/StackRow.vue";

export default {
    components: {
        SelfUpdate,
        StackRow,
    },
    data() {
        return {
            updatedName: "",
            showRemoveDialog: false,
        };
    },
    computed: {
        /** Key into $root.agentList ("" = this instance) */
        agentKey() {
            const endpoint = decodeURIComponent(this.$route.params.endpoint);
            return endpoint === "current" ? "" : endpoint;
        },

        agent() {
            return this.$root.agentList[this.agentKey];
        },

        name() {
            return this.$root.serverName(this.agentKey);
        },

        savedName() {
            return this.agentKey === "" ? this.$root.looks["server:"]?.name : this.agent?.name;
        },

        online() {
            return this.$root.agentStatusList[this.agentKey] === "online";
        },

        version() {
            return this.$root.agentVersion(this.agentKey);
        },

        stacks() {
            return this.$root.stacksOn(this.agentKey);
        },
    },
    watch: {
        savedName: {
            handler(name) {
                this.updatedName = name || "";
            },
            immediate: true,
        },
    },
    methods: {
        updateName() {
            // This instance is not in its own list of agents
            if (this.agentKey === "") {
                this.$root.saveLook("server:", {
                    ...this.$root.looks["server:"],
                    name: this.updatedName,
                });
                return;
            }
            this.$root.getSocket().emit("updateAgent", this.agent.url, this.updatedName, (res) => {
                this.$root.toastRes(res);
            });
        },

        removeAgent() {
            const endpoint = this.agentKey;
            this.$root.getSocket().emit("removeAgent", this.agent.url, (res) => {
                this.$root.toastRes(res);
                if (res.ok) {
                    // Remove everything known about the removed server
                    delete this.$root.allAgentStackList[endpoint];
                    delete this.$root.agentVersionList[endpoint];
                    delete this.$root.selfUpdates[endpoint];
                    this.$router.push("/");
                }
            });
        },
    },
};
</script>

<style lang="scss" scoped>
.head {
    display: flex;
    align-items: center;
    gap: 18px;
    margin-bottom: 28px;

    h1 {
        margin: 0;
        overflow-wrap: anywhere;
    }
}

.address {
    display: block;
    margin: 4px 0;
    color: var(--soft);
}

.rows {
    display: grid;
    gap: 18px;
}

h2 {
    margin: 42px 0 14px;
}

.update-name {
    display: flex;
    gap: 10px;
    max-width: 460px;
}
</style>
