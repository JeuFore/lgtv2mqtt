
# lgtv2mqtt

Bridge between LG webOS TVs and MQTT brokers.

Features
- Publishes TV state, volume, source and running app to MQTT.
- Listens to MQTT commands to control the TV (power, volume, input, apps, toast).
- Wake-on-LAN support for powering TV on.

Requirements
- Node.js 18+ and npm
- MQTT broker (connection URL required)
- LG webOS TV reachable on network

Quick start

1. Install dependencies

```bash
npm install
```

2. Create a `.env` file at the project root with at least the following variables:

```env
MQTT_URL=mqtt://broker:1883
MQTT_USER=your_user
MQTT_PASSWORD=your_password
LGTV_URL=ws://192.168.1.100:3000
# Optional
LGTV_KEY=existing_client_key
LGTV_MAC=aa:bb:cc:dd:ee:ff
MQTT_PREFIX=lgtv/
LOG_LEVEL=info
```

3. Build and run

```bash
npm run build
npm start
```

For development iterate with:

```bash
npm run dev
```

Docker

This repository includes a `docker-compose.yml`. Provide the same environment variables to the container (via an env file or compose environment) and run:

```bash
docker-compose up -d
```

MQTT topics
- Default publish prefix: `lgtv/` (change with `MQTT_PUBLISH_PREFIX`)
- Default listen prefix: `lgtv/` (change with `MQTT_LISTEN_PREFIX`)

Published topics (payloads):
- `lgtv/state` -> `1` = on, `0` = off
- `lgtv/volume/state` -> numeric volume
- `lgtv/mute/state` -> `1`/`0`
- `lgtv/source/state` -> numeric HDMI source (0 = app/other)
- `lgtv/app/text` -> JSON with `appTitle` and current app info
- `lgtv/app/installed/text` -> JSON list of installed apps

Commands (publish to listen topics, append `/state`):
- `lgtv/pause/state` -> payload ignored (triggers pause)
- `lgtv/play/state` -> payload ignored (triggers play)
- `lgtv/stop/state` -> payload ignored (triggers stop)
- `lgtv/mute/state` -> `1` to mute, `0` to unmute
- `lgtv/volume:up/state` -> payload ignored
- `lgtv/volume:down/state` -> payload ignored
- `lgtv/source/state` -> publish HDMI index (e.g. `1` -> `HDMI_1`)
- `lgtv/app/state` -> publish app id to launch
- `lgtv/toast:create/state` -> publish text to show as toast
- `lgtv/state/state` -> `1` to turn on (WOL), `0` to turn off

Environment variables
- `MQTT_URL` (required) — MQTT broker URI
- `MQTT_USER`, `MQTT_PASSWORD` — optional broker credentials
- `MQTT_PREFIX`, `MQTT_PUBLISH_PREFIX`, `MQTT_LISTEN_PREFIX` — customize topic prefixes
- `LGTV_URL` (required) — webOS websocket URL, e.g. `ws://TV_IP:3000`
- `LGTV_KEY` — client key (saved on first connection if not provided)
- `LGTV_MAC` — MAC address for Wake-on-LAN when powering on the TV
- `LOG_LEVEL` — `info` (default) or `debug`

Notes
- The service expects the TV to support the `lgtv2` websocket API.
- When publishing objects, the service appends `/text` to the topic and sends JSON.
- When sending numeric/state commands the service uses `/state` topics and plain payloads.

Troubleshooting
- If the service exits with missing env errors, ensure `MQTT_URL` and `LGTV_URL` are set.
- For power-on over WOL set `LGTV_MAC` and ensure your network permits WOL packets.

License
- MIT
