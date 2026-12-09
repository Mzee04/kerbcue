# Kerbcue privacy policy

Last updated: 9 December 2026. Kerbcue is an Even G2 app for couriers who take delivery jobs from a Telegram dispatch group. This page covers the app on the glasses and the Kerbcue backend it talks to.

## What the Even Hub app asks for

| Permission | Why | Where it is used |
| --- | --- | --- |
| `network` | Loads open delivery jobs, sends a claim, and sends Picked up or Delivered to the Kerbcue backend. | `src/api.ts` only talks to the one backend origin listed in the manifest. |

Kerbcue does not request location, microphone, camera or album access. Distance on a job card is calculated by the backend from the pickup and drop coordinates the dispatcher typed into the job, not from your position.

## What the backend stores

- **Your Telegram numeric user ID and display name**, after you link your glasses by sending `/start CODE` to the Kerbcue bot. They are used to show "Claimed by <name>" and to check that you are still in the dispatch group.
- **A hash of your device key.** The key itself stays on your phone (Even Hub local storage). The backend keeps only a SHA-256 hash.
- **Jobs and their history:** pickup, drop, pay, optional note and coordinates, the courier who claimed it, and claim, pick-up and delivery times. Addresses are only returned to linked couriers who are still in the dispatch group.
- **A Telegram update offset**, so a restart does not replay old messages.

The review sandbox backend (`KERBCUE_REVIEW_SANDBOX=1`) stores no Telegram data. It links every device as "Reviewer" and serves made-up example jobs. Its data is in memory and is lost on restart.

## What Kerbcue does with it

It shows jobs on the glasses, records who claimed and delivered them, and edits the dispatcher's Telegram card so the group can see the status. Kerbcue does not sell data, show ads, run analytics or send data to any third party except Telegram (to read job posts, edit the card and reply in the group) and, if the operator turns it on, an OSRM routing server that receives only the pickup and drop coordinates.

## Who runs the backend

The backend is run by the dispatcher or fleet that deploys it. Open source: https://github.com/Mzee04/kerbcue. The Even Hub listing names the developer and the backend domain. If you use a fleet's backend, that fleet is the data controller for its jobs and courier names.

## Retention and deletion

Leaving the dispatch group unlinks your glasses automatically the next time they contact the backend. Ask the backend operator to delete your courier record and job history. To stop all data use, remove the app from the Even Realities App and leave the dispatch group. Jobs already delivered keep the courier's display name for the delivery record unless the operator deletes them.

## Contact

Open an issue at https://github.com/Mzee04/kerbcue/issues.
