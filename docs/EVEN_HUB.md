# Publishing Kerbcue on Even Hub

Source of truth: the [App Submission & QA Guidelines](https://hub.evenrealities.com/docs/ship/app-submission), [Packaging & Deployment](https://hub.evenrealities.com/docs/ship/packaging) and [Beta Testing](https://hub.evenrealities.com/docs/test/beta-testing).

## 1. Host a backend

A published app cannot call `http://localhost:8787`. `app.json` therefore whitelists the hosted sandbox. For local work with the simulator, temporarily use `http://localhost:8787` (see README). Run the backend behind HTTPS with a public domain you control. Keep `TELEGRAM_BOT_TOKEN` in server environment variables only. Never bundle it in the `.ehpk`.

| Backend | Env | Purpose |
| --- | --- | --- |
| Review sandbox | `KERBCUE_REVIEW_SANDBOX=1 KERBCUE_DATA_FILE=memory` (no bot token) | What reviewers and beta testers open. Each device links itself as "Reviewer" and example jobs are always open. |
| Real fleet | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_GROUP_CHAT_ID`, `NODE_ENV=production` | Real dispatch through Telegram. |

The Even WebView calls the backend from its own origin, so the backend must send CORS headers. The default `PUBLIC_ORIGIN` is `*`, which does that. The `app.json` network whitelist is a permission check, not a CORS bypass.

## 2. Pack a release build

```sh
KERBCUE_BACKEND_ORIGIN=https://your-sandbox.example.com npm run pack:release
```

This writes `.release/app.json` with that origin as the only network whitelist entry, builds with the same origin, and packs `kerbcue.ehpk` against SDK 0.0.16. `app.json` in git already whitelists the hosted sandbox (https://kerbcue-backend.onrender.com), so the release pack just re-states it.

## 3. Beta test, then submit

```sh
evenhub login
evenhub pack .release/app.json dist -o kerbcue.ehpk --sdk-ver 0.0.16 -c   # -c checks package_id is free
evenhub create kerbcue.ehpk --name "Kerbcue" --tagline "Job cues for couriers" --icon public/icon.png
evenhub testers add you@example.com
evenhub promote 0.2.0 --to beta
```

Install from Even Realities App → Me → Beta tester, lock the phone for 5 minutes, then submit for review in the portal. Review also needs the store listing complete (developer info, screenshots from `store/screenshots/`, permission info, icon) and a privacy policy URL (`PRIVACY.md`).

## Listing copy (draft)

- **Name:** Kerbcue (7 characters, no "Even")
- **Tagline:** Delivery job cues for couriers
- **Description:** Kerbcue puts your dispatcher's delivery jobs on your glasses. See pickup, drop, pay and distance at a glance, tap to claim, tap to mark Picked up, tap twice to confirm Delivered. Your dispatcher's Telegram card updates automatically. Link your Telegram once from the glasses.
- **Release notes (en):** First release: claim delivery jobs from your Telegram dispatch group, and mark Picked up and Delivered, right from your glasses.
- **Example persona (illustrative, not a real person):** Tunde rides a bike for a Lagos food-delivery crew. His dispatcher posts jobs in a Telegram group. With Kerbcue, Tunde sees "Mama Put Kitchen, Yaba → 14 Allen Avenue, Ikeja, 3500 NGN, 9.8 km" on his glasses, claims it with one tap while his hands stay on the handlebars, and the group sees "Claimed by Tunde" at once.

## Hosting on Render (review sandbox)

Live: https://kerbcue-backend.onrender.com (Render Free web service, Frankfurt, `KERBCUE_REVIEW_SANDBOX=1`, in-memory store, no secrets). `render.yaml` is the same setup as a Blueprint.

Free services sleep after 15 minutes without traffic and take about a minute to wake. The glasses app shows "Waking server... ~1 min" and keeps retrying instead of "Offline". A restart also clears the in-memory store, and each device simply re-links itself as Reviewer. Upgrading the service to a paid plan (card needed) removes the sleep. Redeploy after a push: Render dashboard → Manual Deploy (auto-deploy is off).
