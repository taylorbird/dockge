import { defineComponent } from "vue";
import { Look } from "../../../common/stack-look";
import { stackImages } from "../logos";
import { stackTitle } from "../util-stack";

const ANSWER_TIMEOUT_MS = 10 * 1000;

interface PickerRequest {
    /** Gives the letters */
    name : string;
    /** Shown instead of the name */
    title? : string;
    look : Look;
    /** Docker images for the automatic logo */
    images : string[];
    /** Offer colors too (stacks only) */
    colors? : boolean;
    /** What to do with the choice. Calls back with whether it was saved. */
    save : (look : Look, done : (ok : boolean) => void) => void;
}

/**
 * Opens the icon picker (LookPicker.vue, shown once in the layout) for a stack, container, server or the user
 */
export default defineComponent({
    data() {
        return {
            lookPicker: null as PickerRequest | null,
        };
    },
    methods: {
        /**
         * @param stack Stack from the stack list
         * @param service Service name, or null for the stack itself
         * @param saved Called after a successful change
         */
        pickStackLook(stack, service : string | null, saved? : () => void) {
            const info = stack.info?.services.find(s => s.name === service);
            const look = service === null ? stack.info?.look : info?.look;
            this.lookPicker = {
                name: service ?? stack.name,
                title: service ?? stackTitle(stack),
                look: look ?? {},
                images: service === null ? stackImages(stack) : [ info?.image ],
                colors: service === null,
                save: (choice, done) => {
                    this.changeStack(stack, "setStackLook", [ service, choice ], "lookNotSupported", (ok) => {
                        if (ok) {
                            saved?.();
                        }
                        done(ok);
                    });
                },
            };
        },

        /**
         * @param stack Anything with the name and endpoint of a stack
         * @param title New display name, empty to remove it
         * @param done Called back with whether it was saved
         */
        saveStackTitle(stack, title : string, done : (ok : boolean) => void) {
            this.changeStack(stack, "setStackTitle", [ title ], "titleNotSupported", done);
        },

        /**
         * Ask the server of a stack to change it, and show what went wrong
         * @param stack Anything with the name and endpoint of a stack
         * @param event Event of the agent socket
         * @param args What the event needs after the stack name
         * @param notSupported Message for a server that does not answer
         * @param done Called back with whether it was saved
         */
        changeStack(stack, event : string, args : unknown[], notSupported : string, done : (ok : boolean) => void) {
            // A server with an older Dockge never answers
            const timer = setTimeout(() => {
                this.toastError(notSupported);
                done(false);
            }, ANSWER_TIMEOUT_MS);
            this.emitAgent(stack.endpoint || "", event, stack.name, ...args, (res) => {
                clearTimeout(timer);
                if (!res.ok) {
                    this.toastRes(res);
                }
                done(res.ok);
            });
        },

        /**
         * @param key "user" or "server:<endpoint>"
         * @param name Name to show in the picker
         */
        pickLook(key : string, name : string) {
            this.lookPicker = {
                name,
                look: this.looks[key] ?? {},
                images: [],
                save: (choice, done) => this.saveLook(key, choice, done),
            };
        },

        saveLook(key : string, look : Look & { name? : string }, done? : (ok : boolean) => void) {
            this.getSocket().emit("setLook", key, look, (res) => {
                if (!res.ok) {
                    this.toastRes(res);
                }
                done?.(res.ok);
            });
        },
    },
});
