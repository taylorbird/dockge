<template>
    <button v-if="info?.inProgress" type="button" class="act update" disabled>
        <font-awesome-icon icon="rotate" spin /> {{ $t("updatingServer") }}
    </button>
    <router-link v-else-if="info?.updateAvailable" :to="'/server/' + encodeURIComponent(agentKey || 'current')" class="act update">
        <font-awesome-icon icon="arrow-up" /> {{ $t("selfUpdateButton") }}
    </router-link>
    <span v-else-if="version" class="soft">Dockge {{ version }}</span>
</template>

<script>
export default {
    props: {
        /** Key into $root.agentList ("" = this instance) */
        agentKey: {
            type: String,
            required: true,
        },
    },
    computed: {
        info() {
            return this.$root.selfUpdates[this.agentKey];
        },
        version() {
            return this.$root.agentVersion(this.agentKey);
        },
    },
};
</script>

<style lang="scss" scoped>
a.act.update {
    color: #3a2600 !important;
}
</style>
