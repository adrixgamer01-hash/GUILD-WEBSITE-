# GuildVerse Firebase setup

This project is configured for Firebase project `ff-guild-shop`. The website preview and Firebase backend are separate deployments.

## Publish the Firestore rules

From the repository root in a trusted terminal (for example, GitHub Codespaces):

```bash
npm install --global firebase-tools
firebase login
firebase deploy --only firestore:rules --project ff-guild-shop
```

Review `firestore.rules` before publishing. The rules allow signed-in customers to create their own unpaid order requests and support tickets. Admin-only controls require the Firebase custom claim described below. Payment, payment records and transfer records remain server-write only.

## Grant the administrator claim

The Admin tab is intentionally hidden unless the signed-in Firebase user has the custom claim `admin: true`. Adding a field such as `role: "admin"` to the public `users` document does not grant access.

A trusted operator must use the Firebase Admin SDK in a private environment. Never put a service-account key in browser code, a `VITE_*` environment variable, GitHub source, or this chat.

Example one-time Node.js operation (run only in a trusted environment with `firebase-admin` installed and `FIREBASE_SERVICE_ACCOUNT_JSON` set privately):

```js
import { cert, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'

const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)
initializeApp({ credential: cert(serviceAccount) })

const uid = process.argv[2]
if (!uid) throw new Error('Pass the Firebase Auth UID as the first argument.')

const auth = getAuth()
const user = await auth.getUser(uid)
await auth.setCustomUserClaims(uid, { ...(user.customClaims || {}), admin: true })
console.log('Admin claim assigned to:', uid)
```

After setting the claim, sign out and sign in again (or refresh the ID token) before opening Admin.

## Required environment

The Vercel project already uses the public Firebase web configuration variables:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

Only the public web configuration belongs in `VITE_*` variables. Keep all Admin SDK credentials private and server-side.

## Payment and game transfer

Online payment is not enabled. Do not collect money until a gateway account, server-side order creation, signature verification, webhook verification, refund process and published customer terms are configured. Guild transfer is a human-assisted workflow; this project does not have an official game-transfer API integration.
