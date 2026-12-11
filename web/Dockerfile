# Produkcijski image veb aplikacije: build u Node-u, statički fajlovi u Caddy-ju.
# Lokalni razvoj ne ide kroz Docker (vidi docs/odluke/0006-angular-lokalno.md).
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist/atar-web/browser /srv
