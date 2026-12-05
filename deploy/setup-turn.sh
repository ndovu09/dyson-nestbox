#!/bin/sh
# Sets up a TURN/STUN server (coturn) on this Debian server for Dyson Nestbox video meetings (1.14.0).
#
# Why: two browsers on different networks (school and home) need help to find each other. STUN tells each device
# its public address; when a network blocks direct connections, TURN relays the (encrypted) call. Your own server
# does this, so no outside company is involved. The call itself stays end-to-end encrypted (DTLS-SRTP); coturn
# cannot see or hear it, and nothing is recorded.
#
# Run as root:   sh deploy/setup-turn.sh turn.your-school.lu
# (the name must point to this server; the HTTPS name of Nestbox is fine, e.g. dyson-nestbox.fr)
# Then add the three printed lines to /etc/dyson-nestbox.env and restart:  systemctl restart nestbox
# SPDX-License-Identifier: EUPL-1.2
set -eu
NAME="${1:-}"
if [ -z "$NAME" ]; then echo "Usage: sh deploy/setup-turn.sh <host name of this server>"; exit 1; fi
if [ "$(id -u)" != "0" ]; then echo "Please run as root."; exit 1; fi

apt-get update -qq
apt-get install -y -qq coturn openssl >/dev/null

# 1.16.1: running it again keeps the secret, so nothing changes in /etc/dyson-nestbox.env.
OLD_SECRET=$(sed -n 's/^static-auth-secret=//p' /etc/turnserver.conf 2>/dev/null | head -n 1)
SECRET=${OLD_SECRET:-$(openssl rand -hex 32)}
cat > /etc/turnserver.conf <<EOF
# Dyson Nestbox video meetings – written by deploy/setup-turn.sh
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
chmod 640 /etc/turnserver.conf
chown root:turnserver /etc/turnserver.conf 2>/dev/null || true
[ -f /etc/default/coturn ] && sed -i 's/^#\?TURNSERVER_ENABLED=.*/TURNSERVER_ENABLED=1/' /etc/default/coturn
systemctl enable coturn >/dev/null 2>&1 || true
systemctl restart coturn

if command -v ufw >/dev/null 2>&1; then
  ufw allow 3478/udp >/dev/null
  ufw allow 3478/tcp >/dev/null
  ufw allow 49160:49200/udp >/dev/null
fi

echo
if [ -n "$OLD_SECRET" ]; then
  echo "coturn is running with the new settings. The secret has not changed: nothing to change in /etc/dyson-nestbox.env."
  exit 0
fi
echo "coturn is running. Add these lines to /etc/dyson-nestbox.env (keep the secret private – never paste it into a chat or a ticket):"
echo
echo "MEETING_STUN=stun:$NAME:3478"
echo "MEETING_TURN=turn:$NAME:3478?transport=udp,turn:$NAME:3478?transport=tcp"
echo "MEETING_TURN_SECRET=$SECRET"
echo
echo "Then: systemctl restart nestbox"
echo "If your hosting company has its own firewall (for example Scaleway security groups), open UDP+TCP 3478 and UDP 49160-49200 there too."
