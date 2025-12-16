import LGTV from "lgtv2";
import { Tracer } from "tracer";
import wol from "wol";

import MqttService from "./mqtt";
import { COMMANDS } from "./constants";

export default class LGTVService {
    readonly #logger: Tracer.Logger<string>;
    readonly #key: string;
    readonly #url: string;
    readonly #mqttClient: MqttService;

    readonly tv: LGTV;
    #powerstate: boolean = false;

    constructor(logger: Tracer.Logger<string>, mqttClient: MqttService) {
        this.#logger = logger;
        this.#mqttClient = mqttClient;

        this.#key = process.env.LGTV_KEY || "";
        this.#url = process.env.LGTV_URL || "";

        if (!this.#url) {
            this.#logger.error("LGTV_URL is not defined");
            process.exit(1);
        }

        const tlsOptions = { wsconfig: { tlsOptions: { rejectUnauthorized: false } }, keepalive: true, keepaliveInterval: 10000, dropConnectionOnKeepaliveTimeout: true, keepaliveGracePeriod: 5000 };

        this.tv = LGTV({
            url: this.#url,
            clientKey: this.#key,
            saveKey: (key, callback) => {
                if (!this.#key)
                    this.#logger.info("Saving new LGTV key:", key);
                callback();
            },
            ...tlsOptions,
        });

        this.tv.on("error", (err) => {
            this.#logger.error("LGTV Error:", err.message);
        });

        this.tv.on("connect", () => {
            this.#logger.info("Connected to LGTV");

            this.#subscribeCommands();
        });

        this.#mqttSubscribeCommands();
    }

    #subscribeCommand<T>(command: string, callback: (data: LGTVResponse<T>) => void) {
        this.tv.subscribe(command, (err, data) => {
            if (err) {
                this.#logger.error(`Subscription error for ${command}:`, err.message);
                return;
            }
            this.#logger.debug(`${command} changed:`, data);

            delete data.returnValue, data.subscribed;

            callback(data);
        });
    }

    #sendCommand<T>(command: string, params = {}, callback?: (data: LGTVResponse<T>) => void) {
        this.tv.request(command, params, (err, data) => {
            if (err) {
                this.#logger.error(`Command error for ${command}:`, err.message);
                return;
            }
            this.#logger.debug(`${command} response:`, data);

            delete data.returnValue, data.subscribed;

            callback?.(data);
        });
    }

    #subscribeCommands() {
        let apps: LGTVApp[] = []

        this.#subscribeCommand<{ apps: LGTVApp[] }>(COMMANDS.GetInstalledApps, data => {
            apps = data.apps.map(app => ({
                id: app.id,
                title: app.title,
                type: app.type,
                version: app.version,
            }));
            this.#mqttClient.publish("app/installed", { apps });
        });

        this.#subscribeCommand<{ state: "Active" | "Inactive" }>(COMMANDS.GetPowerState, data => {
            this.#powerstate = data.state === "Active";
            this.#mqttClient.publish("state", this.#powerstate ? 1 : 0);
        });

        this.#subscribeCommand<LGTVForegroundAppInfo>(COMMANDS.GetForegroundAppInfo, data => {
            if (data.appId.includes("com.webos.app.hdmi")) {
                this.#mqttClient.publish("source", parseInt(data.appId.replace("com.webos.app.hdmi", "")));
            }
            else {
                this.#mqttClient.publish("source", 0);
            }

            this.#mqttClient.publish("app", {
                appTitle: apps.find(app => app.id === data.appId)?.title || data.appId,
                ...data,
            });
        });

        this.#subscribeCommand<LGTVVolumeStatus>(COMMANDS.GetAudioStatus, data => {
            this.#mqttClient.publish("volume", data.volume);
            this.#mqttClient.publish("mute", data.mute ? 1 : 0);
        });
    }

    #mqttSubscribeCommands() {
        this.#mqttClient.on("pause", () => {
            this.#sendCommand(COMMANDS.SetMediaPause);
        });

        this.#mqttClient.on("play", () => {
            this.#sendCommand(COMMANDS.SetMediaPlay);
        });

        this.#mqttClient.on("stop", () => {
            this.#sendCommand(COMMANDS.SetMediaStop);
        });

        this.#mqttClient.on("mute", (data) => {
            this.#sendCommand(COMMANDS.SetMute, {
                mute: data.toString() === "1",
            });
        });

        this.#mqttClient.on("volume:up", () => {
            this.#sendCommand(COMMANDS.SetVolumeUp);
        });

        this.#mqttClient.on("volume:down", () => {
            this.#sendCommand(COMMANDS.SetVolumeDown);
        });

        this.#mqttClient.on("source", (data) => {
            this.#sendCommand(COMMANDS.SwitchInput, { inputId: `HDMI_${data}` });
        });

        this.#mqttClient.on("app", (data) => {
            this.#sendCommand(COMMANDS.LaunchApp, { id: data.toString() });
        });

        this.#mqttClient.on("toast:create", (data) => {
            this.#sendCommand(COMMANDS.CreateToast, {
                message: data.toString()
            });
        });

        this.#mqttClient.on("state", (data) => {
            const state = data.toString() === "1";

            if (state === this.#powerstate) {
                this.#logger.debug("TV is already in the requested power state");
                return;
            }

            if (state) {
                if (!process.env.LGTV_MAC) {
                    this.#logger.error("LGTV_MAC is not defined");
                    return;
                }
                wol.wake(process.env.LGTV_MAC, (error) => {
                    if (error) {
                        this.#logger.error("WOL Error:", error.message);
                        return;
                    }
                    this.#logger.info("WOL Packet sent");
                });
            } else {
                this.#sendCommand(COMMANDS.TurnOff);
            }
        });
    }
}