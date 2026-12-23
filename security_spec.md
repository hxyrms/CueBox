# RemSpark Security Specification

## 1. Data Invariants
- All user records (`profile`, `sparks`, `focusSessions`, `reviews`) are isolated under `/users/{userId}/...`.
- Only authenticated, email-verified owners (`request.auth.uid == userId && request.auth.token.email_verified == true`) can read, list, create, update, or delete their own subcollection documents.
- `ownerId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
- Archived `SparkItem` documents (`status == 'archived'`) cannot be updated further (terminal state lock).
- Every string, number, and array field is bounded in length/range, and IDs match `^[a-zA-Z0-9_\-]+$`.
- No PII (email, phone, address) is stored in Firestore profiles; Firebase Auth remains the sole authority for identity.

## 2. Verification Matrix (Dirty Dozen Denied Payloads)
1. Unauthenticated read/list/write to `/users/{uid}/sparks`.
2. Cross-user read/list/write where `request.auth.uid != userId`.
3. Email-unverified write (`request.auth.token.email_verified == false`).
4. Identity spoofing on create (`ownerId` differs from `request.auth.uid`).
5. Shadow field injection on create (`{ ..., isAdmin: true }`).
6. Invalid document ID poisoning (ID > 128 chars or containing spaces/symbols).
7. Oversized `rawText` (> 2000 chars) or oversized `title` (> 120 chars).
8. Unbounded `tags` array (> 8 elements) or non-string first element.
9. Unknown `category` outside the 14 supported categories.
10. Client-forged `createdAt` / `updatedAt` timestamp not equal to `request.time`.
11. Mutating `ownerId` or `createdAt` during an update.
12. Updating a `SparkItem` after `status` has transitioned to `archived`.
