import { defineComponent } from "vue";

const POLL_MS = 2000;
const REFRESH_MS = 10 * 60 * 1000;

const timers : Record<string, ReturnType<typeof setTimeout>> = {};

/**
 * Dockge updates on every server, keyed by endpoint ("" = this instance).
 * Kept on the root so the sidebar, the stack list and the server page show the same thing.
 */
export default defineComponent({
    data() {
        return {
            // Last answer of getSelfUpdateInfo per server. Missing = not asked yet, or a version without self-update.
            selfUpdates: {},
            // Servers updated while this page was open
            selfUpdateWatched: {},
            updatingAll: false,
        };
    },
    computed: {
        /** Servers whose registry has a newer Dockge image, or that are updating right now */
        updatableServers() : string[] {
            return Object.keys(this.agentList).filter(key => {
                const info = this.selfUpdates[key];
                return info && (info.inProgress || info.updateAvailable === true);
            });
        },
    },
    watch: {
        loggedIn(loggedIn) {
            if (loggedIn) {
                this.loadSelfUpdate("");
            }
        },
        agentStatusList: {
            handler(list) {
                for (const key of Object.keys(list)) {
                    // Also when it comes back after a restart
                    if (key !== "" && list[key] === "online" && !timers[key]) {
                        this.loadSelfUpdate(key);
                    } else if (key !== "" && list[key] !== "online" && !this.selfUpdates[key]?.inProgress) {
                        clearTimeout(timers[key]);
                        delete timers[key];
                    }
                }
            },
            deep: true,
        },
    },
    methods: {
        loadSelfUpdate(key : string) {
            clearTimeout(timers[key]);
            // While updating, keep asking: a request sent during the restart is never answered
            const inProgress = this.selfUpdates[key]?.inProgress;
            timers[key] = setTimeout(() => this.loadSelfUpdate(key), inProgress ? POLL_MS : REFRESH_MS);

            if (!this.loggedIn || this.agentStatusList[key] !== "online") {
                return;
            }
            this.emitAgent(key, "getSelfUpdateInfo", (res) => {
                if (!res.ok) {
                    return;
                }
                const wasInProgress = this.selfUpdates[key]?.inProgress;
                this.selfUpdates[key] = res.selfUpdate;
                if (res.selfUpdate.inProgress && !wasInProgress) {
                    this.selfUpdateWatched[key] = true;
                    this.loadSelfUpdate(key);
                }
            });
        },

        startSelfUpdate(key : string, done? : () => void) {
            this.emitAgent(key, "startSelfUpdate", (res) => {
                done?.();
                if (res.ok) {
                    this.selfUpdateWatched[key] = true;
                    this.loadSelfUpdate(key);
                } else {
                    this.toastRes(res);
                }
            });
        },

        /**
         * Update the other servers together, then this one last: it serves the page that shows the progress
         */
        async updateAllServers() {
            this.updatingAll = true;
            const waiting = this.updatableServers.filter(key => !this.selfUpdates[key].inProgress);
            const remote = waiting.filter(key => key !== "");
            await Promise.all(remote.map(key => new Promise<void>(resolve => {
                const timer = setTimeout(resolve, 10 * 1000);
                this.startSelfUpdate(key, () => {
                    clearTimeout(timer);
                    resolve();
                });
            })));

            // Let the first progress arrive, then wait for the rest
            await new Promise(resolve => setTimeout(resolve, POLL_MS));
            while (remote.some(key => this.selfUpdates[key]?.inProgress)) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
            if (waiting.includes("")) {
                this.startSelfUpdate("");
            }
            this.updatingAll = false;
        },
    },
});
