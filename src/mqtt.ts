import mqtt, { MqttClient } from "mqtt";
import { Tracer } from "tracer";

export default class MqttService {
    readonly #url: string;
    readonly #logger: Tracer.Logger<string>;
    readonly #publishPrefix: string = "lgtv/";
    readonly #listenPrefix: string = "lgtv/";

    client: MqttClient;

    constructor(logger: Tracer.Logger<string>) {
        this.#url = process.env.MQTT_URL || "";
        this.#logger = logger;

        if (!this.#url) {
            this.#logger.error("MQTT_URL is not defined");
            process.exit(1);
        }

        this.client = mqtt.connect(this.#url, {
            username: process.env.MQTT_USER,
            password: process.env.MQTT_PASSWORD,
        });

        if (process.env.MQTT_PREFIX) {
            this.#publishPrefix = process.env.MQTT_PREFIX;
            this.#listenPrefix = process.env.MQTT_PREFIX;
        }

        if (process.env.MQTT_PUBLISH_PREFIX) {
            this.#publishPrefix = process.env.MQTT_PUBLISH_PREFIX;
        }

        if (process.env.MQTT_LISTEN_PREFIX) {
            this.#listenPrefix = process.env.MQTT_LISTEN_PREFIX;
        }

        this.#logger.info(`MQTT publish prefix: ${this.#publishPrefix}`);
        this.#logger.info(`MQTT listen prefix: ${this.#listenPrefix}`);

        this.client.on("connect", () => {
            this.#logger.info("Connected to MQTT broker");
        });

        this.client.on("error", (err) => {
            this.#logger.error("MQTT connection error:", err.message);
        });
    }

    #checkClient(): boolean {
        if (!this.client) {
            this.#logger.error("MQTT client is not initialized");
            return false;
        }
        return true;
    }

    async publish(topic: string, message: any): Promise<void> {
        if (!this.#checkClient()) return;

        const isObject = message instanceof Object;
        const payload = message instanceof Object ? JSON.stringify(message) : message.toString();

        this.client.publish(this.#publishPrefix + topic + (isObject ? "/text" : "/state"), payload, (err) => {
            if (err) {
                this.#logger.error(`Failed to publish message to topic ${this.#publishPrefix + topic}:`, err.message);
            } else {
                this.#logger.debug(`Published message to topic ${this.#publishPrefix + topic}: ${payload}`);
            }
        });
    }

    async on(topic: string, callback: (message: Buffer) => void): Promise<void> {
        if (!this.#checkClient()) return;

        this.client.subscribe(this.#listenPrefix + topic + "/state", (err) => {
            if (err) {
                this.#logger.error(`MQTT subscription error for topic ${this.#listenPrefix + topic}/state:`, err.message);
            } else {
                this.#logger.info(`Subscribed to MQTT topic: ${this.#listenPrefix + topic}/state`);
            }
        });

        this.client.on("message", (msgTopic, data) => {
            if (msgTopic !== this.#listenPrefix + topic + "/state") return;
            this.#logger.debug(`Received message from topic ${msgTopic}: ${data.toString()}`);
            callback(data);
        });
    }
}