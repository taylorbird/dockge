<template>
    <strong class="state" :class="[ 'tone-' + state, { pill, off } ]">{{ $t("state_" + state) }}</strong>
</template>

<script>
import { isOff, stackState } from "../util-stack";

export default {
    props: {
        stack: {
            type: Object,
            default: null,
        },
        /** Colored badge instead of colored text */
        pill: {
            type: Boolean,
            default: false,
        },
    },
    computed: {
        state() {
            return stackState(this.stack);
        },
        off() {
            return isOff(this.stack);
        },
    },
};
</script>

<style lang="scss" scoped>
.state {
    color: var(--tone-text);
}

.pill {
    padding: 3px 12px;
    border: 2px solid var(--tone);
    border-radius: 7px;
    color: var(--tone-ink);
    background: var(--tone);

    &.off {
        border-style: dotted;
        color: #cdd6e8;
        background: none;
    }
}
</style>
