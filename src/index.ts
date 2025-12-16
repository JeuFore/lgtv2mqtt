import "dotenv/config";
import tracer from "tracer";

import MqttService from "./mqtt";
import LGTVService from "./lgtv";

const logger = tracer.console({
    format:
        process.env.LOG_LEVEL === "debug"
            ? "{{timestamp}} <{{title}}> {{message}} (in {{file}}:{{line}})"
            : "{{timestamp}} <{{title}}> {{message}}",
    preprocess: function (data) {
        data.title = data.title.toUpperCase();
    },
    level: process.env.LOG_LEVEL || "info",
});

const mqttClient = new MqttService(logger);
const lgtvService = new LGTVService(logger, mqttClient);