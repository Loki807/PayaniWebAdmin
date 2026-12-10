# Admin panel (static Angular build served by Caddy on port 80). Build context: the repository root.
#   docker build -f docker/admin.Dockerfile --build-arg PUBLIC_API_URL=https://api.payani.lk \
#     --build-arg SITE_URL=https://payani.lk --secret id=primeui,env=PRIMEUI_LICENSE_KEY -t payani/admin .
# The PrimeUI licence key is passed as a build secret, so it is not kept in the image history.
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG PUBLIC_API_URL
ARG SITE_URL
RUN --mount=type=secret,id=primeui,required=false \
    PUBLIC_API_URL="$PUBLIC_API_URL" SITE_URL="$SITE_URL" node scripts/set-environment.mjs \
 && PRIMEUI_LICENSE_KEY="$(cat /run/secrets/primeui 2>/dev/null || true)" npm run build -- --configuration production

FROM caddy:2-alpine AS runtime
COPY docker/admin.Caddyfile /etc/caddy/Caddyfile
COPY --from=build /src/dist/payani-admin/browser /srv
EXPOSE 80
