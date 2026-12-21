FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM caddy:2-builder-alpine AS caddybuild
ENV GOTOOLCHAIN=go1.27.5
RUN xcaddy build v2.11.9 --replace golang.org/x/net=golang.org/x/net@v0.64.0 --replace github.com/klauspost/compress=github.com/klauspost/compress@v1.20.2

FROM caddy:2-alpine
COPY --from=caddybuild /usr/bin/caddy /usr/bin/caddy
RUN apk upgrade --no-cache
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
