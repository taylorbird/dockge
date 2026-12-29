<template>
    <strong class="state" :class="[ 'tone-' + state, { pill } ]">{{ $t("state_" + state) }}</strong>
</template>

<script>
import { stackState } from "../util-stack";

export default {
    props: {
        stack: {
            type: Object,
            default: null,
        },
        /** Outlined badge instead of plain text */
        pill: {
            type: Boolean,
            default: false,
        },
    },
    computed: {
        state() {
            return stackState(this.stack);
        },
    },
};
</script>

<style lang="scss" scoped>
.state {
    color: var(--tone-text);
    font-weight: 400;
}

.pill {
    padding: 3px 12px;
    border: 1px solid var(--tone);
    border-radius: 14px;
    background: var(--card);
    font-weight: 500;
}
</style>
