# Attendance Tracker

Personal single-button Punch In / Punch Out tracker. Angular 18 standalone, signals,
LocalStorage, no backend. Installable as a PWA on Android/desktop.

## Setup

```bash
npm install
npm start        # dev server at http://localhost:4200
```

Production build (with service worker enabled):

```bash
npm run build
# output in dist/attendance-tracker/browser
```

Serve the production build with any static file server to test PWA install/offline
behavior — `ng serve` does not register the service worker.

```bash
npx http-server dist/attendance-tracker/browser -p 8080
```

## Installing on Android

1. Deploy the production build to any static host (Vercel, Netlify, GitHub Pages,
   or even `npx http-server` on your home network with your phone on the same Wi-Fi).
2. Open the URL in Chrome on your phone.
3. Chrome menu → "Add to Home screen" / "Install app".

## How it works

- All data lives in `localStorage` under the key `attendance-store-v1`, keyed by
  calendar date. Clearing browser site data will erase your history — export to
  Excel periodically if you care about long-term records.
- Punching in/out just appends to the current day's session list. Unlimited
  sessions per day are supported.
- Remaining Hours counts down live against a fixed 8h 30m daily target
  (`DAILY_TARGET_MINUTES` in `src/app/models.ts` — change it there if your target
  differs).

## Known edge cases (by design, not bugs)

- **Midnight rollover**: if you're still punched in when the calendar date changes,
  the app auto-closes that session at 23:59:59 of the day it started, the next
  time the app runs. It will not merge into the new day, and it will not silently
  keep counting into the next day either. If you frequently work past midnight,
  this will slightly understate that day's hours — there's no cross-midnight
  session support in v1.
- **No warning dialog on the auto-close** described above. It just happens
  silently in the background on load.
- **No edit/delete UI for past punches.** If you fat-finger a punch, fix it
  directly in `localStorage` via DevTools, or clear that date's entry. Not built
  because you said keep it simple — happy to add a basic edit screen if you find
  you need it.

## Excel export

Exports a `.xlsx` with two sheets:
- **Daily Summary** — one row per day (first in, last out, total, break,
  effective, target met).
- **Session Log** — every individual punch in/out pair across all days.
