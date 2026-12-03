# Store Room Manager

A store room system for an office: grocery (coffee, milk, sugar…), stationery and cleaning supplies.
Staff scan items out with the phone camera, supervisors see live stock, a team board and weekly reports.

## What is in this folder

| Folder | What it is |
|---|---|
| [`mobile-app/`](mobile-app) | The Android and iPhone app (Expo / React Native) with the built-in camera barcode scanner, plus the database setup (`mobile-app/supabase/schema.sql`). **Start here.** Full step-by-step guide: [`mobile-app/README.md`](mobile-app/README.md). |
| [`web-prototype/`](web-prototype) | The first browser prototype (one HTML file). Opened directly in a browser it saves data on that device only; it was used to try out the screens. |

## Features

- Roles: admin, supervisor, employee. Admin approves new accounts and switches features on or off.
- Store locations (Level 1, Level 2, KTY…) with separate stock for each.
- Always-on camera scanner in the corner of the app; + / − or typed quantities.
- Take-out, stock in and stock counts, all recorded with who, when, where and what for.
- Supervisor team board with photos and what each person is doing now.
- Jobs with start/done, due times and a quality star rating.
- Performance view and a weekly stock report you can share as CSV for Excel.
- Links to other work websites inside the app.

## Updating

Edit the files in `mobile-app/`, test with `npx expo start`, then build a new APK / iPhone version as described in the guide.
The Supabase URL and key go in `mobile-app/src/config.js` (the anon/publishable key is meant to be in apps; never put the
Supabase *service role* key or database password in this repository).
