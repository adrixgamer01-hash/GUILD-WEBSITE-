# GuildVerse transfer API

The API is a secure **manual transfer case manager**, not a Garena/Free Fire server integration. It tracks review, ownership checks, human-assisted handoff, buyer confirmation, closure and an audit log. It never asks for game passwords, OTPs or recovery codes.

## Server environment

Add this private Vercel environment variable for Preview first:

- `FIREBASE_SERVICE_ACCOUNT_JSON`: the full Firebase service-account JSON on the server only. Do not use a `VITE_` prefix, commit the JSON, or share it in chat.

The service account needs Firestore access and Firebase Authentication token-verification capability. Keep it restricted and rotate it if exposed. Redeploy the Preview after adding it.

## Endpoints

All endpoints require `Authorization: Bearer <Firebase ID token>`.

- `GET /api/transfers`: customers see their own cases; admins see the latest 100.
- `POST /api/transfers` (admin only): body `{ "orderId": "..." }`. Creates one case per order. The order must be approved. For a non-zero amount, the order must already have `paymentStatus: "verified"` set by a trusted payment-verification backend. This project currently has no payment gateway, so paid demo orders are intentionally blocked.
- `PATCH /api/transfers` (admin only): body `{ "transferId": "...", "state": "ownership_check", "note": "..." }`. Valid states: `seller_review`, `ownership_check`, `in_game_handoff`, `buyer_confirmation`, `completed`, `blocked`, `cancelled`.

Each state change writes an immutable-style audit entry to `transfer_logs`. Only the server uses Firebase Admin credentials; browser Firestore rules continue to deny client writes to transfer records.

## Important limitation

The API does not log in to Free Fire, access Garena's private servers, or transfer guild ownership automatically. Actual in-game action remains human-assisted unless Garena provides an authorised public integration. Do not use unofficial endpoints, account scraping, or credential collection.
