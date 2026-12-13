#!/bin/sh
# Sets up a TURN/STUN server (coturn) on this Debian server for Dyson-Nestbox video meetings (1.14.0).
#
# Why: two browsers on different networks (school and home) need help to find each other. STUN tells each device
# its public address; when a network blocks direct connections, TURN relays the (encrypted) call. Your own server
# does this, so no outside company is involved. The call itself stays end-to-end encrypted (DTLS-SRTP); coturn
# cannot see or hear it, and nothing is recorded.
#
# Run as root:   sh deploy/setup-turn.sh turn.your-school.lu [--tls] [--tls-port 5349]
# (the name must point to this server; the HTTPS name of Dyson-Nestbox is fine, e.g. dyson-nestbox.fr)
# Then add the three printed lines to /etc/dyson-nestbox.env and restart:  systemctl restart nestbox
#
# 1.20.0 --tls: TURN over TLS as well ("turns:"), for strict networks that only let encrypted TCP out. It uses the
# certificate Caddy already has for this name (copied again every week). Port 5349 is the standard one; port 443 is
# what the strictest networks allow, but Caddy uses 443 on a normal Dyson-Nestbox server – use --tls-port 443 only if this
# TURN server has its own address or Caddy runs elsewhere. Other certificate files: CERT=… KEY=… sh deploy/setup-turn.sh …
# SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
# SPDX-License-Identifier: EUPL-1.2
set -eu
NAME="${1:-}"
if [ -z "$NAME" ] || [ "${NAME#-}" != "$NAME" ]; then echo "Usage: sh deploy/setup-turn.sh <host name of this server> [--tls] [--tls-port 5349]"; exit 1; fi
shift
TLS=0; TLS_PORT=5349
while [ $# -gt 0 ]; do
  case "$1" in
    --tls) TLS=1 ;;
    --tls-port) TLS=1; TLS_PORT="${2:-5349}"; shift ;;
    *) echo "Unknown option: $1"; exit 1 ;;
  esac
  shift
done
case "$TLS_PORT" in *[!0-9]*|'') echo "--tls-port needs a number"; exit 1 ;; esac
if [ "$(id -u)" != "0" ]; then echo "Please run as root."; exit 1; fi

apt-get update -qq
apt-get install -y -qq coturn openssl >/dev/null

