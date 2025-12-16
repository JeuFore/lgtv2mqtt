FROM node:24-alpine AS builder

WORKDIR /usr/src/app

RUN apk add --no-cache python3 make g++

COPY . .

COPY package*.json ./

RUN yarn install

RUN yarn build


FROM node:24-alpine

WORKDIR /app

COPY --from=builder /usr/src/app/dist /app/dist

CMD [ "node", "dist/index.js" ]