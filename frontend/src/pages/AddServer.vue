<template>
    <div class="add-server">
        <h1 class="mb-3">{{ $t("addServer") }}</h1>
        <p class="soft">{{ $t("addServerHelp") }}</p>

        <form class="shadow-box big-padding" @submit.prevent="add">
            <div class="mb-3">
                <label for="name" class="form-label">{{ $t("Friendly Name") }}</label>
                <input id="name" v-model="agent.name" type="text" class="form-control" maxlength="60">
            </div>

            <div class="mb-3">
                <label for="url" class="form-label">{{ $t("dockgeURL") }}</label>
                <input id="url" v-model="agent.url" type="url" class="form-control mono" required placeholder="http://192.168.1.20:5001">
            </div>

            <div class="mb-3">
                <label for="username" class="form-label">{{ $t("Username") }}</label>
                <input id="username" v-model="agent.username" type="text" class="form-control" autocomplete="off">
            </div>

            <div class="mb-3">
                <label for="password" class="form-label">{{ $t("Password") }}</label>
                <input id="password" v-model="agent.password" type="password" class="form-control" autocomplete="new-password">
                <div class="form-text">{{ $t("addServerAuthHelp") }}</div>
            </div>

            <button type="submit" class="act go" :disabled="connecting">{{ connecting ? $t("connecting") : $t("connect") }}</button>
        </form>
    </div>
</template>

<script>
export default {
    data() {
        return {
            connecting: false,
            agent: {
                url: "",
                username: "",
                password: "",
                name: "",
            },
        };
    },
    methods: {
        add() {
            this.connecting = true;
            this.$root.getSocket().emit("addAgent", this.agent, (res) => {
                this.connecting = false;
                this.$root.toastRes(res);
                if (res.ok) {
                    this.$router.push("/server/" + encodeURIComponent(new URL(this.agent.url).host));
                }
            });
        },
    },
};
</script>

<style lang="scss" scoped>
.add-server {
    max-width: 640px;
}
</style>
