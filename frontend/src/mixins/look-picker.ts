import { defineComponent } from "vue";
import { Look } from "../../../common/stack-look";
import { stackImages } from "../logos";

const ANSWER_TIMEOUT_MS = 10 * 1000;

interface PickerRequest {
    name : string;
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
                look: look ?? {},
                images: service === null ? stackImages(stack) : [ info?.image ],
                colors: service === null,
                save: (choice, done) => {
                    // A server with an older Dockge never answers
                    const timer = setTimeout(() => {
                        this.toastError("lookNotSupported");
                        done(false);
                    }, ANSWER_TIMEOUT_MS);
                    this.emitAgent(stack.endpoint || "", "setStackLook", stack.name, service, choice, (res) => {
                        clearTimeout(timer);
                        if (res.ok) {
                            saved?.();
                        } else {
                            this.toastRes(res);
                        }
                        done(res.ok);
                    });
                },
            };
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
