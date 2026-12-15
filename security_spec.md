# UZChess Security Specification

## Data Invariants
1. **PII Isolation**: Private user fields (`email`, `fullName`, `phone`) live exclusively in `/users/{userId}` and `/mentorBookings/{bookingId}` and are readable/writable only by `request.auth.uid == userId`.
2. **Public Profile Purity**: `/publicProfiles/{userId}` never stores PII (`email`, `phone`) and can only be written by `request.auth.uid == userId`.
3. **Game Ownership & Terminal Locking**: `/games/{gameId}` requires `request.auth.uid == ownerUid` and `request.auth.uid in participantUids` (`size <= 2`). Once `status` reaches `'finished'` or `'aborted'`, updates are denied.
4. **Move Subcollection Master Gate**: `/games/{gameId}/moves/{moveId}` derives access strictly from the parent `/games/{gameId}` document (`request.auth.uid in parent.participantUids`).
5. **Temporal Integrity & Anti-Update-Gap**: All `createdAt` and `updatedAt` timestamps must equal `request.time`; `createdAt` and `uid`/`ownerUid` are immutable.

## Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/users/{uid}` -> DENIED
2. Authenticated User A reading User B's `/users/{uidB}` (PII leak) -> DENIED
3. Authenticated User A creating `/users/{uidA}` with ghost field `isAdmin: true` -> DENIED
4. Authenticated User A writing `/publicProfiles/{uidB}` -> DENIED
5. Authenticated User A creating `/publicProfiles/{uidA}` with `email` field -> DENIED
6. Unbounded `completedCourseSteps` (`size > 50`) on `/users/{uidA}` -> DENIED
7. Creating `/games/{gameId}` with oversized `id` (> 128 chars) or invalid characters -> DENIED
8. Updating a finished game (`status == 'finished'`) to change `winner` -> DENIED
9. User C adding a move to `/games/{gameId}/moves/{moveId}` when not in `participantUids` -> DENIED
10. Unbounded `list` query on `/mentorBookings` by User A returning User B's bookings -> DENIED
11. Mutating immutable `createdAt` or `ownerUid` on `/games/{gameId}` update -> DENIED
12. Creating `/mentorBookings/{id}` with `uid != request.auth.uid` -> DENIED
