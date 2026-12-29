<template>
    <div :class="classes">
        <div v-if="! $root.socketIO.connected && ! $root.socketIO.firstConnect" class="lost-connection">
            <div class="container-fluid">
                {{ $root.socketIO.connectionErrorMsg }}
                <div v-if="$root.socketIO.showReverseProxyGuide">
                    {{ $t("reverseProxyMsg1") }} <a href="https://github.com/louislam/uptime-kuma/wiki/Reverse-Proxy" target="_blank">{{ $t("reverseProxyMsg2") }}</a>
                </div>
            </div>
        </div>

        <header v-if="$root.loggedIn">
            <div class="bar">
                <router-link to="/" class="brand focusable" @click="$root.stackSearch = ''">
                    <object width="34" height="34" data="/icon.svg" aria-hidden="true" tabindex="-1" />
                    <span>Dockge</span>
                </router-link>

                <label class="search">
                    <LineIcon name="search" />
                    <input
                        v-model="$root.stackSearch" type="search" autocomplete="off"
                        :placeholder="$t('findStack')" :aria-label="$t('findStack')" @input="showResults"
                    />
                </label>

                <router-link to="/compose" class="act go new-stack" :aria-label="$t('newStack')">
                    <LineIcon name="plus" :size="14" /> <span>{{ $t("newStack") }}</span>
                </router-link>

                <div class="dropdown">
                    <button v-if="signedIn" type="button" class="act user" data-bs-toggle="dropdown" aria-expanded="false" :aria-label="$t('menu') + ' ' + $root.username">
                        <LookIcon :name="$root.username" :look="$root.looks.user" :size="32" class="avatar" />
                        <span class="username">{{ $root.username }}</span>
                        <LineIcon name="down" :size="11" />
                    </button>
                    <button v-else type="button" class="act square" data-bs-toggle="dropdown" aria-expanded="false" :aria-label="$t('menu')">
                        <font-awesome-icon icon="gear" />
                    </button>

                    <ul class="dropdown-menu dropdown-menu-end">
                        <template v-if="signedIn">
                            <li><span class="dropdown-item-text soft">{{ $root.username }}</span></li>
                            <li>
                                <router-link to="/settings/security" class="dropdown-item">
                                    <font-awesome-icon icon="user" fixed-width /> {{ $t("yourAccount") }}
                                </router-link>
                            </li>
                        </template>
                        <li>
                            <router-link to="/settings/general" class="dropdown-item">
                                <font-awesome-icon icon="gear" fixed-width /> {{ $t("Settings") }}
                            </router-link>
                        </li>
                        <li>
                            <router-link to="/console" class="dropdown-item">
                                <font-awesome-icon icon="terminal" fixed-width /> {{ $t("console") }}
                            </router-link>
                        </li>
                        <li>
                            <button type="button" class="dropdown-item" @click="scanFolder">
                                <font-awesome-icon icon="arrows-rotate" fixed-width /> {{ $t("scanFolder") }}
                            </button>
                        </li>
                        <li v-if="signedIn">
                            <button type="button" class="dropdown-item" @click="$root.logout">
                                <font-awesome-icon icon="sign-out-alt" fixed-width /> {{ $t("Logout") }}
                            </button>
                        </li>
                    </ul>
                </div>
            </div>
        </header>

        <main>
            <div v-if="$root.socketIO.connecting" class="container mt-5">
                <h4>{{ $t("connecting...") }}</h4>
            </div>

            <router-view v-if="$root.loggedIn" />
            <Login v-if="! $root.loggedIn && $root.allowLoginDialog" />
        </main>

        <LookPicker />
    </div>
</template>

<script>
import LineIcon from "../components/LineIcon.vue";
import Login from "../components/Login.vue";
import LookIcon from "../components/LookIcon.vue";
import LookPicker from "../components/LookPicker.vue";
import { ALL_ENDPOINTS } from "../../../common/util-common";

export default {

    components: {
        LineIcon,
        Login,
        LookIcon,
        LookPicker,
    },

    computed: {

        // Theme or Mobile
        classes() {
            const classes = {};
            classes[this.$root.theme] = true;
            classes["mobile"] = this.$root.isMobile;
            return classes;
        },

        /** With sign-in turned off there is no user to show */
        signedIn() {
            return this.$root.info.authEnabled !== false && !!this.$root.username;
        },
    },

    methods: {
        scanFolder() {
            this.$root.emitAgent(ALL_ENDPOINTS, "requestStackList", (res) => {
                this.$root.toastRes(res);
            });
        },

        /** Search results are on the list of all stacks */
        showResults() {
            if (this.$root.stackSearch && this.$route.path !== "/") {
                this.$router.push("/");
            }
        },
    },

};
</script>

<style lang="scss" scoped>
header {
    position: relative;
    z-index: 1000;
    padding: 14px 0;
    border-bottom: 1px solid var(--hairline);
    background: var(--side);

    // Outlines on the header are a step brighter than on the page
    --line: var(--side-line);

    @media (min-width: 901px) {
        position: sticky;
        top: 0;
        height: var(--header-height);
    }
}

.bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
    padding-inline: 28px;

    @media (max-width: 900px) {
        padding-inline: 16px;
    }
}

.brand {
    display: flex;

    // The search box starts where the sidebar ends
    @media (min-width: 901px) {
        width: calc(var(--sidebar-width) - 40px);
    }

    align-items: center;
    gap: 10px;
    color: var(--ink) !important;
    font-size: 20px;
    font-weight: 700;
    text-decoration: none;

    // The logo is an embedded document, which would swallow the click
    object {
        pointer-events: none;
    }
}

.search {
    flex: 1 1 200px;
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    max-width: 560px;
    height: 44px;
    padding: 0 14px;
    border: 1px solid var(--line);
    border-radius: 22px;
    color: var(--soft);
    background: var(--bg);

    &:focus-within {
        outline: 2px solid var(--link);
        outline-offset: 1px;
    }

    input {
        flex: 1;
        min-width: 0;
        height: 40px;
        border: 0;
        outline: 0;
        color: var(--ink);
        background: none;
    }
}

.new-stack {
    margin-left: auto;
    background: linear-gradient(135deg, var(--sky) 55%, var(--mint)) !important;
}

.user {
    padding: 0 12px 0 5px;
}

.avatar {
    border-radius: 50%;
    color: color-mix(in srgb, var(--sky) 35%, var(--ink));
}

.username {
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
}

.dropdown-menu {
    min-width: 230px;
    margin-top: 10px !important;
    padding: 8px;
    border-radius: 14px;
}

.dropdown-item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    border-radius: 10px;
    color: var(--ink) !important;
    font-weight: 500;

    &:hover,
    &:focus-visible,
    &:active {
        background: var(--side-active);
    }
}

main {
    min-height: calc(100vh - var(--header-height));
}

.lost-connection {
    padding: 5px;
    background-color: crimson;
    color: white;
    position: fixed;
    width: 100%;
    z-index: 99999;
}

@media (max-width: 760px) {
    .brand {
        flex: 1;
    }

    .search {
        order: 3;
        flex-basis: 100%;
        max-width: none;
    }

    .new-stack {
        width: 44px;
        padding: 0;

        span {
            display: none;
        }
    }

    .username {
        display: none;
    }
}
</style>
