<template>
    <div class="shell">
        <ServerSidebar />
        <div class="content">
            <!-- Add :key to disable vue router re-use the same component -->
            <router-view :key="$route.fullPath" />
        </div>
    </div>
</template>

<script>
import ServerSidebar from "../components/ServerSidebar.vue";

export default {
    components: {
        ServerSidebar,
    },
};
</script>

<style lang="scss" scoped>
.shell {
    display: grid;
    grid-template-columns: var(--sidebar-width) minmax(0, 1fr);
    align-items: start;
}

.content {
    width: 100%;
    max-width: 1500px;
    margin-inline: auto;
    padding: 32px clamp(18px, 3.4vw, 52px) 40px;
}

@media (max-width: 900px) {
    .shell {
        grid-template-columns: minmax(0, 1fr);
    }

    .content {
        padding: 22px 16px 48px;
    }
}
</style>
