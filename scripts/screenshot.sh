#!/usr/bin/env bash
# Captures docs/screenshots/*.png from a running server (default http://localhost:3100).
# Usage: PORT=3100 ./scripts/screenshot.sh
set -euo pipefail
BASE="http://localhost:${PORT:-3100}"
OUT="$(cd "$(dirname "$0")/.." && pwd)/docs/screenshots"
mkdir -p "$OUT"
shoot() { # name width,height url [profile] [scale]
  local name=$1 size=$2 url=$3 profile=${4:-} scale=${5:-1}
  google-chrome --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --force-device-scale-factor=$scale ${profile:+--user-data-dir=$profile} \
    --window-size="$size" --virtual-time-budget=9000 \
    --screenshot="$OUT/$name.png" "$url" >/dev/null 2>&1
}
warm() { # role -> profile dir
  local role=$1 dir=$2
  google-chrome --headless=new --disable-gpu --no-sandbox --user-data-dir="$dir" \
    --window-size=1200,800 --virtual-time-budget=4000 \
    --screenshot=/tmp/warm-$role.png "$BASE/login/demo/$role" >/dev/null 2>&1
}
ADMIN=$(mktemp -d); MERCH=$(mktemp -d); BUYER=$(mktemp -d)
warm admin "$ADMIN"; warm merchant "$MERCH"; warm customer "$BUYER"

shoot 01-landing 1440,1180 "$BASE/"
shoot 02-login 1440,900 "$BASE/login"
shoot 03-dashboard 1440,1000 "$BASE/app" "$ADMIN"
shoot 04-catalog 1440,1200 "$BASE/app/catalog" "$ADMIN"
shoot 05-sellers 1440,1000 "$BASE/app/sellers" "$ADMIN"
shoot 06-cart 1440,1000 "$BASE/app/cart" "$ADMIN"
shoot 07-checkout 1440,1000 "$BASE/app/checkout" "$ADMIN"
shoot 08-orders 1440,1000 "$BASE/app/orders" "$ADMIN"
shoot 09-shipping 1440,1000 "$BASE/app/shipping" "$ADMIN"
shoot 10-commission 1440,1000 "$BASE/app/commission" "$ADMIN"
shoot 11-reviews 1440,1000 "$BASE/app/reviews" "$ADMIN"
shoot 12-marketing 1440,1000 "$BASE/app/marketing" "$ADMIN"
shoot 13-admin 1440,1000 "$BASE/app/admin" "$ADMIN"
shoot 14-mobile-merchant 390,844 "$BASE/m/merchant" "$MERCH" 2
shoot 15-mobile-buyer 390,844 "$BASE/m/buyer" "$BUYER" 2
for w in 360 390 768 1024 1440 1920; do
  h=$((w < 500 ? 1400 : 1300))
  shoot "r-$w" "$w,$h" "$BASE/"
done
echo "screenshots written to $OUT"
