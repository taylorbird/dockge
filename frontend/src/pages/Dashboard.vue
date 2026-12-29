<template>
    <div class="page-width shell">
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
    grid-template-columns: 250px minmax(0, 1fr);
    align-items: start;
    gap: clamp(40px, 5vw, 88px);
}

.content {
    padding-top: 34px;
}

@media (max-width: 900px) {
    .shell {
        grid-template-columns: minmax(0, 1fr);
        gap: 0;
    }

    .content {
        padding-top: 22px;
    }
}
</style>
