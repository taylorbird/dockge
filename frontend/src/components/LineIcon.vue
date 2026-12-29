<template>
    <svg class="line-icon" :class="{ solid: icon.solid }" :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true">
        <path :d="icon.path" />
    </svg>
</template>

<script>
/** Drawn in a 24 by 24 box, as thin lines unless solid */
const ICONS = {
    search: { path: "M18 11a7 7 0 1 1-14 0a7 7 0 0 1 14 0M20 20l-4-4" },
    server: { path: "M5 4h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM5 13h14a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zM7 7.5h.01M7 16.5h.01" },
    plus: { path: "M12 5v14M5 12h14" },
    down: { path: "M6 9l6 6 6-6" },
    up: { path: "M6 15l6-6 6 6" },
    update: { path: "M12 19V5M6 11l6-6 6 6" },
    restart: { path: "M20 12a8 8 0 1 1-3-6.2M20 4v5h-5" },
    stop: {
        path: "M6 6h12v12H6z",
        solid: true,
    },
    start: {
        path: "M7 4l13 8-13 8z",
        solid: true,
    },
};

export default {
    props: {
        /** Key of ICONS */
        name: {
            type: String,
            required: true,
        },
        /** Pixels */
        size: {
            type: Number,
            default: 15,
        },
    },
    computed: {
        icon() {
            return ICONS[this.name];
        },
    },
};
</script>

<style lang="scss" scoped>
.line-icon {
    flex: none;
    fill: none;
    stroke: currentcolor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;

    &.solid {
        fill: currentcolor;
        stroke: none;
    }
}
</style>
