<template>
    <div class="shadow-box big-padding">
        <p v-if="!info && !noResponse" class="mb-0">{{ $t("imageUpdateChecking") }}</p>
        <p v-else-if="!info" class="mb-0">{{ $t("selfUpdateNoResponse") }}</p>

        <template v-else>
            <!-- Progress -->
            <div v-if="inProgress" role="status" class="progress-line">
                <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                <span>{{ progressMsg }}</span>
            </div>

            <template v-else>
                <!-- Result of the last update -->
                <div v-if="result" class="alert" :class="result.class" role="status">
                    {{ result.msg }}
                    <div v-if="showDetails && info.state.message" class="mt-2">{{ info.state.message }}</div>
                    <details v-if="showDetails && info.state.logs" class="mt-2">
                        <summary>{{ $t("selfUpdateLogs") }}</summary>
                        <pre class="logs">{{ info.state.logs }}</pre>
                    </details>
                </div>

                <p v-if="!info.supported" class="mb-0">{{ info.unsupportedReason }}</p>
                <template v-else>
                    <p>
                        <template v-if="info.updateAvailable === true">{{ $t("selfUpdateAvailable") }}</template>
                        <template v-else-if="info.updateAvailable === false">{{ $t("selfUpdateNone") }}</template>
                        <template v-else>{{ $t("selfUpdateUnknown") }}</template>
                        <code class="ms-1">{{ info.image }}</code>
                    </p>
                    <button
                        class="act"
                        :class="{ update: info.updateAvailable }"
                        :disabled="starting || info.updateAvailable === false"
                        @click="showConfirm = true"
                    >
                        {{ $t("selfUpdateButton") }}
                    </button>
                </template>
            </template>
        </template>

        <BModal v-model="showConfirm" :title="$t('selfUpdateButton')" :okTitle="$t('selfUpdateButton')" :cancelTitle="$t('cancel')" @ok="start">
            {{ $t("selfUpdateConfirm") }}
        </BModal>
    </div>
</template>

<script>
const NO_RESPONSE_MS = 15 * 1000;

export default {
    props: {
        /** Key into $root.agentList ("" = local agent) */
        agentKey: {
            type: String,
            required: true,
        },
    },
    data() {
        return {
            noResponse: false,
            starting: false,
            showConfirm: false,
            noResponseTimer: null,
        };
    },
    computed: {
        info() {
            return this.$root.selfUpdates[this.agentKey];
        },

        /** Whether an update ran while this page was open */
        watched() {
            return this.$root.selfUpdateWatched[this.agentKey] === true;
        },

        online() {
            return this.$root.agentStatusList[this.agentKey] === "online";
        },

        version() {
            return this.$root.agentVersion(this.agentKey);
        },

        inProgress() {
            return this.info?.inProgress === true;
        },

        progressMsg() {
            // Dockge is down while its container is replaced
            if (!this.online) {
                return this.$t("selfUpdateRestarting");
            }
            return this.$t({
                "pulling": "selfUpdatePulling",
                "verifying": "selfUpdateVerifying",
                "rolling-back": "selfUpdateRollingBack",
            }[this.info.state?.phase] || "selfUpdateRestarting");
        },

        showDetails() {
            return [ "failed", "rolled-back" ].includes(this.info.state?.phase);
        },

        result() {
            const state = this.info.state;
            switch (state?.phase) {
                case "failed":
                    return {
                        class: "alert-danger",
                        msg: this.$t("selfUpdateFailed"),
                    };
                case "rolled-back":
                    return {
                        class: "alert-warning",
                        msg: this.$t("selfUpdateRolledBack", [ state.fromVersion ]),
                    };
                case "succeeded":
                    return this.recent(state) ? {
                        class: "alert-success",
                        msg: this.$t("selfUpdateSucceeded", [ state.fromVersion, this.version ]),
                    } : null;
                case "up-to-date":
                    return this.watched ? {
                        class: "alert-info",
                        msg: this.$t("selfUpdateNone"),
                    } : null;
                default:
                    return null;
            }
        },
    },
    mounted() {
        // Opening the page checks again; Dockge versions without self-update never answer
        this.$root.loadSelfUpdate(this.agentKey);
        this.noResponseTimer = setTimeout(() => {
            this.noResponse = true;
        }, NO_RESPONSE_MS);
    },
    beforeUnmount() {
        clearTimeout(this.noResponseTimer);
    },
    methods: {
        /**
         * The page reloads when the server it is served from changes version, so success cannot rely on `watched`
         * @param {object} state Update state
         * @returns {boolean} Whether the update finished in the last 10 minutes
         */
        recent(state) {
            return this.watched || Date.now() - new Date(state.updatedAt).getTime() < 10 * 60 * 1000;
        },

        start() {
            this.starting = true;
            this.$root.startSelfUpdate(this.agentKey, () => {
                this.starting = false;
            });
        },
    },
};
</script>

<style lang="scss" scoped>
.progress-line {
    display: flex;
    align-items: center;
    gap: 10px;
}

.logs {
    max-height: 240px;
    overflow: auto;
    margin: 8px 0 0;
    font-size: 12px;
    white-space: pre-wrap;
}
</style>
