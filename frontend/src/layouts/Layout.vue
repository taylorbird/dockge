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
            <div class="page-width bar">
                <router-link to="/" class="brand focusable" @click="$root.stackSearch = ''">
                    <object width="42" height="42" data="/icon.svg" aria-hidden="true" tabindex="-1" />
                    <span>Dockge</span>
                </router-link>

                <input
                    v-model="$root.stackSearch" type="search" class="search focusable" autocomplete="off"
                    :placeholder="$t('findStack')" :aria-label="$t('findStack')" @input="showResults"
                />

                <router-link to="/compose" class="act go new-stack" :aria-label="$t('newStack')">
                    <font-awesome-icon icon="plus" /> <span>{{ $t("newStack") }}</span>
                </router-link>

                <div class="dropdown">
                    <button type="button" class="menu-button focusable" data-bs-toggle="dropdown" aria-expanded="false" :aria-label="$t('menu')">
                        <LookIcon v-if="signedIn" :name="$root.username" :look="$root.looks.user" :size="44" />
                        <span v-else class="act square"><font-awesome-icon icon="gear" /></span>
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
import Login from "../components/Login.vue";
import LookIcon from "../components/LookIcon.vue";
import LookPicker from "../components/LookPicker.vue";
import { ALL_ENDPOINTS } from "../../../common/util-common";

export default {

    components: {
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
    background: var(--card);
    border-bottom: 2px solid var(--line);
}

.bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
}

.brand {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--ink) !important;
    font-size: 24px;
    font-weight: 800;
    text-decoration: none;

    // The logo is an embedded document, which would swallow the click
    object {
        pointer-events: none;
    }
}

.search {
    flex: 1 1 200px;
    min-width: 0;
    min-height: 46px;
    padding: 0 18px;
    border: 2px solid var(--line);
    border-radius: 9px;
    color: var(--ink);
    background: var(--inset);
}

.menu-button {
    padding: 0;
    border: 0;
    border-radius: 9px;
    background: none;
}

.dropdown-menu {
    min-width: 230px;
    margin-top: 10px !important;
    padding: 8px;
    border: 2px solid var(--line);
    border-radius: 12px;
    color: var(--ink);
    background: var(--card);
}

.dropdown-item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    border-radius: 8px;
    color: var(--ink) !important;
    font-weight: 700;

    &:hover,
    &:focus-visible,
    &:active {
        background: var(--inset);
    }
}

main {
    min-height: calc(100vh - 80px);
    padding-bottom: 48px;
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
    }

    .new-stack {
        width: 44px;
        padding: 0;

        span {
            display: none;
        }
    }
}
</style>
