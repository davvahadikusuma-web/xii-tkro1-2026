# Security Specification - Digital Yearbook

## Data Invariants
1. A Student document must have a `name`, `nickname`, and `photoUrl`.
2. A GalleryImage document must have a `url` and `date`.
3. A Message must have an `author`, `content`, and defaults to `approved: false`.
4. Timestamps (`createdAt`, `date`) must be validated.

## The Dirty Dozen (Potential Attacks)
1. **Unauthorized Student Edit**: A non-admin user attempts to change a student's bio.
2. **Identity Spoofing in Messages**: A user submits a message and sets `approved: true` manually.
3. **Ghost Fields**: A user adds `isAdmin: true` to their message metadata.
4. **ID Poisoning**: A user tries to create a custom ID with 2KB of random characters.
5. **PII Leak**: A user scans the messages collection for unapproved PII.
6. **Denial of Wallet**: A user sends 10MB of text in the `quotes` field.
7. **Resource Exhaustion**: A user creates 10,000 students in a loop.
8. **Relational Breakage**: A user deletes a student that still has associated data (though here relationships are shallow).
9. **Timestamp Manipulation**: A user sets `createdAt` to a date in 1999.
10. **Shadow Profile Create**: A user creates a fake student profile.
11. **Gallery Defacement**: A user overwrites a gallery image URL with malicious content.
12. **Bypassing Query Enforcement**: A user tries to fetch all unapproved messages without being an admin.

## Test Runner Plan
I will implement `firestore.rules` that address these.
- `isValidId()` for all docs.
- `isValidStudent()`, `isValidGallery()`, `isValidMessage()` helpers.
- `isAdmin()` helper checking authenticated email or admin collection.
- `allow list` enforcements on messages (only `approved == true` for public).

# Conflict Report

| Collection | Identity Spoofing | State Shortcutting | Resource Poisoning |
|------------|-------------------|-------------------|-------------------|
| students   | Blocked (Admin only) | N/A               | Size checks applied |
| gallery    | Blocked (Admin only) | N/A               | Size checks applied |
| messages   | Prevented (approved=false) | Logic gate (Admin only) | Size checks applied |
