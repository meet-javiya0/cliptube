# Stage 1: Dependencies
FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Stage 2: Build
FROM node:26-alpine AS builder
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
RUN apk add --no-cache ffmpeg python3 \
    && if [ "$YT_DLP_VERSION" = latest ]; then path=latest/download; else path="download/$YT_DLP_VERSION"; fi \
    && wget -q -O /usr/local/bin/yt-dlp "https://github.com/yt-dlp/yt-dlp/releases/$path/yt-dlp" \
    && chmod a+rx /usr/local/bin/yt-dlp \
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
    CMD wget -q -O /dev/null http://127.0.0.1:4028/video-clipper || exit 1

CMD ["node", "server.js"]
