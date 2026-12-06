# Akrmna Platform Security Specification (Eight Pillars & Red Team TDD)

## 1. Data Invariants
1. **Admin Authority & Payment Controls**: `platformSettings/config` (including `paymentMethod`, `subscriptionPriceKaram`, `aliradaPayAccount`, `aliradaLink`, and the 4 Alirada SDK/listener fields) may ONLY be created or updated by `isAdmin()` (Primary Admin with verified email `amrelyon@gmail.com` or an existing record in `admins/{request.auth.uid}`). Non-admin users receive `PERMISSION_DENIED`.
2. **PII Isolation (Split Collection)**: `users/{uid}` contains PII (`email`, `contactInfo`, `healthVitals`, `storeOrders`) and may ONLY be read by `request.auth.uid == uid || isAdmin()`. Public discovery uses `publicProfiles/{uid}` which excludes emails, contact strings, vitals, and buyer history.
3. **Anti-Privilege-Escalation**: Users creating or updating their own `users/{uid}` or `publicProfiles/{uid}` CANNOT change `role`, `status`, `frozenUntil`, `freeGrantFrom`, `freeGrantTo`, `isDoctor`, or `subscriptionExpiresAt` arbitrarily without admin privileges (except `subscriptionExpiresAt` extended when paired with a verified Alirada transaction or admin grant, enforced cleanly via field diff allowlists).
4. **Verified Auth & Immutable Ownership**: All creates enforce `request.auth != null && request.auth.token.email_verified == true`, `isValidId()` regex (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), strict `.size()` bounds on every string and array, and matching `authorId`/`creatorId`/`actorUserId == request.auth.uid`.
5. **Private Scoped Collections (`notifications`, `interests`, `healthBookings`, `reports`, `aliradaTransactions`)**: Every `get` and `list` rule strictly checks `resource.data` against `request.auth.uid` (owner/sender/receiver/patient/doctor/reporter/actor) or `isAdmin()`.
6. **Terminal State Locking**: Once a `gameChallenges/{id}` reaches `resolved`/`rejected`, or `reports/{id}` reaches `resolved`, or `aliradaTransactions/{id}` reaches `fulfilled == true`, non-admin clients cannot mutate or revert them.
7. **Default-Deny Catch-All**: `match /{document=**} { allow read, write: if false; }` is declared first inside `/databases/{database}/documents`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation on `platformSettings/config`**: Normal user updates `subscriptionPriceKaram: 0` or injects malicious `aliradaWidgetPlatformFeeCode` -> **DENIED**.
2. **Shadow Ghost Field on `publicProfiles/{uid}`**: Attacker passes `{ ..., isAdmin: true, verifiedOverride: true }` -> **DENIED** (`hasOnly`).
3. **Unverified Email Spoofing**: Token with `email: "amrelyon@gmail.com"`, `email_verified: false` tries to write `platformSettings/config` -> **DENIED** (`email_verified == true`).
4. **PII Blanket Read on `users/{otherUid}`**: Signed-in user reads another user's private `users/{otherUid}` doc -> **DENIED**.
5. **Self-Certifying Doctor Escalation**: Normal user sets `isDoctor: true` on `publicProfiles/{uid}` update -> **DENIED**.
6. **ID Poisoning**: Document creation with 500-char ID or `/` or spaces -> **DENIED** (`isValidId`).
7. **Client Notification Scraping**: Signed-in user calls `list` on `notifications` without scoping to `userId == uid` -> **DENIED**.
8. **Author Impersonation on `networkingPosts`**: Attacker creates a post with `authorId: "victim-uid"` -> **DENIED**.
9. **Immutable Timestamp / Ownership Mutation**: Attacker updates `networkingPosts/{id}` changing `authorId` or `createdAt` -> **DENIED**.
10. **Terminal State Revert on `reports/{id}`**: Reporter tries to reopen a `resolved` report or delete it -> **DENIED**.
11. **Oversized Denial-of-Wallet String**: Attacker submits a 200KB string into `networkingPosts.text` -> **DENIED** (`.size()` cap).
12. **P2P Transaction Spoofing**: Attacker inserts `aliradaTransactions` with `actorUserId: "victim-uid"` -> **DENIED**.
