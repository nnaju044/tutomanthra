# Tutomanthra System Architecture & Technical Design

## 1. Overview & Technology Foundation

- **Client**: React 19 (JSX), Vite 7, Tailwind CSS 4, ES Modules.
- **Server**: Node.js 20+, Express 5, MongoDB with Mongoose 9, pure JavaScript ES Modules.
- **Shared**: `@tutomanthra/shared` ES module package containing Zod runtime validation schemas and shared constants.
- **Pure JavaScript**: The entire application architecture is developed in standard JavaScript and React JSX without TypeScript.

---

## 2. Authentication & Security Architecture

### A. Core Authentication Principles

1. **Password Security**: Passwords hashed with bcrypt (salt rounds: 12). Plaintext passwords are never stored. Password hashes are never exposed in any API response or client payload.
2. **Session & Cookie Transport**:
   - Authentication tokens are signed with JWT and transported in an `httpOnly` cookie (`tutomanthra_auth`).
   - Settings: `httpOnly: true`, `secure: true` in production, `sameSite: 'lax'` in dev and `'strict'` in production, 7-day expiration.
   - Dual-mode support: Authorization Bearer header is also accepted for automated or non-browser API consumers.
3. **Role-Based Authorization Middleware**:
   - `requireRole(['admin'])`: Prevents teachers and unauthorized callers from accessing admin studio functions or teacher creation. Evaluates the user's fresh database role on each request.
   - Inactive accounts (`isActive: false`) are blocked from authentication and from accessing any session resources.
4. **Token Invalidation on Password Reset / Deactivation**:
   - User documents maintain a `tokenVersion` counter.
   - Password reset or deactivation increments `tokenVersion`, invalidating all active sessions immediately.
5. **Brute-Force & Abuse Mitigation**:
   - `loginRateLimiter`: Limits login attempts to 10 per 15-minute window per IP.
6. **CSRF & CORS Defense**:
   - CORS explicitly configured with allowed origins from `ALLOWED_ORIGINS` environment variable.
   - `verifyCsrf`: State-changing requests (`POST`, `PATCH`, `DELETE`) relying on cookie auth must originate from allowed origins and supply custom anti-CSRF request headers (`X-Requested-With`, `X-Tutomanthra-CSRF`).
7. **Reverse Proxy Trust**:
   - `trust proxy` is configurable via `TRUST_PROXY` (defaults to `1` for standard single reverse proxies such as Nginx or AWS ALB), ensuring proper client IP resolution for rate limiting and secure cookie recognition.

---

## 3. Initial Administrator Bootstrap Process

To guarantee zero public admin registration routes and zero hardcoded credentials:

1. **Bootstrap Script**: `server/scripts/seed-admin.js`.
2. **Execution**:
   ```bash
   ADMIN_EMAIL="admin@tutomanthra.com" ADMIN_PASSWORD="strongAdminPassword123" npm run seed:admin
   ```
3. **Security Protections**:
   - Inputs are validated via Zod (`ADMIN_PASSWORD` minimum 10 characters).
   - Validates that **no** administrator account exists before creating one. If an admin already exists, execution is immediately aborted to prevent account takeover.
   - Password is encrypted with bcrypt (cost factor 12).
   - Never exposed through any HTTP route or API endpoint.
   - Disconnects cleanly from MongoDB after completion.

---

## 4. Curriculum Hierarchy & Referential Integrity

```
Board (e.g. CBSE, ICSE, Kerala State)
  └── ClassGrade (e.g. Class 8) [unique: boardId + gradeNumber]
        └── Subject (e.g. Science, Mathematics) [unique: classId + name]
              └── Chapter (e.g. Ch 4: Reflection & Refraction of Light) [unique: subjectId + chapterNumber]
                    └── Session (e.g. Session 04: Lens Maker Formula) [unique: chapterId + sessionNumber]
                          ├── SessionResource (Decks, Lesson Plans, Links, Attachments)
                          └── SessionGameAssignment (Ref -> Reusable Game Library)
```

### Parent-Child Referential Integrity Rules

1. **Child Protection Before Deletion**:
   - An admin cannot delete a `Board` if child `ClassGrade` records exist (`BOARD_HAS_DEPENDENT_CLASSES`).
   - An admin cannot delete a `ClassGrade` if child `Subject` records exist (`CLASS_HAS_DEPENDENT_SUBJECTS`).
   - An admin cannot delete a `Subject` if child `Chapter` records exist (`SUBJECT_HAS_DEPENDENT_CHAPTERS`).
   - An admin cannot delete a `Chapter` if child `Session` records exist (`CHAPTER_HAS_DEPENDENT_SESSIONS`).
   - An admin cannot delete a `Session` if child `SessionResource` records exist (`SESSION_HAS_DEPENDENT_RESOURCES`) or child `SessionGameAssignment` records exist (`SESSION_HAS_DEPENDENT_GAMES`).
   - Checks are conducted prior to any deletion operation to prevent orphaned records.
