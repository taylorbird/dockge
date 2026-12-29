<template>
    <BModal v-model="open" hide-footer centered :title="$t('lookTitle')" @hidden="$root.lookPicker = null">
        <div v-if="request" class="picker">
            <div class="preview">
                <LookIcon :name="request.name" :look="choice" :images="request.images" :color="previewColor" :size="88" />
                <strong>{{ request.title ?? request.name }}</strong>
            </div>

            <div v-if="request.colors" class="options" role="group" :aria-label="$t('lookColor')">
                <button
                    v-for="(hex, color) in colors" :key="color" type="button" class="focusable" :style="{ background: hex }"
                    :aria-label="color" :title="color" :aria-pressed="color === choice.color" @click="choice.color = color === choice.color ? undefined : color"
                ></button>
            </div>

            <div class="segments mb-3" role="group">
                <button type="button" class="focusable" :aria-pressed="automatic" @click="setSymbol({})">{{ $t("lookAutomatic") }}</button>
                <button type="button" class="focusable" :aria-pressed="choice.icon === 'letters'" @click="setSymbol({ icon: 'letters' })">{{ $t("lookLetters") }}</button>
            </div>

            <input v-model="search" type="search" class="form-control mb-3" :placeholder="$t('lookSearch')" :aria-label="$t('lookSearch')" autocomplete="off">

            <div class="options symbols" role="group" :aria-label="$t('lookIcon')">
                <button
                    v-for="icon in icons" :key="icon" type="button" class="focusable"
                    :aria-label="icon" :title="icon" :aria-pressed="icon === choice.icon" @click="setSymbol({ icon })"
                >
                    <font-awesome-icon :icon="icon" />
                </button>
                <button
                    v-for="logo in logos" :key="'logo-' + logo.slug" type="button" class="focusable"
                    :aria-label="logo.title" :title="logo.title" :aria-pressed="logo.slug === choice.logo" @click="setSymbol({ logo: logo.slug })"
                >
                    <LookIcon :name="logo.title" :look="{ logo: logo.slug }" :size="44" bare />
                </button>
                <span v-if="icons.length + logos.length === 0" class="soft none">{{ $t("lookNoMatch") }}</span>
            </div>

            <button type="button" class="act go w-100" :disabled="saving" @click="save">{{ $t("lookSave") }}</button>
        </div>
    </BModal>
</template>

<script>
import LookIcon from "./LookIcon.vue";
import { LOOK_COLORS, LOOK_ICONS } from "../../../common/stack-look";
import { searchLogos, stackColor } from "../logos";

export default {
    components: {
        LookIcon,
    },
    data() {
        return {
            open: false,
            saving: false,
            choice: {},
            colors: LOOK_COLORS,
            search: "",
        };
    },
    computed: {
        request() {
            return this.$root.lookPicker;
        },
        automatic() {
            return !this.choice.icon && !this.choice.logo;
        },
        icons() {
            const search = this.search.trim().toLowerCase();
            return LOOK_ICONS.filter(icon => icon.includes(search));
        },
        logos() {
            return searchLogos(this.search);
        },
        previewColor() {
            return this.request.colors ? stackColor({
                name: this.request.name,
                info: {
                    look: this.choice,
                    services: this.request.images.map(image => ({ image })),
                },
            }) : "";
        },
    },
    watch: {
        request(request) {
            if (request) {
                this.choice = { ...request.look };
                this.saving = false;
                this.search = "";
                this.open = true;
            }
        },
    },
    methods: {
        /**
         * @param symbol { icon }, { logo }, or empty for automatic
         */
        setSymbol(symbol) {
            this.choice = {
                color: this.choice.color,
                ...symbol,
            };
        },

        save() {
            this.saving = true;
            this.request.save({ ...this.choice }, (ok) => {
                this.saving = false;
                if (ok) {
                    this.open = false;
                }
            });
        },
    },
};
</script>

<style lang="scss" scoped>
.preview {
    display: grid;
    justify-items: center;
    gap: 10px;
    margin-bottom: 18px;
    font-size: 20px;
    overflow-wrap: anywhere;
}

.options {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(46px, 1fr));
    gap: 8px;
    margin-bottom: 20px;

    button {
        height: 46px;
        border: 0;
        border-radius: 9px;
        color: var(--ink);
        background: var(--inset);
        font-size: 18px;

        &[aria-pressed="true"] {
            outline: 2px solid var(--ink);
            outline-offset: 2px;
        }
    }

    &.symbols {
        max-height: 270px;
        padding: 5px;
        overflow-y: auto;
    }

    .none {
        grid-column: 1 / -1;
    }
}
</style>
