# Dyson Nestbox – container image
# SPDX-License-Identifier: EUPL-1.2
# 1.20.0: Node.js 24 (Node.js 22 reaches end of life on 30 April 2027)
FROM node:24-alpine

# ffmpeg: re-encodes uploaded videos and removes their metadata (location, device).
# tzdata: jobs such as email digests and year end run on local school time.
RUN apk add --no-cache ffmpeg font-dejavu tzdata && addgroup -S nestbox && adduser -S nestbox -G nestbox

ENV NODE_ENV=production \
    TZ=Europe/Luxembourg \
    PORT=8080 \
    DATA_DIR=/data

WORKDIR /app
COPY --chown=root:root package.json ./
COPY --chown=root:root server ./server
COPY --chown=root:root web ./web
COPY --chown=root:root LICENSE NOTICE *.md ./
COPY --chown=root:root docs ./docs

RUN mkdir -p /data && chown nestbox:nestbox /data
USER nestbox
VOLUME ["/data"]
EXPOSE 8080

HEALTHCHECK --interval=60s --timeout=5s --start-period=20s \
  CMD wget -qO- http://127.0.0.1:8080/api/health || exit 1

CMD ["node", "--no-warnings=ExperimentalWarning", "server/index.js"]
