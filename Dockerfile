# The first two stages run on the build computer, because their output works on every platform.

# Stage 1: Dependencies
FROM --platform=$BUILDPLATFORM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Stage 2: Build
FROM --platform=$BUILDPLATFORM node:26-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 BUILD_STANDALONE=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Stage 3: Production runner
FROM node:26-alpine AS runner
WORKDIR /app

LABEL org.opencontainers.image.title="ClipTube" \
      org.opencontainers.image.description="Self-hosted web app to clip YouTube videos" \
      org.opencontainers.image.source="https://github.com/meet-javiya0/cliptube" \
      org.opencontainers.image.licenses="MIT"

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=4028 \
    HOSTNAME=0.0.0.0

# yt-dlp needs Python, FFmpeg and a JavaScript runtime (Node.js, enabled in its config).
# YouTube changes often, so set YT_DLP_VERSION or rebuild without cache to update yt-dlp.
ARG YT_DLP_VERSION=latest
# The download is checked against yt-dlp's signing key, which is kept in this repository.
COPY docker/yt-dlp-public.key /tmp/yt-dlp/public.key
RUN apk add --no-cache ffmpeg python3 \
    && apk add --no-cache --virtual .verify gnupg \
    && cd /tmp/yt-dlp && export GNUPGHOME=/tmp/yt-dlp/gnupg && mkdir -m 700 "$GNUPGHOME" \
    && if [ "$YT_DLP_VERSION" = latest ]; then path=latest/download; else path="download/$YT_DLP_VERSION"; fi \
    && for file in yt-dlp SHA2-256SUMS SHA2-256SUMS.sig; do \
         wget -q "https://github.com/yt-dlp/yt-dlp/releases/$path/$file" || exit 1; \
       done \
    && gpg --batch --quiet --import public.key \
    && gpg --batch --verify SHA2-256SUMS.sig SHA2-256SUMS \
    && grep ' yt-dlp$' SHA2-256SUMS | sha256sum -c - \
    && install -m 755 yt-dlp /usr/local/bin/yt-dlp \
    && cd / && rm -rf /tmp/yt-dlp && apk del .verify \
    && echo "--js-runtimes node" > /etc/yt-dlp.conf \
    && yt-dlp --version

RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 4028

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
    CMD wget -q -O /dev/null http://127.0.0.1:4028/api/health || exit 1

CMD ["node", "server.js"]
