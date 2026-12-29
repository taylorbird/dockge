<template>
    <span class="look" :class="{ bare, dimmed: color, small: size < 30 }" :style="style" aria-hidden="true">
        <font-awesome-icon v-if="symbol.icon" :icon="symbol.icon" />
        <svg v-else-if="logo" viewBox="0 0 24 24"><path :d="logo.path" /></svg>
        <template v-else>{{ letters }}</template>
    </span>
</template>

<script>
import { initials } from "../../../common/stack-look";
import { getLogo, resolveSymbol } from "../logos";

export default {
    props: {
        /** Gives the letters when no icon is chosen */
        name: {
            type: String,
            required: true,
        },
        look: {
            type: Object,
            default: null,
        },
        /** Pixels */
        size: {
            type: Number,
            default: 44,
        },
        /** Docker images to take a logo from when nothing is chosen, most important first */
        images: {
            type: Array,
            default: () => [],
        },
        /** Color of the stack (muted, so status colors stand out). Everything else is neutral. */
        color: {
            type: String,
            default: "",
        },
        /** Only the symbol, in the color of the text around it */
        bare: {
            type: Boolean,
            default: false,
        },
    },
    computed: {
        symbol() {
            return resolveSymbol(this.look, this.images);
        },
        logo() {
            return getLogo(this.symbol.logo);
        },
        style() {
            return {
                "--size": this.size + "px",
                "--c": this.color || undefined,
            };
        },
        letters() {
            // Two letters are unreadable in the small labels
            const letters = initials(this.name);
            return this.size < 30 ? letters.charAt(0) : letters;
        },
    },
};
</script>

<style lang="scss" scoped>
.look {
    display: inline-grid;
    place-items: center;
    flex: none;
    width: var(--size);
    height: var(--size);
    border-radius: 22%;
    color: var(--ink);
    background: var(--tile);
    font-family: Figtree, sans-serif;
    font-size: calc(var(--size) * 0.36);
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1;

    svg:not(.svg-inline--fa) {
        width: 1.15em;
        fill: currentcolor;
    }

    // Any smaller and the letter in a label is unreadable
    &.small {
        font-size: calc(var(--size) * 0.42);
    }

    &.bare {
        color: inherit;
        background: none;
    }
}
</style>