2. **Hierarchy Activity & Inactivity Guards**:
   - New `ClassGrade` records cannot be created under an inactive board (`BOARD_INACTIVE`).
   - New `Subject` records cannot be created under an inactive class (`CLASS_INACTIVE`) or inactive grandparent board (`BOARD_INACTIVE`).
   - New `Chapter` records cannot be created under an inactive subject (`SUBJECT_INACTIVE`), inactive parent class (`CLASS_INACTIVE`), or inactive great-grandparent board (`BOARD_INACTIVE`).
   - New `Session` records cannot be created under an inactive chapter (`CHAPTER_INACTIVE`), inactive subject (`SUBJECT_INACTIVE`), inactive class (`CLASS_INACTIVE`), or inactive board (`BOARD_INACTIVE`).
   - Deactivating a parent level preserves its children without deleting them.
3. **Archival Preference**: Soft-deletion (`isActive: false` or `status: 'archived'`) is preferred over destructive cascade deletions to maintain historical instructional telemetry.
4. **Compound Unique Indexes**:
   - `ClassGrade`: `{ boardId: 1, gradeNumber: 1 }`
   - `Subject`: `{ classId: 1, name: 1 }` (allows same subject name across different classes/grades, but unique within a class).
   - `Chapter`: `{ subjectId: 1, chapterNumber: 1 }`
   - `Session`: `{ chapterId: 1, sessionNumber: 1 }`
   - `SessionGameAssignment`: `{ sessionId: 1, gameId: 1 }`

---

## 5. Curriculum Modules (Phase 1 Steps 3, 4, 5, 6, 7, 8, 9, 10, 11)

### Layered Separation

All curriculum, activity, and live classroom modules (`Board`, `ClassGrade`, `Subject`, `Chapter`, `Session`, `SessionResource`, `Game`, `SessionGameAssignment`, `Classroom`, `ClassroomParticipant`) strictly follow the architecture:

- **Routes**: Expose express endpoints, apply `authenticate`, `requireRole`, `verifyCsrf`, and `validate(schema)` middleware.
- **Controllers**: Translate HTTP requests, invoke services, and format standardized JSON responses.
- **Services**: Execute domain business logic, enforce parent hierarchy activation checks, verify uniqueness constraints, and check child dependency counts before deletion.
- **Models**: Mongoose schemas defining MongoDB collections, indexes, and schema validations.
- **Socket Service (`socket.service.js`)**: Real-time Socket.IO server layer managing room subscriptions, token-authenticated socket connections (JWT for teachers, participant tokens for students), and server-authoritative state broadcasts.

- **Service Layer**:
  - `board.service.js`: Manages boards, unique codes, status toggling, and dependent class checks.
  - `class-grade.service.js`: Manages classes, validates parent board existence and activity, enforces board-scoped grade number uniqueness, handles search, status, and sorting, and guards against dependent subjects.
  - `subject.service.js`: Manages academic subjects, validates parent class and grandparent board activity, enforces class-scoped unique subject names (case-insensitive), normalizes uppercase codes, supports optional icons, and guards against dependent chapters.
- **Controller Layer**:
  - `board.controller.js`, `class-grade.controller.js`, `subject.controller.js`: Handle request parsing, standard response serialization (`{ success: true, data: ... }`), and HTTP error dispatching.
- **Route Layer**:
  - Admin routes:
    - `/api/v1/admin/boards`
    - `/api/v1/admin/classes`
    - `/api/v1/admin/subjects`
    - Guarded by `authenticate`, `requireRole(['admin'])`, and `verifyCsrf` on state-changing requests.
  - Teacher routes:
    - `/api/v1/boards`
    - `/api/v1/boards/:boardId/classes` & `/api/v1/classes/:id`
    - `/api/v1/classes/:classId/subjects` & `/api/v1/subjects/:id`
    - Guarded by `authenticate` and `requireRole(['teacher', 'admin'])`.
- **Validation**:
  - Zod schemas in `@tutomanthra/shared` (`createSubjectSchema`, `updateSubjectSchema`, `updateSubjectStatusSchema`, `objectIdSchema`).

---

## 6. Reusable Game Engine Architecture

The game catalog is completely independent of session definitions:

- **Categories**:
  - `Subject Games`: Directly correlated to academic concepts. **Requires a valid `subjectId`**.
  - `Icebreaker Games`: Warmup activities, social polls. **Does not require a `subjectId`**.
- **Supported Modes**: Stored as an array (`supportedModes: ['individual', 'teacher_vs_student', 'multiplayer']`). Must contain at least one valid mode.
- **Assignment**: Games are assigned to specific session lesson phases via `SessionGameAssignment`.

---

## 7. Outstanding Verification Note

- **Integration Testing Status**: In-memory and unit validation tests for schemas, password hashing, JWT, CSRF, and role restrictions are fully verified. Live integration testing against an active MongoDB server daemon remains outstanding until a MongoDB instance is running locally or a connection string is supplied.
