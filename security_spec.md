# Security Specification & Hardening Audit

## 1. Data Invariants
1. **Identity Ownership**: Every document in `/writers/{writerId}` must satisfy `writerId == request.auth.uid` and `data.uid == request.auth.uid`. Every document in `/posts/{postId}` must have `data.authorId == request.auth.uid`.
2. **Email Verification Gate**: All writes and private reads require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Provenance**: On `/posts/{postId}`, `authorId` and `createdAt` are immutable after creation (`incoming().authorId == existing().authorId && incoming().createdAt == existing().createdAt`).
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`. When transitioning or updating `publishedAt` to a timestamp, it must equal `request.time` (or remain unchanged / `null`).
5. **Strict Key & Size Discipline**: All documents enforce `keys().hasAll(...)` + `keys().hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` per action on update. Every string, list, and path ID is strictly bounded.
6. **Zero PII Storage**: Email addresses, phone numbers, and physical addresses are never stored in Firestore collections (`/writers` or `/posts`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Spoofed Author ID**: Create `/posts/p1` with `authorId: "other_uid"` -> `PERMISSION_DENIED` (`incoming().authorId == request.auth.uid` fails).
2. **Unverified Email Write**: Create `/posts/p2` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Create `/posts/p3` with extra ghost key `isAdmin: true` -> `PERMISSION_DENIED` (`keys().hasOnly(...)` fails).
4. **Backdated Timestamp**: Create `/posts/p4` with `createdAt` in the past -> `PERMISSION_DENIED` (`incoming().createdAt == request.time` fails).
5. **ID Poisoning**: Create `/posts/<150-char-junk-id>` or invalid chars `$` -> `PERMISSION_DENIED` (`isValidId()` fails).
6. **Mutating Author on Update**: Update `/posts/p1` changing `authorId` -> `PERMISSION_DENIED`.
7. **Mutating `createdAt` on Update**: Update `/posts/p1` changing `createdAt` -> `PERMISSION_DENIED`.
8. **Invalid Block Array Type**: Update `/posts/p1` with `blocks: ["not-a-map"]` -> `PERMISSION_DENIED` (`blocks[0] is map` fails).
9. **Oversized Content Markdown**: Write `/posts/p1` with `contentMarkdown` > 50,000 bytes -> `PERMISSION_DENIED`.
10. **Invalid Slug Pattern**: Publish `/posts/p1` with `slug: "Bad Slug!"` -> `PERMISSION_DENIED` (`slug.matches('^[a-z0-9\\-]*$')` fails).
11. **Cross-Tenant List Query**: Query `/posts` without `where('authorId', '==', auth.uid)` -> `PERMISSION_DENIED` (`allow list` evaluates `resource.data.authorId == request.auth.uid`).
12. **Reading Another Writer's Profile**: Get `/writers/other_uid` -> `PERMISSION_DENIED`.
