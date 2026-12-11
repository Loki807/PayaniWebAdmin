# Customer website (Angular SSR on Node). Build context: the repository root.
#   docker build -f docker/web.Dockerfile --build-arg PUBLIC_API_URL=https://api.payani.lk \
#     --build-arg SITE_URL=https://payani.lk -t payani/web .
# At run time set NG_ALLOWED_HOSTS (the site's host names) and API_INTERNAL_URL (the gateway inside the network).
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG PUBLIC_API_URL
ARG SITE_URL
ARG SUPPORT_EMAIL=
RUN PUBLIC_API_URL="$PUBLIC_API_URL" SITE_URL="$SITE_URL" SUPPORT_EMAIL="$SUPPORT_EMAIL" node scripts/set-environment.mjs \
 && npx ng build payani-web --configuration production

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=4000 \
    TZ=Asia/Colombo
RUN apk add --no-cache tzdata
COPY --from=build /src/dist/payani-web ./dist/payani-web
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:4000/health || exit 1
CMD ["node", "dist/payani-web/server/server.mjs"]