# 1.16.1: running it again keeps the secret, so nothing changes in /etc/dyson-nestbox.env.
OLD_SECRET=$(sed -n 's/^static-auth-secret=//p' /etc/turnserver.conf 2>/dev/null | head -n 1)
SECRET=${OLD_SECRET:-$(openssl rand -hex 32)}
cat > /etc/turnserver.conf <<EOF
# Dyson-Nestbox video meetings – written by deploy/setup-turn.sh
listening-port=3478
fingerprint
use-auth-secret
static-auth-secret=$SECRET
realm=$NAME
server-name=$NAME
# A small range of relay ports is enough for a school's parents' evening
min-port=49160
max-port=49200
total-quota=60
stale-nonce=600
no-multicast-peers
# Only UDP relays (what video calls use); a TCP relay could reach other services on this server
no-tcp-relay
no-cli
no-tlsv1
no-tlsv1_1
# Never relay to private networks (protects the school's own network)
denied-peer-ip=0.0.0.0-0.255.255.255
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=100.64.0.0-100.127.255.255
denied-peer-ip=127.0.0.0-127.255.255.255
denied-peer-ip=169.254.0.0-169.254.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.168.0.0-192.168.255.255
denied-peer-ip=::1
denied-peer-ip=fc00::-fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff
denied-peer-ip=fe80::-febf:ffff:ffff:ffff:ffff:ffff:ffff:ffff
denied-peer-ip=::ffff:0.0.0.0-::ffff:255.255.255.255
# The server's own public address is NOT denied: when both people use the relay (MEETING_RELAY_ONLY), the
# call goes from one relay address on this server to another. ufw keeps the server's other ports closed.
log-file=syslog
simple-log
EOF
if [ "$TLS" = 1 ]; then
  if [ "$TLS_PORT" = 443 ] && command -v ss >/dev/null 2>&1 && ss -ltn 'sport = :443' | grep -q LISTEN; then
    echo "Port 443 is already used on this server (probably Caddy, for Dyson-Nestbox itself). Use the default --tls-port 5349,"
    echo "or run TURN on a server or address of its own."; exit 1
  fi
  CERT=${CERT:-$(ls /var/lib/caddy/.local/share/caddy/certificates/*/"$NAME"/"$NAME".crt 2>/dev/null | head -n 1)}
  KEY=${KEY:-${CERT%.crt}.key}
  if [ -z "$CERT" ] || [ ! -f "$CERT" ] || [ ! -f "$KEY" ]; then
    echo "No certificate found for $NAME. Caddy makes one when https://$NAME has been opened once;"
    echo "or give other files: CERT=/path/fullchain.pem KEY=/path/privkey.pem sh deploy/setup-turn.sh $NAME --tls"; exit 1
  fi
  mkdir -p /etc/coturn/tls
  # Copied now and every week (certificates are renewed every few weeks); coturn restarts only when they changed.
  cat > /etc/cron.weekly/nestbox-turn-cert <<CRON
#!/bin/sh
# Dyson-Nestbox: the certificate for TURN over TLS (written by deploy/setup-turn.sh)
if ! cmp -s "$CERT" /etc/coturn/tls/turn.crt || ! cmp -s "$KEY" /etc/coturn/tls/turn.key; then
  install -m 644 -o root -g turnserver "$CERT" /etc/coturn/tls/turn.crt
  install -m 640 -o root -g turnserver "$KEY" /etc/coturn/tls/turn.key
  systemctl restart coturn
fi
CRON
  chmod 755 /etc/cron.weekly/nestbox-turn-cert
  install -m 644 -o root -g turnserver "$CERT" /etc/coturn/tls/turn.crt
  install -m 640 -o root -g turnserver "$KEY" /etc/coturn/tls/turn.key
  printf '%s\n' '# 1.20.0: TURN over TLS' "tls-listening-port=$TLS_PORT" 'cert=/etc/coturn/tls/turn.crt' 'pkey=/etc/coturn/tls/turn.key' >> /etc/turnserver.conf
fi
chmod 640 /etc/turnserver.conf
chown root:turnserver /etc/turnserver.conf 2>/dev/null || true
[ -f /etc/default/coturn ] && sed -i 's/^#\?TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn
systemctl enable coturn >/dev/null 2>&1 || true
systemctl restart coturn

if command -v ufw >/dev/null 2>&1; then
  ufw allow 3478/udp >/dev/null
  ufw allow 3478/tcp >/dev/null
  ufw allow 49160:49200/udp >/dev/null
  if [ "$TLS" = 1 ]; then ufw allow "$TLS_PORT"/tcp >/dev/null; fi
fi
TURN_LINE="MEETING_TURN=turn:$NAME:3478?transport=udp,turn:$NAME:3478?transport=tcp"
if [ "$TLS" = 1 ]; then TURN_LINE="$TURN_LINE,turns:$NAME:$TLS_PORT?transport=tcp"; fi

echo
if [ -n "$OLD_SECRET" ]; then
  echo "coturn is running with the new settings. The secret has not changed."
  if [ "$TLS" = 1 ]; then
    echo "For TURN over TLS, change this line in /etc/dyson-nestbox.env, then: systemctl restart nestbox"
    echo; echo "$TURN_LINE"; echo
    echo "Open TCP $TLS_PORT in your hosting company's firewall too."
  else
    echo "Nothing to change in /etc/dyson-nestbox.env."
  fi
  exit 0
fi
echo "coturn is running. Add these lines to /etc/dyson-nestbox.env (keep the secret private – never paste it into a chat or a ticket):"
echo
echo "MEETING_STUN=stun:$NAME:3478"
echo "$TURN_LINE"
echo "MEETING_TURN_SECRET=$SECRET"
echo
echo "Then: systemctl restart nestbox"
echo "If your hosting company has its own firewall (for example Scaleway security groups), open UDP+TCP 3478 and UDP 49160-49200 there too."
if [ "$TLS" = 1 ]; then echo "For TURN over TLS, open TCP $TLS_PORT there as well."; fi
