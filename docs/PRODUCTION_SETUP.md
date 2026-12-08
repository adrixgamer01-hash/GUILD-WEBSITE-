# GuildVerse production readiness

## Current state
The React/Vite site is a design prototype. The example guilds, prices, order flow, sign-in and contact submission are not connected to live services. Do not accept customer payments or advertise live guild inventory until the setup below is complete.

## Firebase setup
1. Create a Firebase project and register a Web App.
2. Enable the authentication providers you intend to support.
3. Create a Firestore database.
4. Deploy the repository's `firestore.rules` before connecting any client.
5. Copy `.env.example` to `.env.local` and enter the Firebase Web App config.
6. Add the same public `VITE_FIREBASE_*` values to Vercel for Preview and Production.
7. Create a service account for trusted server code. Store its JSON only in Vercel as `FIREBASE_SERVICE_ACCOUNT_JSON`. Never commit it or expose it through a `VITE_` variable.
8. Set the Firebase custom claim `admin: true` only for the verified owner/admin using a trusted Admin SDK script.

## Server-side order/payment requirements
- Implement an authenticated order-creation endpoint that validates the published listing and atomically reserves one available stock record using a Firestore transaction.
- Create a payment order server-side. Never trust a price, payment status, or transaction ID supplied by the browser.
- Verify payment webhook signatures on the server. Make webhook handling idempotent using the provider event/payment ID.
- On verified payment, move the order to `transfer_pending` and create an admin transfer task.
- The authorised seller/admin performs the in-game transfer through a permitted process, then records evidence/notes without collecting game passwords or OTPs.
- Buyer confirmation and seller completion are recorded as separate events. Close only after both confirmations; send disputed orders to manual review.
- On payment failure/expiry, release the reserved stock transactionally. On approved refund, update payment/order state and audit the action.
- Admin SDK bypasses Firestore rules, so every server endpoint must verify the Firebase ID token, enforce admin claims, validate inputs, and write an audit log.

## Suggested order states
`created` -> `payment_pending` -> `paid` -> `transfer_pending` -> `transfer_in_progress` -> `seller_completed` -> `buyer_confirmed` -> `completed`

Terminal/exception states: `payment_failed`, `cancelled`, `refund_pending`, `refunded`, `disputed`.

## Important
There is no verified official Free Fire guild-ownership transfer API configured here. The in-game transfer is a human action and must follow the game's current rules. Never request or store customer game passwords or one-time codes. Check applicable game terms and local laws before operating a transfer marketplace.
