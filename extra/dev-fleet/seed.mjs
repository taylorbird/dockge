// Creates the admin user on every fake Pi and connects the others to the main one.
// They are only reachable inside the fleet's network, so this drives them from inside the main Dockge container.
import { execFileSync } from "node:child_process";
import path from "node:path";

const compose = path.join(import.meta.dirname, "compose.yaml");

const script = `
import { io } from "socket.io-client";
const username = "admin";
const password = "dockge-dev-1";
const agents = { "pi-media": "Media Pi", "pi-garage": "Garage Pi" };

async function login(url) {
    const socket = io(url);
    const ask = (event, ...args) => socket.timeout(20000).emitWithAck(event, ...args);
    await new Promise((resolve, reject) => {
        socket.on("connect", resolve);
        setTimeout(() => reject(new Error("Cannot connect to " + url)), 60000).unref();
    });
    await ask("setup", username, password);     // Fails harmlessly when already set up
    const res = await ask("login", { username, password, token: "" });
    if (!res.ok) throw new Error(url + ": " + res.msg);
    return { socket, ask };
}

for (const host of Object.keys(agents)) (await login("http://" + host + ":5001")).socket.close();
const main = await login("http://localhost:5001");
for (const [ host, name ] of Object.entries(agents)) {
    const res = await main.ask("addAgent", { url: "http://" + host + ":5001", username, password, name });
    console.log(name + ": " + (res.ok ? "connected" : res.msg));
}
process.exit(0);
`;

execFileSync("docker", [
    "compose", "-f", compose, "exec", "-T", "pi-main",
    "docker", "exec", "-i", "dockge-dockge-1", "node", "--input-type=module", "-",
], {
    input: script,
    stdio: [ "pipe", "inherit", "inherit" ],
});
