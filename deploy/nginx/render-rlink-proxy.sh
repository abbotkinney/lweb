#!/bin/sh
set -eu

: "${RLINK_COLLECTOR_UPSTREAM:?Set RLINK_COLLECTOR_UPSTREAM to the private collector host:port}"
: "${RLINK_ROOM_TOKEN:?Set RLINK_ROOM_TOKEN in the server secret environment}"

case "$RLINK_COLLECTOR_UPSTREAM" in
  *[!A-Za-z0-9.:-]*|'') echo "Invalid RLINK_COLLECTOR_UPSTREAM" >&2; exit 2 ;;
esac
case "$RLINK_ROOM_TOKEN" in
  *'
'*) echo "RLINK_ROOM_TOKEN must not contain a newline" >&2; exit 2 ;;
esac

out=${RLINK_PROXY_OUTPUT:-/etc/nginx/conf.d/rlink-proxy.conf}
tmp="${out}.tmp"
umask 077
envsubst '${RLINK_COLLECTOR_UPSTREAM} ${RLINK_ROOM_TOKEN}' \
  < "$(dirname "$0")/rlink-locations.conf.template" > "$tmp"
chmod 0600 "$tmp"
mv "$tmp" "$out"
nginx -t
