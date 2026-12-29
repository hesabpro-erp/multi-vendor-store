# Souqna / سوقنا

A multi-vendor marketplace: many sellers, one catalogue, one checkout that splits an order per seller. Built as a single Node process with SQLite, no build step, no framework, Arabic-first with a real English mode.

## Run

```bash
node server.js            # http://localhost:3200
PORT=4000 node server.js  # another port
SOUQ_DB=/tmp/souq.db node server.js  # another database file
```

Node 22+ (uses `node:sqlite`). The database is created and seeded on first start at `data/souq.db`.

## Demo accounts

| Role | Email | Password | Lands on |
| --- | --- | --- | --- |
| Admin | admin@souqna.app | admin1234 | /app (console) |
| Staff | staff@souqna.app | staff1234 | /app (console, no team/settings) |
| Seller | vendor@souqna.app | vendor1234 | /m/vendor (seller app) |
| Customer | customer@souqna.app | customer1234 | /m/shop (shopping app) |

## What it does

**Console (admin, staff)** — marketplace overview with gross sales, commission, orders and seller counts, a 14-day order chart, best sellers and the latest orders. Catalogue CRUD with a photo per product, category filter and search. Orders with their line items per seller. Sellers with balances and commission. Couriers. Campaigns. Reviews. Team and access with add and delete, guarded so you cannot delete yourself or the last admin.

**Seller app (/m/vendor)** — one seller's balance, sales, orders and products.

**Shopping app (/m/shop)** — browse the catalogue, cart, checkout. A cart with items from three sellers becomes three orders, one per seller, with stock and balances updated.

## Layout and language

Arabic is the default, right-to-left. English is a full translation served from the same page with `dir="ltr"` on the `<html>` element, chosen with `?lang=en` or the language button and remembered in a cookie. Every string goes through one dictionary in `src/i18n.js`; there is no half-translated page.

Responsive at 375, 768, 1280 and 1920: the sidebar becomes a drawer, tables become stacked cards, the phone apps are built for a 390-wide screen.

## Roles and access

One helper, `allow(res, user, roles, pathname)`, decides access for every guarded route: no session goes to `/login?next=`, a session without the right role goes to its own home. The console is admin and staff; `/m/vendor` is the seller; `/m/shop` is the customer. Team and settings are admin only.

## Files

```
server.js              routes, sessions, guards
src/db.js              schema and seed reset
src/seed.js            demo data
src/i18n.js            the dictionary (Arabic, English)
src/queries.js         all SQL
src/views/landing.js   public site
src/views/login.js     sign in
src/views/app.js       console pages
src/views/mobile.js    seller and shopping apps
public/                styles, icons, product photos
scripts/shots.sh       regenerates docs/screenshots
docs/screenshots/      28 screenshots, Arabic and English
```
