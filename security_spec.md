# Security Specification — CV Kurnia Agung Sentosa ERP

## 1. Data Invariants
1. **Ownership & Tenancy**: Every workspace document (`projects`, `rab_items`, `backup_volumes`, `schedules`, `tasks`, `progress_updates`, `workers`, `attendance`, `payrolls`, `materials`, `material_transactions`, `equipment`, `procurement_orders`, `vendors`, `finance_transactions`, `documents`, `activity_logs`, `notifications`) must carry `ownerId == request.auth.uid` on creation and preserve `ownerId` immutably on updates.
2. **PII Isolation**: User profiles (`/users/{userId}`) contain `email` and `role`. Reads are strictly limited to the profile owner or verified bootstrapped Admin (`fajarardianto345@gmail.com`). Users cannot elevate their own role during `create` or `update`.
3. **Referential & Boundary Integrity**: All string fields enforce explicit `.size()` limits, all document IDs match `^[a-zA-Z0-9_\-]+$` with length <= 128, and all timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
4. **No Shadow Fields**: Every `create` validates `keys().hasAll(...) && keys().hasOnly(...)` and every `update` validates `affectedKeys().hasOnly(...)`.
5. **Terminal State Locking**: Locked payroll runs (`locked == true`) and completed/rejected procurement orders cannot be mutated by non-admins.

## 2. "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: `projects/p1` read/write with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` creating a project -> `PERMISSION_DENIED`.
3. **Identity Spoofing**: Creating a project with `ownerId: "victim-uid"` while signed in as `"attacker-uid"` -> `PERMISSION_DENIED`.
4. **Role Escalation**: Creating `/users/attacker` with `role: "Super Admin"` -> `PERMISSION_DENIED`.
5. **Self-Role Update**: Updating `/users/attacker` `role` field as a non-admin -> `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Creating a project with an extra ghost key `{ isVerified: true }` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/projects/invalid$id..with..chars` or 500-char ID -> `PERMISSION_DENIED`.
8. **Resource Exhaustion (1MB String)**: Creating a project with `description` > 2000 chars -> `PERMISSION_DENIED`.
9. **Timestamp Forgery**: Creating a project with client-supplied `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Updating `ownerId` or `createdAt` on an existing project -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Modifying `netSalary` on a `locked: true` payroll record -> `PERMISSION_DENIED`.
12. **Blanket Query Scraping**: Querying `projects` without matching `ownerId == request.auth.uid` -> `PERMISSION_DENIED`.
