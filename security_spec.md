# ALAMIVO Firestore Security Specification

## 1. Data Invariants
1. User PII (`users/{userId}`) — including `email`, `phone`, `location`, and `savedIds` — is strictly readable and writable only by the authenticated verified owner (`request.auth.uid == userId`) or a verified admin (`isAdmin()`).
2. `uid` inside `users/{userId}` must equal `request.auth.uid`, and `createdAt` is immutable and equals `request.time` on creation.
3. Only the verified administrator (`request.auth.token.email_verified == true && request.auth.token.email == 'mdmosharrafhossain260@gmail.com'` or an existing `/admins/{uid}` record) may create, update, or delete `articles/{articleId}`, `breaking_news/{itemId}`, `categories/{catId}`, `ad_slots/{slotId}`, `homepage_sections/{sectionId}`, and `portal_settings/{docId}`.
4. `comments/{commentId}` contain no email PII; only authenticated verified users may create comments with `authorUid == request.auth.uid`, `status == 'approved'`, and `createdAt == request.time`. Only admins may update comment moderation `status`, and admins or the comment author may delete.
5. All document IDs are strictly validated via `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars), and all strings and arrays enforce strict size bounds.

## 2. Adversarial Test Matrix (Dirty Dozen)
1. Unauthenticated read on `/users/victim` -> DENIED.
2. Authenticated non-admin read on `/users/otherUser` -> DENIED (PII isolation).
3. Authenticated user attempting `list` on `/users` -> DENIED.
4. User profile create with `uid != request.auth.uid` -> DENIED (Identity spoofing).
5. User profile create with ghost field `isAdmin: true` or `role: 'admin'` -> DENIED (`hasOnly` check).
6. User profile update attempting to mutate `createdAt` or `uid` -> DENIED (`affectedKeys().hasOnly(...)` + immutable check).
7. Unverified email spoofing admin email (`email_verified: false`) writing to `/articles/art-1` -> DENIED.
8. Non-admin authenticated user creating `/articles/art-fake`, `/ad_slots/AD-01`, `/categories/new`, or `/portal_settings/main` -> DENIED.
9. Non-admin authenticated user creating `/admins/self` -> DENIED.
10. Comment create with `authorUid != request.auth.uid` -> DENIED.
11. Comment create with forged client timestamp (`createdAt != request.time`) -> DENIED.
12. Overlong document ID (>128 chars or invalid characters) on any collection -> DENIED (`isValidId`).
