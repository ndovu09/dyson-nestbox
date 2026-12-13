# Dyson-Nestbox – container image
# SPDX-License-Identifier: EUPL-1.2
# 1.20.0: Node.js 24 (Node.js 22 reaches end of life on 30 April 2027)
FROM node:24-alpine@sha256:0b019592717d952c939500c73f855a8441f7b6d0b9ad4b4cdcaf086c7de477c4

# ffmpeg: re-encodes uploaded videos and removes their metadata (location, device).
# tzdata: jobs such as email digests and year end run on local school time.
# The server needs only node: npm, npx, corepack and yarn are removed, so their bundled packages (and any known
# flaws in them) are not in the image. apk upgrade brings Alpine's security fixes in.
RUN apk upgrade --no-cache && apk add --no-cache ffmpeg font-dejavu tzdata \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx \
           /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn-* \
 && addgroup -S nestbox && adduser -S nestbox -G nestbox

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
