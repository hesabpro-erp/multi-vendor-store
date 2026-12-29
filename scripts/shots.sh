#!/usr/bin/env bash
# Regenerate docs/screenshots: creates a demo product and team member through the
# real forms, runs a buyer checkout, captures every screen, then cleans up.
set -euo pipefail
BASE="${1:-http://localhost:3200}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/docs/screenshots"
CHROME="${CHROME:-google-chrome}"
JAR="$(mktemp)"
mkdir -p "$OUT"
shot() { local prof; prof="$(mktemp -d)"; "$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars --force-device-scale-factor=1 --virtual-time-budget=5000 --user-data-dir="$prof" --window-size="$2,$3" --screenshot="$OUT/$1.png" "$4" >/dev/null 2>&1; rm -rf "$prof"; echo "saved $1.png"; }
admin() { echo "$BASE/login/demo/admin?next=$1"; }
q() { python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$1"; }
db() { node -e "const{DatabaseSync}=require('node:sqlite');const d=new DatabaseSync('$ROOT/data/souq.db');console.log(d.prepare(process.argv[1]).get().id)" "$1"; }

curl -s -c "$JAR" -o /dev/null -d 'email=admin@souqna.app&password=admin1234' "$BASE/login"
curl -s -b "$JAR" -o /dev/null --data-urlencode 'name=هيدفون احترافي للألعاب' --data-urlencode 'name_en=Gaming headset' \
  --data-urlencode 'description=هيدفون للألعاب بوصلة ميكروفون' -d 'vendor_id=2&category_id=2&price=2400&stock=25&photo=/img/prod-headphones-b.jpg' "$BASE/app/catalog"
P_ID="$(db 'select max(id) as id from products')"
curl -s -b "$JAR" -o /dev/null --data-urlencode 'name=سلمى منير' --data-urlencode 'name_en=Salma Moneer' \
  -d 'email=salma@souqna.app&password=salma12345&role=staff&phone=0100 777 6655' "$BASE/app/team"
T_ID="$(db "select id from users where email='salma@souqna.app'")"

shot 01-landing-ar 1280 1300 "$BASE/"
shot 02-landing-en 1280 1300 "$BASE/?lang=en"
shot 03-login-ar 1280 900 "$BASE/login"
shot 04-login-en 1280 900 "$BASE/login?lang=en"
shot 05-dashboard-ar 1280 1100 "$(admin /app)"
shot 06-dashboard-en 1280 1100 "$(admin '/app?lang=en')"
shot 07-catalog-ar 1280 1000 "$(admin /app/catalog)"
shot 08-catalog-en 1280 1000 "$(admin '/app/catalog?lang=en')"
shot 09-product-form-ar 1280 1000 "$(admin /app/catalog/new)"
shot 10-product-created-ar 1280 1000 "$(admin "/app/catalog?q=$(q هيدفون احترافي)")"
shot 11-product-page-ar 1280 1000 "$(admin /app/product/$P_ID)"
shot 12-delete-confirm-ar 1280 760 "$(admin /app/catalog/$P_ID/delete)"
curl -s -b "$JAR" -X POST -o /dev/null "$BASE/app/catalog/$P_ID/delete"
shot 13-product-deleted-ar 1280 1000 "$(admin "/app/catalog?q=$(q هيدفون احترافي)")"
shot 14-team-added-ar 1280 900 "$(admin /app/team)"
curl -s -b "$JAR" -X POST -o /dev/null "$BASE/app/team/$T_ID/delete"
shot 15-team-ar 1280 900 "$(admin /app/team)"
shot 16-orders-ar 1280 1000 "$(admin /app/orders)"
shot 17-vendors-ar 1280 950 "$(admin /app/vendors)"
shot 18-couriers-ar 1280 800 "$(admin /app/couriers)"
shot 19-campaigns-ar 1280 800 "$(admin /app/campaigns)"
CJAR="$(mktemp)"
curl -s -c "$CJAR" -o /dev/null -d 'email=customer@souqna.app&password=customer1234' "$BASE/login"
curl -s -b "$CJAR" -o /dev/null -d 'product_id=1' "$BASE/m/shop/add"
curl -s -b "$CJAR" -o /dev/null -d 'product_id=3' "$BASE/m/shop/add"
rm -f "$CJAR"
shot 20-phone-shop 900 900 "$BASE/login/demo/customer?next=/m/shop"
shot 21-phone-cart 900 900 "$BASE/login/demo/customer?next=$(q '/m/shop?view=cart')"
shot 22-phone-vendor 900 900 "$BASE/login/demo/vendor?next=/m/vendor"
shot 23-w390-landing 390 900 "$BASE/"
shot 24-w390-dashboard 390 900 "$(admin /app)"
shot 25-w390-table 390 900 "$(admin /app/catalog)"
shot 26-w390-login 390 900 "$BASE/login"
shot 27-w768-dashboard 768 900 "$(admin /app)"
shot 28-w1920-dashboard 1920 1080 "$(admin /app)"
rm -f "$JAR"
