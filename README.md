# GuildVerse

Premium dark-neon Free Fire guild marketplace concept built with React, Vite, Three.js and React Three Fiber.

## Current experience

- Responsive home page with animated 3D hero scene
- Guild catalogue with search and detailed listing views
- Example Glory packages
- My Orders page with transfer progress timeline
- Customer support FAQ and transfer guidance
- Contact form and sign-in interface previews
- Mobile navigation and responsive layouts

## Transfer workflow design

1. Customer reviews a guild listing and requests a transfer.
2. A secure backend will create an order and reserve the selected inventory item.
3. A payment provider will confirm payment using a server-verified webhook.
4. An authorised seller/admin completes the in-game ownership transfer.
5. The seller records completion and the buyer confirms receipt.
6. The backend closes the order or routes a dispute for review.

**Important:** The current website is a frontend design prototype. Listings, prices and order interactions are demo-only and remain in page memory. Sign-in, payments, inventory, notifications, support submissions and real order persistence are not connected. No payment is collected and no in-game transfer is performed by this frontend.

## Recommended production architecture

- Firebase Authentication for customer/admin identity
- Firestore for guilds, inventory, orders, payment records, transfer events and support tickets
- Trusted server-side API / Firebase Cloud Functions for order creation, inventory reservation and role checks
- Payment gateway with server-side webhook signature verification
- Firestore transactions to prevent two buyers reserving the same guild
- Audit log for every admin action and transfer status change
- Buyer + seller confirmation before marking an order complete

Never store game passwords or OTPs. Do not claim that in-game ownership transfer is automatic unless an authorised, supported official mechanism exists. The in-game transfer step must be completed by an authorised person and follow the game's current rules.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Deploy

The repository is connected to Vercel. Pushes to the configured production branch trigger a deployment automatically.

## Disclaimer

GuildVerse is an independent community project and is not affiliated with, endorsed by, or sponsored by Garena or Free Fire. All current listings and prices are illustrative demo content.


## Security and launch preparation added

- `firestore.rules`: restrictive baseline rules; order/payment/transfer writes are server-only.
- `firebase.json` and `firestore.indexes.json`: Firebase rules deployment configuration.
- `.env.example`: names of required public Firebase config and server-only secret variables (blank placeholders only).
- `docs/PRODUCTION_SETUP.md`: Firebase, payment webhook, inventory reservation and admin-claim setup checklist.
- Draft terms, privacy and transfer/refund policy documents under `docs/`.

These files are launch preparation, not a connected backend. The app still needs Firebase project credentials, configured authentication, trusted server endpoints, a payment provider account and real verified inventory before live orders can be accepted. Draft policies must be completed and reviewed before publication.
