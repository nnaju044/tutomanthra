# Tutomanthra API Contracts & Endpoint Specifications

Base URL: `/api/v1`

All responses follow standard JSON structures:

- Success: `{ "success": true, "data": ... }`
- Error: `{ "success": false, "error": { "code": string, "message": string, "details"?: any } }`

---

## 1. Authentication & Identity (`/api/v1/auth`)

### `POST /api/v1/auth/login`

- **Access**: Public (Protected by rate limiter: 10 attempts per 15 minutes per IP).
- **Body**: `{ "email": "...", "password": "..." }`
- **Responses**: `200 OK` (sets HTTP-only cookie `tutomanthra_auth`, returns safe user profile and token).

### `POST /api/v1/auth/logout`

- **Access**: Authenticated (`admin`, `teacher`). Protected against CSRF.
- **Action**: Clears authentication cookie.

### `GET /api/v1/auth/me`

- **Access**: Authenticated (`admin`, `teacher`).
- **Response**: `200 OK` with sanitized user profile.

---

## 2. Admin Teacher Account Management (`/api/v1/admin/teachers`)

All endpoints in this section require authenticated `admin` role and CSRF validation for state-changing requests.

- `POST /api/v1/admin/teachers`: Create teacher account.
- `GET /api/v1/admin/teachers`: List teachers with search, pagination, and status filters.
- `PATCH /api/v1/admin/teachers/:id/status`: Activate or deactivate teacher account (revokes active sessions on deactivation).
- `POST /api/v1/admin/teachers/:id/reset-password`: Reset teacher password (revokes active sessions).

---

## 3. Board Management (`/api/v1/admin/boards` & `/api/v1/boards`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

- `POST /api/v1/admin/boards`: Create board. Normalizes code to uppercase; enforces unique name and code.
- `GET /api/v1/admin/boards`: Paginated list of boards with search (`name`, `code`), status filter, and display ordering.
- `GET /api/v1/admin/boards/:id`: Get single board by ID.
- `PATCH /api/v1/admin/boards/:id`: Update board details.
- `PATCH /api/v1/admin/boards/:id/status`: Activate or deactivate board.
- `DELETE /api/v1/admin/boards/:id`: Delete board (blocked with `BOARD_HAS_DEPENDENT_CLASSES` if child classes exist).

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

- `GET /api/v1/boards`: List all active boards sorted by display order.
- `GET /api/v1/boards/:id`: Get single active board by ID.

---

## 4. Class Management (`/api/v1/admin/classes` & `/api/v1/boards/:boardId/classes`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

- `POST /api/v1/admin/classes`: Create class under board (requires active parent board, unique gradeNumber within board).
- `GET /api/v1/admin/classes`: List classes with search, board filtering, status filtering, and sorting (`order` or `gradeNumber`).
- `GET /api/v1/admin/classes/:id`: Get single class details by ID with populated board metadata.
- `PATCH /api/v1/admin/classes/:id`: Update class details (displayName, gradeNumber, order, isActive).
- `PATCH /api/v1/admin/classes/:id/status`: Activate or deactivate class.
- `DELETE /api/v1/admin/classes/:id`: Delete class (safeguarded against dependent subjects: `CLASS_HAS_DEPENDENT_SUBJECTS`).

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

- `GET /api/v1/boards/:boardId/classes`: View active classes belonging to a specific active education board.
- `GET /api/v1/classes/:id`: View single active class details (404 if class or parent board is inactive).

---

## 5. Subject Management (`/api/v1/admin/subjects` & `/api/v1/classes/:classId/subjects`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/subjects`

- **Description**: Create an academic subject under a selected class.
- **Body**:
  ```json
  {
    "classId": "507f1f77bcf86cd799439011",
    "name": "Physics",
    "code": "phy-8",
    "icon": "biotech",
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created subject (code normalized to uppercase e.g. `"PHY-8"`).
  - `400 Bad Request`: Parent class is inactive (`CLASS_INACTIVE`) or grandparent board is inactive (`BOARD_INACTIVE`).
  - `404 Not Found`: Parent class does not exist (`CLASS_NOT_FOUND`).
  - `409 Conflict`: Subject name already exists in this class (`SUBJECT_NAME_EXISTS`).

#### `GET /api/v1/admin/subjects`

- **Description**: List subjects with pagination, search, board filter, class filter, status filter, and sorting.
- **Query Parameters**:
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
  - `boardId`: Filter subjects under a specific board
  - `classId`: Filter subjects under a specific class
  - `status`: Filter by status (`active` | `inactive`)
  - `search`: Keyword search matching name or code
  - `sortBy`: `'order'` (default) or `'name'`
  - `sortOrder`: `'asc'` (default) or `'desc'`
- **Response**: `200 OK` with `{ subjects: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/subjects/:id`

- **Description**: Get single subject details by ID with populated class and board metadata.
- **Response**: `200 OK` with `{ subject: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/subjects/:id`

- **Description**: Update subject details (name, code, icon, order, isActive).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated subject or `409 Conflict` on duplicate name within the class.

#### `PATCH /api/v1/admin/subjects/:id/status`

- **Description**: Activate or deactivate a subject.
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ subject, message }`.

#### `DELETE /api/v1/admin/subjects/:id`

- **Description**: Delete subject if deletion is safe.
- **Business Protection**: **Blocked** if any dependent `Chapter` records exist for this subject.
- **Responses**:
  - `200 OK`: `{ message: "Subject deleted successfully.", subject: ... }`
  - `400 Bad Request`: `{ "code": "SUBJECT_HAS_DEPENDENT_CHAPTERS", "message": "Cannot delete subject... It contains N active chapter(s)." }`

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/classes/:classId/subjects`

- **Description**: View active subjects belonging to a specific active class under an active education board.
- **Responses**:
  - `200 OK`: `{ subjects: [...] }` sorted by display order and name.
  - `404 Not Found`: If the class or parent board does not exist or is inactive (`CLASS_NOT_FOUND`).

#### `GET /api/v1/subjects/:id`

- **Description**: View single active subject details (returns 404 if subject, parent class, or grandparent board is inactive).
- **Response**: `200 OK` with `{ subject: ... }`.

---

## 7. Session Management (`/api/v1/admin/sessions` & `/api/v1/chapters/:chapterId/sessions`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions`

- **Description**: Create a teaching session under a selected chapter.
- **Body**:
  ```json
  {
    "chapterId": "507f1f77bcf86cd799439011",
    "sessionNumber": 1,
    "title": "Introduction to Spherical Mirrors",
    "durationMinutes": 45,
    "difficulty": "Medium",
    "boardTarget": "CBSE Core",
    "audience": "Live Interactive",
    "status": "draft",
    "order": 1,
    "trajectoryPhases": [
      {
        "phaseNumber": 1,
        "timeRange": "00-10m",
        "durationMinutes": 10,
        "title": "Real-world Hook: Spoon Reflection",
        "type": "discussion",
        "description": "Observe concave and convex sides of a shiny stainless spoon.",
        "teacherCue": "Prompt students on how image changes when flipping the spoon."
      }
    ]
  }
  ```
- **Responses**:
  - `201 Created`: Returns created session with normalized trajectory phases.
  - `400 Bad Request`: Ancestor hierarchy inactive (`CHAPTER_INACTIVE`, `SUBJECT_INACTIVE`, `CLASS_INACTIVE`, or `BOARD_INACTIVE`).
  - `404 Not Found`: Parent chapter does not exist (`CHAPTER_NOT_FOUND`).
  - `409 Conflict`: Session number already exists in this chapter (`SESSION_NUMBER_EXISTS`).

#### `GET /api/v1/admin/sessions`

- **Description**: List sessions with pagination, keyword/numeric search, hierarchy filtering (`boardId`, `classId`, `subjectId`, `chapterId`), status filtering (`draft`, `in_review`, `published`, `archived`), difficulty filtering, and sorting (`sessionNumber`, `order`, `title`).
- **Response**: `200 OK` with `{ sessions: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/sessions/:id`

- **Description**: Get single session details by ID with populated chapter, subject, class, and board metadata.
- **Response**: `200 OK` with `{ session: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/sessions/:id`

- **Description**: Update session details and teaching trajectory phases (reordering, adding, removing phases).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated session or `409 Conflict` on duplicate session number within the chapter.

#### `PATCH /api/v1/admin/sessions/:id/status`

- **Description**: Update session publication status (`draft`, `in_review`, `published`, `archived`).
- **Body**: `{ "status": "published" }`
- **Response**: `200 OK` with `{ session }`.

#### `DELETE /api/v1/admin/sessions/:id`

- **Description**: Delete session if safe.
- **Business Protection**: **Blocked** if any dependent `SessionResource` records exist (`SESSION_HAS_DEPENDENT_RESOURCES`) or dependent `SessionGameAssignment` records exist (`SESSION_HAS_DEPENDENT_GAMES`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Session deleted successfully.", session: ... }`
  - `400 Bad Request`: When dependent resources or game assignments exist.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/chapters/:chapterId/sessions`

- **Description**: View published sessions belonging to an active chapter, subject, class, and board.
- **Visibility**: Only sessions with `status === 'published'` are returned. Draft, in_review, and archived sessions are hidden.
- **Responses**:
  - `200 OK`: `{ sessions: [...] }` sorted by session number and display order.
  - `404 Not Found`: If chapter or ancestor hierarchy is inactive or not found (`CHAPTER_NOT_FOUND`).

#### `GET /api/v1/sessions/:id`

- **Description**: View single published session details (returns 404 if session is not published or if any ancestor level is inactive).
- **Response**: `200 OK` with `{ session: ... }`.

---

## 8. Session Resource Management (`/api/v1/admin/sessions/:sessionId/resources` & `/api/v1/sessions/:sessionId/resources`)

### Supported Resource Types:

- `presentation`: Slidedecks, interactive decks
- `lesson_plan`: Teacher guides and syllabus breakdowns
- `external_link`: URLs to external interactive simulations, articles, or videos
- `attachment`: Documents, practice sheets, and rubrics

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/resources`

- **Description**: Create a teaching resource under a session (supports draft, published, and archived sessions).
- **Body**:
  ```json
  {
    "resourceType": "presentation",
    "title": "Concave vs Convex Mirrors Visual Deck",
    "description": "Interactive ray diagrams slide deck",
    "url": "https://assets.tutomanthra.com/decks/physics/ch4-session1.pdf",
    "fileSizeBytes": 4512000,
    "fileMimeType": "application/pdf",
    "slideCount": 24,
    "isActiveDeck": true,
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created resource.
  - `404 Not Found`: Parent session does not exist (`SESSION_NOT_FOUND`).

#### `GET /api/v1/admin/sessions/:sessionId/resources`

- **Description**: List all resources under a session in deterministic order (`order` ascending, then `createdAt`).
- **Query Parameters**:
  - `resourceType`: Filter by type (`presentation`, `lesson_plan`, `external_link`, `attachment`)
  - `isActiveDeck`: Filter by active status (`true` | `false`)
- **Response**: `200 OK` with `{ resources: [...], total: N }`.

#### `GET /api/v1/admin/resources/:id`

- **Description**: Get individual resource details with populated session and chapter metadata.
- **Response**: `200 OK` with `{ resource: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/resources/:id`

- **Description**: Update resource metadata (title, description, url, fileSizeBytes, fileMimeType, slideCount, isActiveDeck, order).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated resource.

#### `PATCH /api/v1/admin/resources/:id/status`

- **Description**: Toggle resource active status (`isActiveDeck`).
- **Body**: `{ "isActiveDeck": false }`
- **Response**: `200 OK` with `{ resource }`.

#### `PATCH /api/v1/admin/sessions/:sessionId/resources/reorder`

- **Description**: Reorder resources within a session.
- **Validation**: Enforces that all IDs in `resourceIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "resourceIds": ["607f1f77bcf86cd799439011", "607f1f77bcf86cd799439012"]
  }
  ```
- **Response**: `200 OK` with newly ordered `{ resources: [...] }`.

#### `DELETE /api/v1/admin/resources/:id`

- **Description**: Delete a resource record safely (removes only database record without cascading deletion).
- **Response**: `200 OK` with `{ message: "Resource deleted successfully.", resource: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/resources`

- **Description**: View active resources for a published session.
- **Visibility & Security**:
  - Only returns resources if the session has `status === 'published'` and ancestor hierarchy is active.
  - Filters strictly to active resources (`isActiveDeck: true`).
  - Returns resources in deterministic order (`order` ascending).
  - Sanitizes internal admin metadata.
- **Responses**:
  - `200 OK`: `{ resources: [...] }`
  - `404 Not Found`: If session is unpublished or inactive (`SESSION_NOT_FOUND`).

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 8. Session Resource Management (`/api/v1/admin/sessions/:sessionId/resources` & `/api/v1/sessions/:sessionId/resources`)

### Supported Resource Types:

- `presentation`: Slidedecks, interactive decks
- `lesson_plan`: Teacher guides and syllabus breakdowns
- `external_link`: URLs to external interactive simulations, articles, or videos
- `attachment`: Documents, practice sheets, and rubrics

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/resources`

- **Description**: Create a teaching resource under a session (supports draft, published, and archived sessions).
- **Body**:
  ```json
  {
    "resourceType": "presentation",
    "title": "Concave vs Convex Mirrors Visual Deck",
    "description": "Interactive ray diagrams slide deck",
    "url": "https://assets.tutomanthra.com/decks/physics/ch4-session1.pdf",
    "fileSizeBytes": 4512000,
    "fileMimeType": "application/pdf",
    "slideCount": 24,
    "isActiveDeck": true,
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created resource.
  - `404 Not Found`: Parent session does not exist (`SESSION_NOT_FOUND`).

#### `GET /api/v1/admin/sessions/:sessionId/resources`

- **Description**: List all resources under a session in deterministic order (`order` ascending, then `createdAt`).
- **Query Parameters**:
  - `resourceType`: Filter by type (`presentation`, `lesson_plan`, `external_link`, `attachment`)
  - `isActiveDeck`: Filter by active status (`true` | `false`)
- **Response**: `200 OK` with `{ resources: [...], total: N }`.

#### `GET /api/v1/admin/resources/:id`

- **Description**: Get individual resource details with populated session and chapter metadata.
- **Response**: `200 OK` with `{ resource: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/resources/:id`

- **Description**: Update resource metadata (title, description, url, fileSizeBytes, fileMimeType, slideCount, isActiveDeck, order).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated resource.

#### `PATCH /api/v1/admin/resources/:id/status`

- **Description**: Toggle resource active status (`isActiveDeck`).
- **Body**: `{ "isActiveDeck": false }`
- **Response**: `200 OK` with `{ resource }`.

#### `PATCH /api/v1/admin/sessions/:sessionId/resources/reorder`

- **Description**: Reorder resources within a session.
- **Validation**: Enforces that all IDs in `resourceIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "resourceIds": ["607f1f77bcf86cd799439011", "607f1f77bcf86cd799439012"]
  }
  ```
- **Response**: `200 OK` with newly ordered `{ resources: [...] }`.

#### `DELETE /api/v1/admin/resources/:id`

- **Description**: Delete a resource record safely (removes only database record without cascading deletion).
- **Response**: `200 OK` with `{ message: "Resource deleted successfully.", resource: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/resources`

- **Description**: View active resources for a published session.
- **Visibility & Security**:
  - Only returns resources if the session has `status === 'published'` and ancestor hierarchy is active.
  - Filters strictly to active resources (`isActiveDeck: true`).
  - Returns resources in deterministic order (`order` ascending).
  - Sanitizes internal admin metadata.
- **Responses**:
  - `200 OK`: `{ resources: [...] }`
  - `404 Not Found`: If session is unpublished or inactive (`SESSION_NOT_FOUND`).

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 6. Chapter Management (`/api/v1/admin/chapters` & `/api/v1/subjects/:subjectId/chapters`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/chapters`

- **Description**: Create a chapter under a selected subject.
- **Body**:
  ```json
  {
    "subjectId": "507f1f77bcf86cd799439011",
    "chapterNumber": 1,
    "title": "Real Numbers",
    "description": "Introduction to Euclid division lemma and rational numbers",
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created chapter.
  - `400 Bad Request`: Parent subject is inactive (`SUBJECT_INACTIVE`), parent class is inactive (`CLASS_INACTIVE`), or grandparent board is inactive (`BOARD_INACTIVE`).
  - `404 Not Found`: Parent subject does not exist (`SUBJECT_NOT_FOUND`).
  - `409 Conflict`: Chapter number already exists in this subject (`CHAPTER_NUMBER_EXISTS`).

#### `GET /api/v1/admin/chapters`

- **Description**: List chapters with pagination, search (by title or chapterNumber), board filter, class filter, subject filter, status filter, and sorting.
- **Query Parameters**:
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
  - `boardId`: Filter chapters under a specific board
  - `classId`: Filter chapters under a specific class
  - `subjectId`: Filter chapters under a specific subject
  - `status`: Filter by status (`active` | `inactive`)
  - `search`: Keyword search matching title or chapterNumber
  - `sortBy`: `'order'` (default), `'chapterNumber'`, or `'title'`
  - `sortOrder`: `'asc'` (default) or `'desc'`
- **Response**: `200 OK` with `{ chapters: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/chapters/:id`

- **Description**: Get single chapter details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ chapter: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/chapters/:id`

- **Description**: Update chapter details (chapterNumber, title, description, order, isActive).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated chapter or `409 Conflict` on duplicate chapterNumber within the subject.

#### `PATCH /api/v1/admin/chapters/:id/status`

- **Description**: Activate or deactivate a chapter. Deactivation preserves dependent sessions.
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ chapter }`.

#### `DELETE /api/v1/admin/chapters/:id`

- **Description**: Delete chapter if deletion is safe.
- **Business Protection**: **Blocked** if any dependent `Session` records exist for this chapter. Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Chapter deleted successfully.", chapter: ... }`
  - `400 Bad Request`: `{ "code": "CHAPTER_HAS_DEPENDENT_SESSIONS", "message": "Cannot delete chapter... It contains N dependent session(s)." }`

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/subjects/:subjectId/chapters`

- **Description**: View active chapters belonging to a specific active subject under active class and board.
- **Responses**:
  - `200 OK`: `{ chapters: [...] }` sorted by chapter number and display order.
  - `404 Not Found`: If subject, class, or board is inactive or not found (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/chapters/:id`

- **Description**: View single active chapter details (returns 404 if chapter, parent subject, class, or board is inactive).
- **Response**: `200 OK` with `{ chapter: ... }`.

---

## 7. Session Management (`/api/v1/admin/sessions` & `/api/v1/chapters/:chapterId/sessions`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions`

- **Description**: Create a teaching session under a selected chapter.
- **Body**:
  ```json
  {
    "chapterId": "507f1f77bcf86cd799439011",
    "sessionNumber": 1,
    "title": "Introduction to Spherical Mirrors",
    "durationMinutes": 45,
    "difficulty": "Medium",
    "boardTarget": "CBSE Core",
    "audience": "Live Interactive",
    "status": "draft",
    "order": 1,
    "trajectoryPhases": [
      {
        "phaseNumber": 1,
        "timeRange": "00-10m",
        "durationMinutes": 10,
        "title": "Real-world Hook: Spoon Reflection",
        "type": "discussion",
        "description": "Observe concave and convex sides of a shiny stainless spoon.",
        "teacherCue": "Prompt students on how image changes when flipping the spoon."
      }
    ]
  }
  ```
- **Responses**:
  - `201 Created`: Returns created session with normalized trajectory phases.
  - `400 Bad Request`: Ancestor hierarchy inactive (`CHAPTER_INACTIVE`, `SUBJECT_INACTIVE`, `CLASS_INACTIVE`, or `BOARD_INACTIVE`).
  - `404 Not Found`: Parent chapter does not exist (`CHAPTER_NOT_FOUND`).
  - `409 Conflict`: Session number already exists in this chapter (`SESSION_NUMBER_EXISTS`).

#### `GET /api/v1/admin/sessions`

- **Description**: List sessions with pagination, keyword/numeric search, hierarchy filtering (`boardId`, `classId`, `subjectId`, `chapterId`), status filtering (`draft`, `in_review`, `published`, `archived`), difficulty filtering, and sorting (`sessionNumber`, `order`, `title`).
- **Response**: `200 OK` with `{ sessions: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/sessions/:id`

- **Description**: Get single session details by ID with populated chapter, subject, class, and board metadata.
- **Response**: `200 OK` with `{ session: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/sessions/:id`

- **Description**: Update session details and teaching trajectory phases (reordering, adding, removing phases).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated session or `409 Conflict` on duplicate session number within the chapter.

#### `PATCH /api/v1/admin/sessions/:id/status`

- **Description**: Update session publication status (`draft`, `in_review`, `published`, `archived`).
- **Body**: `{ "status": "published" }`
- **Response**: `200 OK` with `{ session }`.

#### `DELETE /api/v1/admin/sessions/:id`

- **Description**: Delete session if safe.
- **Business Protection**: **Blocked** if any dependent `SessionResource` records exist (`SESSION_HAS_DEPENDENT_RESOURCES`) or dependent `SessionGameAssignment` records exist (`SESSION_HAS_DEPENDENT_GAMES`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Session deleted successfully.", session: ... }`
  - `400 Bad Request`: When dependent resources or game assignments exist.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/chapters/:chapterId/sessions`

- **Description**: View published sessions belonging to an active chapter, subject, class, and board.
- **Visibility**: Only sessions with `status === 'published'` are returned. Draft, in_review, and archived sessions are hidden.
- **Responses**:
  - `200 OK`: `{ sessions: [...] }` sorted by session number and display order.
  - `404 Not Found`: If chapter or ancestor hierarchy is inactive or not found (`CHAPTER_NOT_FOUND`).

#### `GET /api/v1/sessions/:id`

- **Description**: View single published session details (returns 404 if session is not published or if any ancestor level is inactive).
- **Response**: `200 OK` with `{ session: ... }`.

---

## 8. Session Resource Management (`/api/v1/admin/sessions/:sessionId/resources` & `/api/v1/sessions/:sessionId/resources`)

### Supported Resource Types:

- `presentation`: Slidedecks, interactive decks
- `lesson_plan`: Teacher guides and syllabus breakdowns
- `external_link`: URLs to external interactive simulations, articles, or videos
- `attachment`: Documents, practice sheets, and rubrics

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/resources`

- **Description**: Create a teaching resource under a session (supports draft, published, and archived sessions).
- **Body**:
  ```json
  {
    "resourceType": "presentation",
    "title": "Concave vs Convex Mirrors Visual Deck",
    "description": "Interactive ray diagrams slide deck",
    "url": "https://assets.tutomanthra.com/decks/physics/ch4-session1.pdf",
    "fileSizeBytes": 4512000,
    "fileMimeType": "application/pdf",
    "slideCount": 24,
    "isActiveDeck": true,
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created resource.
  - `404 Not Found`: Parent session does not exist (`SESSION_NOT_FOUND`).

#### `GET /api/v1/admin/sessions/:sessionId/resources`

- **Description**: List all resources under a session in deterministic order (`order` ascending, then `createdAt`).
- **Query Parameters**:
  - `resourceType`: Filter by type (`presentation`, `lesson_plan`, `external_link`, `attachment`)
  - `isActiveDeck`: Filter by active status (`true` | `false`)
- **Response**: `200 OK` with `{ resources: [...], total: N }`.

#### `GET /api/v1/admin/resources/:id`

- **Description**: Get individual resource details with populated session and chapter metadata.
- **Response**: `200 OK` with `{ resource: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/resources/:id`

- **Description**: Update resource metadata (title, description, url, fileSizeBytes, fileMimeType, slideCount, isActiveDeck, order).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated resource.

#### `PATCH /api/v1/admin/resources/:id/status`

- **Description**: Toggle resource active status (`isActiveDeck`).
- **Body**: `{ "isActiveDeck": false }`
- **Response**: `200 OK` with `{ resource }`.

#### `PATCH /api/v1/admin/sessions/:sessionId/resources/reorder`

- **Description**: Reorder resources within a session.
- **Validation**: Enforces that all IDs in `resourceIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "resourceIds": ["607f1f77bcf86cd799439011", "607f1f77bcf86cd799439012"]
  }
  ```
- **Response**: `200 OK` with newly ordered `{ resources: [...] }`.

#### `DELETE /api/v1/admin/resources/:id`

- **Description**: Delete a resource record safely (removes only database record without cascading deletion).
- **Response**: `200 OK` with `{ message: "Resource deleted successfully.", resource: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/resources`

- **Description**: View active resources for a published session.
- **Visibility & Security**:
  - Only returns resources if the session has `status === 'published'` and ancestor hierarchy is active.
  - Filters strictly to active resources (`isActiveDeck: true`).
  - Returns resources in deterministic order (`order` ascending).
  - Sanitizes internal admin metadata.
- **Responses**:
  - `200 OK`: `{ resources: [...] }`
  - `404 Not Found`: If session is unpublished or inactive (`SESSION_NOT_FOUND`).

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 8. Session Resource Management (`/api/v1/admin/sessions/:sessionId/resources` & `/api/v1/sessions/:sessionId/resources`)

### Supported Resource Types:

- `presentation`: Slidedecks, interactive decks
- `lesson_plan`: Teacher guides and syllabus breakdowns
- `external_link`: URLs to external interactive simulations, articles, or videos
- `attachment`: Documents, practice sheets, and rubrics

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/resources`

- **Description**: Create a teaching resource under a session (supports draft, published, and archived sessions).
- **Body**:
  ```json
  {
    "resourceType": "presentation",
    "title": "Concave vs Convex Mirrors Visual Deck",
    "description": "Interactive ray diagrams slide deck",
    "url": "https://assets.tutomanthra.com/decks/physics/ch4-session1.pdf",
    "fileSizeBytes": 4512000,
    "fileMimeType": "application/pdf",
    "slideCount": 24,
    "isActiveDeck": true,
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created resource.
  - `404 Not Found`: Parent session does not exist (`SESSION_NOT_FOUND`).

#### `GET /api/v1/admin/sessions/:sessionId/resources`

- **Description**: List all resources under a session in deterministic order (`order` ascending, then `createdAt`).
- **Query Parameters**:
  - `resourceType`: Filter by type (`presentation`, `lesson_plan`, `external_link`, `attachment`)
  - `isActiveDeck`: Filter by active status (`true` | `false`)
- **Response**: `200 OK` with `{ resources: [...], total: N }`.

#### `GET /api/v1/admin/resources/:id`

- **Description**: Get individual resource details with populated session and chapter metadata.
- **Response**: `200 OK` with `{ resource: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/resources/:id`

- **Description**: Update resource metadata (title, description, url, fileSizeBytes, fileMimeType, slideCount, isActiveDeck, order).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated resource.

#### `PATCH /api/v1/admin/resources/:id/status`

- **Description**: Toggle resource active status (`isActiveDeck`).
- **Body**: `{ "isActiveDeck": false }`
- **Response**: `200 OK` with `{ resource }`.

#### `PATCH /api/v1/admin/sessions/:sessionId/resources/reorder`

- **Description**: Reorder resources within a session.
- **Validation**: Enforces that all IDs in `resourceIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "resourceIds": ["607f1f77bcf86cd799439011", "607f1f77bcf86cd799439012"]
  }
  ```
- **Response**: `200 OK` with newly ordered `{ resources: [...] }`.

#### `DELETE /api/v1/admin/resources/:id`

- **Description**: Delete a resource record safely (removes only database record without cascading deletion).
- **Response**: `200 OK` with `{ message: "Resource deleted successfully.", resource: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/resources`

- **Description**: View active resources for a published session.
- **Visibility & Security**:
  - Only returns resources if the session has `status === 'published'` and ancestor hierarchy is active.
  - Filters strictly to active resources (`isActiveDeck: true`).
  - Returns resources in deterministic order (`order` ascending).
  - Sanitizes internal admin metadata.
- **Responses**:
  - `200 OK`: `{ resources: [...] }`
  - `404 Not Found`: If session is unpublished or inactive (`SESSION_NOT_FOUND`).

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 7. Session Management (`/api/v1/admin/sessions` & `/api/v1/chapters/:chapterId/sessions`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions`

- **Description**: Create a teaching session under a selected chapter.
- **Body**:
  ```json
  {
    "chapterId": "507f1f77bcf86cd799439011",
    "sessionNumber": 1,
    "title": "Introduction to Spherical Mirrors",
    "durationMinutes": 45,
    "difficulty": "Medium",
    "boardTarget": "CBSE Core",
    "audience": "Live Interactive",
    "status": "draft",
    "order": 1,
    "trajectoryPhases": [
      {
        "phaseNumber": 1,
        "timeRange": "00-10m",
        "durationMinutes": 10,
        "title": "Real-world Hook: Spoon Reflection",
        "type": "discussion",
        "description": "Observe concave and convex sides of a shiny stainless spoon.",
        "teacherCue": "Prompt students on how image changes when flipping the spoon."
      }
    ]
  }
  ```
- **Responses**:
  - `201 Created`: Returns created session with normalized trajectory phases.
  - `400 Bad Request`: Ancestor hierarchy inactive (`CHAPTER_INACTIVE`, `SUBJECT_INACTIVE`, `CLASS_INACTIVE`, or `BOARD_INACTIVE`).
  - `404 Not Found`: Parent chapter does not exist (`CHAPTER_NOT_FOUND`).
  - `409 Conflict`: Session number already exists in this chapter (`SESSION_NUMBER_EXISTS`).

#### `GET /api/v1/admin/sessions`

- **Description**: List sessions with pagination, keyword/numeric search, hierarchy filtering (`boardId`, `classId`, `subjectId`, `chapterId`), status filtering (`draft`, `in_review`, `published`, `archived`), difficulty filtering, and sorting (`sessionNumber`, `order`, `title`).
- **Response**: `200 OK` with `{ sessions: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/sessions/:id`

- **Description**: Get single session details by ID with populated chapter, subject, class, and board metadata.
- **Response**: `200 OK` with `{ session: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/sessions/:id`

- **Description**: Update session details and teaching trajectory phases (reordering, adding, removing phases).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated session or `409 Conflict` on duplicate session number within the chapter.

#### `PATCH /api/v1/admin/sessions/:id/status`

- **Description**: Update session publication status (`draft`, `in_review`, `published`, `archived`).
- **Body**: `{ "status": "published" }`
- **Response**: `200 OK` with `{ session }`.

#### `DELETE /api/v1/admin/sessions/:id`

- **Description**: Delete session if safe.
- **Business Protection**: **Blocked** if any dependent `SessionResource` records exist (`SESSION_HAS_DEPENDENT_RESOURCES`) or dependent `SessionGameAssignment` records exist (`SESSION_HAS_DEPENDENT_GAMES`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Session deleted successfully.", session: ... }`
  - `400 Bad Request`: When dependent resources or game assignments exist.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/chapters/:chapterId/sessions`

- **Description**: View published sessions belonging to an active chapter, subject, class, and board.
- **Visibility**: Only sessions with `status === 'published'` are returned. Draft, in_review, and archived sessions are hidden.
- **Responses**:
  - `200 OK`: `{ sessions: [...] }` sorted by session number and display order.
  - `404 Not Found`: If chapter or ancestor hierarchy is inactive or not found (`CHAPTER_NOT_FOUND`).

#### `GET /api/v1/sessions/:id`

- **Description**: View single published session details (returns 404 if session is not published or if any ancestor level is inactive).
- **Response**: `200 OK` with `{ session: ... }`.

---

## 8. Session Resource Management (`/api/v1/admin/sessions/:sessionId/resources` & `/api/v1/sessions/:sessionId/resources`)

### Supported Resource Types:

- `presentation`: Slidedecks, interactive decks
- `lesson_plan`: Teacher guides and syllabus breakdowns
- `external_link`: URLs to external interactive simulations, articles, or videos
- `attachment`: Documents, practice sheets, and rubrics

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/resources`

- **Description**: Create a teaching resource under a session (supports draft, published, and archived sessions).
- **Body**:
  ```json
  {
    "resourceType": "presentation",
    "title": "Concave vs Convex Mirrors Visual Deck",
    "description": "Interactive ray diagrams slide deck",
    "url": "https://assets.tutomanthra.com/decks/physics/ch4-session1.pdf",
    "fileSizeBytes": 4512000,
    "fileMimeType": "application/pdf",
    "slideCount": 24,
    "isActiveDeck": true,
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created resource.
  - `404 Not Found`: Parent session does not exist (`SESSION_NOT_FOUND`).

#### `GET /api/v1/admin/sessions/:sessionId/resources`

- **Description**: List all resources under a session in deterministic order (`order` ascending, then `createdAt`).
- **Query Parameters**:
  - `resourceType`: Filter by type (`presentation`, `lesson_plan`, `external_link`, `attachment`)
  - `isActiveDeck`: Filter by active status (`true` | `false`)
- **Response**: `200 OK` with `{ resources: [...], total: N }`.

#### `GET /api/v1/admin/resources/:id`

- **Description**: Get individual resource details with populated session and chapter metadata.
- **Response**: `200 OK` with `{ resource: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/resources/:id`

- **Description**: Update resource metadata (title, description, url, fileSizeBytes, fileMimeType, slideCount, isActiveDeck, order).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated resource.

#### `PATCH /api/v1/admin/resources/:id/status`

- **Description**: Toggle resource active status (`isActiveDeck`).
- **Body**: `{ "isActiveDeck": false }`
- **Response**: `200 OK` with `{ resource }`.

#### `PATCH /api/v1/admin/sessions/:sessionId/resources/reorder`

- **Description**: Reorder resources within a session.
- **Validation**: Enforces that all IDs in `resourceIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "resourceIds": ["607f1f77bcf86cd799439011", "607f1f77bcf86cd799439012"]
  }
  ```
- **Response**: `200 OK` with newly ordered `{ resources: [...] }`.

#### `DELETE /api/v1/admin/resources/:id`

- **Description**: Delete a resource record safely (removes only database record without cascading deletion).
- **Response**: `200 OK` with `{ message: "Resource deleted successfully.", resource: ... }`.

## 8. Session Resource Management (`/api/v1/admin/sessions/:sessionId/resources` & `/api/v1/sessions/:sessionId/resources`)

### Supported Resource Types:

- `presentation`: Slidedecks, interactive decks
- `lesson_plan`: Teacher guides and syllabus breakdowns
- `external_link`: URLs to external interactive simulations, articles, or videos
- `attachment`: Documents, practice sheets, and rubrics

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/resources`

- **Description**: Create a teaching resource under a session (supports draft, published, and archived sessions).
- **Body**:
  ```json
  {
    "resourceType": "presentation",
    "title": "Concave vs Convex Mirrors Visual Deck",
    "description": "Interactive ray diagrams slide deck",
    "url": "https://assets.tutomanthra.com/decks/physics/ch4-session1.pdf",
    "fileSizeBytes": 4512000,
    "fileMimeType": "application/pdf",
    "slideCount": 24,
    "isActiveDeck": true,
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created resource.
  - `404 Not Found`: Parent session does not exist (`SESSION_NOT_FOUND`).

#### `GET /api/v1/admin/sessions/:sessionId/resources`

- **Description**: List all resources under a session in deterministic order (`order` ascending, then `createdAt`).
- **Query Parameters**:
  - `resourceType`: Filter by type (`presentation`, `lesson_plan`, `external_link`, `attachment`)
  - `isActiveDeck`: Filter by active status (`true` | `false`)
- **Response**: `200 OK` with `{ resources: [...], total: N }`.

#### `GET /api/v1/admin/resources/:id`

- **Description**: Get individual resource details with populated session and chapter metadata.
- **Response**: `200 OK` with `{ resource: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/resources/:id`

- **Description**: Update resource metadata (title, description, url, fileSizeBytes, fileMimeType, slideCount, isActiveDeck, order).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated resource.

#### `PATCH /api/v1/admin/resources/:id/status`

- **Description**: Toggle resource active status (`isActiveDeck`).
- **Body**: `{ "isActiveDeck": false }`
- **Response**: `200 OK` with `{ resource }`.

#### `PATCH /api/v1/admin/sessions/:sessionId/resources/reorder`

- **Description**: Reorder resources within a session.
- **Validation**: Enforces that all IDs in `resourceIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "resourceIds": ["607f1f77bcf86cd799439011", "607f1f77bcf86cd799439012"]
  }
  ```
- **Response**: `200 OK` with newly ordered `{ resources: [...] }`.

#### `DELETE /api/v1/admin/resources/:id`

- **Description**: Delete a resource record safely (removes only database record without cascading deletion).
- **Response**: `200 OK` with `{ message: "Resource deleted successfully.", resource: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/resources`

- **Description**: View active resources for a published session.
- **Visibility & Security**:
  - Only returns resources if the session has `status === 'published'` and ancestor hierarchy is active.
  - Filters strictly to active resources (`isActiveDeck: true`).
  - Returns resources in deterministic order (`order` ascending).
  - Sanitizes internal admin metadata.
- **Responses**:
  - `200 OK`: `{ resources: [...] }`
  - `404 Not Found`: If session is unpublished or inactive (`SESSION_NOT_FOUND`).

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/resources`

- **Description**: View active resources for a published session.
- **Visibility & Security**:
  - Only returns resources if the session has `status === 'published'` and ancestor hierarchy is active.
  - Filters strictly to active resources (`isActiveDeck: true`).
  - Returns resources in deterministic order (`order` ascending).
  - Sanitizes internal admin metadata.
- **Responses**:
  - `200 OK`: `{ resources: [...] }`
  - `404 Not Found`: If session is unpublished or inactive (`SESSION_NOT_FOUND`).

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 6. Chapter Management (`/api/v1/admin/chapters` & `/api/v1/subjects/:subjectId/chapters`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/chapters`

- **Description**: Create a chapter under a selected subject.
- **Body**:
  ```json
  {
    "subjectId": "507f1f77bcf86cd799439011",
    "chapterNumber": 1,
    "title": "Real Numbers",
    "description": "Introduction to Euclid division lemma and rational numbers",
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created chapter.
  - `400 Bad Request`: Parent subject is inactive (`SUBJECT_INACTIVE`), parent class is inactive (`CLASS_INACTIVE`), or grandparent board is inactive (`BOARD_INACTIVE`).
  - `404 Not Found`: Parent subject does not exist (`SUBJECT_NOT_FOUND`).
  - `409 Conflict`: Chapter number already exists in this subject (`CHAPTER_NUMBER_EXISTS`).

#### `GET /api/v1/admin/chapters`

- **Description**: List chapters with pagination, search (by title or chapterNumber), board filter, class filter, subject filter, status filter, and sorting.
- **Query Parameters**:
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
  - `boardId`: Filter chapters under a specific board
  - `classId`: Filter chapters under a specific class
  - `subjectId`: Filter chapters under a specific subject
  - `status`: Filter by status (`active` | `inactive`)
  - `search`: Keyword search matching title or chapterNumber
  - `sortBy`: `'order'` (default), `'chapterNumber'`, or `'title'`
  - `sortOrder`: `'asc'` (default) or `'desc'`
- **Response**: `200 OK` with `{ chapters: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/chapters/:id`

- **Description**: Get single chapter details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ chapter: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/chapters/:id`

- **Description**: Update chapter details (chapterNumber, title, description, order, isActive).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated chapter or `409 Conflict` on duplicate chapterNumber within the subject.

#### `PATCH /api/v1/admin/chapters/:id/status`

- **Description**: Activate or deactivate a chapter. Deactivation preserves dependent sessions.
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ chapter }`.

#### `DELETE /api/v1/admin/chapters/:id`

- **Description**: Delete chapter if deletion is safe.
- **Business Protection**: **Blocked** if any dependent `Session` records exist for this chapter. Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Chapter deleted successfully.", chapter: ... }`
  - `400 Bad Request`: `{ "code": "CHAPTER_HAS_DEPENDENT_SESSIONS", "message": "Cannot delete chapter... It contains N dependent session(s)." }`

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/subjects/:subjectId/chapters`

- **Description**: View active chapters belonging to a specific active subject under active class and board.
- **Responses**:
  - `200 OK`: `{ chapters: [...] }` sorted by chapter number and display order.
  - `404 Not Found`: If subject, class, or board is inactive or not found (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/chapters/:id`

- **Description**: View single active chapter details (returns 404 if chapter, parent subject, class, or board is inactive).
- **Response**: `200 OK` with `{ chapter: ... }`.

---

## 7. Session Management (`/api/v1/admin/sessions` & `/api/v1/chapters/:chapterId/sessions`)

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions`

- **Description**: Create a teaching session under a selected chapter.
- **Body**:
  ```json
  {
    "chapterId": "507f1f77bcf86cd799439011",
    "sessionNumber": 1,
    "title": "Introduction to Spherical Mirrors",
    "durationMinutes": 45,
    "difficulty": "Medium",
    "boardTarget": "CBSE Core",
    "audience": "Live Interactive",
    "status": "draft",
    "order": 1,
    "trajectoryPhases": [
      {
        "phaseNumber": 1,
        "timeRange": "00-10m",
        "durationMinutes": 10,
        "title": "Real-world Hook: Spoon Reflection",
        "type": "discussion",
        "description": "Observe concave and convex sides of a shiny stainless spoon.",
        "teacherCue": "Prompt students on how image changes when flipping the spoon."
      }
    ]
  }
  ```
- **Responses**:
  - `201 Created`: Returns created session with normalized trajectory phases.
  - `400 Bad Request`: Ancestor hierarchy inactive (`CHAPTER_INACTIVE`, `SUBJECT_INACTIVE`, `CLASS_INACTIVE`, or `BOARD_INACTIVE`).
  - `404 Not Found`: Parent chapter does not exist (`CHAPTER_NOT_FOUND`).
  - `409 Conflict`: Session number already exists in this chapter (`SESSION_NUMBER_EXISTS`).

#### `GET /api/v1/admin/sessions`

- **Description**: List sessions with pagination, keyword/numeric search, hierarchy filtering (`boardId`, `classId`, `subjectId`, `chapterId`), status filtering (`draft`, `in_review`, `published`, `archived`), difficulty filtering, and sorting (`sessionNumber`, `order`, `title`).
- **Response**: `200 OK` with `{ sessions: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/sessions/:id`

- **Description**: Get single session details by ID with populated chapter, subject, class, and board metadata.
- **Response**: `200 OK` with `{ session: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/sessions/:id`

- **Description**: Update session details and teaching trajectory phases (reordering, adding, removing phases).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated session or `409 Conflict` on duplicate session number within the chapter.

#### `PATCH /api/v1/admin/sessions/:id/status`

- **Description**: Update session publication status (`draft`, `in_review`, `published`, `archived`).
- **Body**: `{ "status": "published" }`
- **Response**: `200 OK` with `{ session }`.

#### `DELETE /api/v1/admin/sessions/:id`

- **Description**: Delete session if safe.
- **Business Protection**: **Blocked** if any dependent `SessionResource` records exist (`SESSION_HAS_DEPENDENT_RESOURCES`) or dependent `SessionGameAssignment` records exist (`SESSION_HAS_DEPENDENT_GAMES`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Session deleted successfully.", session: ... }`
  - `400 Bad Request`: When dependent resources or game assignments exist.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/chapters/:chapterId/sessions`

- **Description**: View published sessions belonging to an active chapter, subject, class, and board.
- **Visibility**: Only sessions with `status === 'published'` are returned. Draft, in_review, and archived sessions are hidden.
- **Responses**:
  - `200 OK`: `{ sessions: [...] }` sorted by session number and display order.
  - `404 Not Found`: If chapter or ancestor hierarchy is inactive or not found (`CHAPTER_NOT_FOUND`).

#### `GET /api/v1/sessions/:id`

- **Description**: View single published session details (returns 404 if session is not published or if any ancestor level is inactive).
- **Response**: `200 OK` with `{ session: ... }`.

---

## 8. Session Resource Management (`/api/v1/admin/sessions/:sessionId/resources` & `/api/v1/sessions/:sessionId/resources`)

### Supported Resource Types:

- `presentation`: Slidedecks, interactive decks
- `lesson_plan`: Teacher guides and syllabus breakdowns
- `external_link`: URLs to external interactive simulations, articles, or videos
- `attachment`: Documents, practice sheets, and rubrics

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/resources`

- **Description**: Create a teaching resource under a session (supports draft, published, and archived sessions).
- **Body**:
  ```json
  {
    "resourceType": "presentation",
    "title": "Concave vs Convex Mirrors Visual Deck",
    "description": "Interactive ray diagrams slide deck",
    "url": "https://assets.tutomanthra.com/decks/physics/ch4-session1.pdf",
    "fileSizeBytes": 4512000,
    "fileMimeType": "application/pdf",
    "slideCount": 24,
    "isActiveDeck": true,
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created resource.
  - `404 Not Found`: Parent session does not exist (`SESSION_NOT_FOUND`).

#### `GET /api/v1/admin/sessions/:sessionId/resources`

- **Description**: List all resources under a session in deterministic order (`order` ascending, then `createdAt`).
- **Query Parameters**:
  - `resourceType`: Filter by type (`presentation`, `lesson_plan`, `external_link`, `attachment`)
  - `isActiveDeck`: Filter by active status (`true` | `false`)
- **Response**: `200 OK` with `{ resources: [...], total: N }`.

#### `GET /api/v1/admin/resources/:id`

- **Description**: Get individual resource details with populated session and chapter metadata.
- **Response**: `200 OK` with `{ resource: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/resources/:id`

- **Description**: Update resource metadata (title, description, url, fileSizeBytes, fileMimeType, slideCount, isActiveDeck, order).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated resource.

#### `PATCH /api/v1/admin/resources/:id/status`

- **Description**: Toggle resource active status (`isActiveDeck`).
- **Body**: `{ "isActiveDeck": false }`
- **Response**: `200 OK` with `{ resource }`.

#### `PATCH /api/v1/admin/sessions/:sessionId/resources/reorder`

- **Description**: Reorder resources within a session.
- **Validation**: Enforces that all IDs in `resourceIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "resourceIds": ["607f1f77bcf86cd799439011", "607f1f77bcf86cd799439012"]
  }
  ```
- **Response**: `200 OK` with newly ordered `{ resources: [...] }`.

#### `DELETE /api/v1/admin/resources/:id`

- **Description**: Delete a resource record safely (removes only database record without cascading deletion).
- **Response**: `200 OK` with `{ message: "Resource deleted successfully.", resource: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/resources`

- **Description**: View active resources for a published session.
- **Visibility & Security**:
  - Only returns resources if the session has `status === 'published'` and ancestor hierarchy is active.
  - Filters strictly to active resources (`isActiveDeck: true`).
  - Returns resources in deterministic order (`order` ascending).
  - Sanitizes internal admin metadata.
- **Responses**:
  - `200 OK`: `{ resources: [...] }`
  - `404 Not Found`: If session is unpublished or inactive (`SESSION_NOT_FOUND`).

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

### Supported Resource Types:

- `presentation`: Slidedecks, interactive decks
- `lesson_plan`: Teacher guides and syllabus breakdowns
- `external_link`: URLs to external interactive simulations, articles, or videos
- `attachment`: Documents, practice sheets, and rubrics

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/resources`

- **Description**: Create a teaching resource under a session (supports draft, published, and archived sessions).
- **Body**:
  ```json
  {
    "resourceType": "presentation",
    "title": "Concave vs Convex Mirrors Visual Deck",
    "description": "Interactive ray diagrams slide deck",
    "url": "https://assets.tutomanthra.com/decks/physics/ch4-session1.pdf",
    "fileSizeBytes": 4512000,
    "fileMimeType": "application/pdf",
    "slideCount": 24,
    "isActiveDeck": true,
    "order": 1
  }
  ```
- **Responses**:
  - `201 Created`: Returns created resource.
  - `404 Not Found`: Parent session does not exist (`SESSION_NOT_FOUND`).

#### `GET /api/v1/admin/sessions/:sessionId/resources`

- **Description**: List all resources under a session in deterministic order (`order` ascending, then `createdAt`).
- **Query Parameters**:
  - `resourceType`: Filter by type (`presentation`, `lesson_plan`, `external_link`, `attachment`)
  - `isActiveDeck`: Filter by active status (`true` | `false`)
- **Response**: `200 OK` with `{ resources: [...], total: N }`.

#### `GET /api/v1/admin/resources/:id`

- **Description**: Get individual resource details with populated session and chapter metadata.
- **Response**: `200 OK` with `{ resource: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/resources/:id`

- **Description**: Update resource metadata (title, description, url, fileSizeBytes, fileMimeType, slideCount, isActiveDeck, order).
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated resource.

#### `PATCH /api/v1/admin/resources/:id/status`

- **Description**: Toggle resource active status (`isActiveDeck`).
- **Body**: `{ "isActiveDeck": false }`
- **Response**: `200 OK` with `{ resource }`.

#### `PATCH /api/v1/admin/sessions/:sessionId/resources/reorder`

- **Description**: Reorder resources within a session.
- **Validation**: Enforces that all IDs in `resourceIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "resourceIds": ["607f1f77bcf86cd799439011", "607f1f77bcf86cd799439012"]
  }
  ```
- **Response**: `200 OK` with newly ordered `{ resources: [...] }`.

#### `DELETE /api/v1/admin/resources/:id`

- **Description**: Delete a resource record safely (removes only database record without cascading deletion).
- **Response**: `200 OK` with `{ message: "Resource deleted successfully.", resource: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/resources`

- **Description**: View active resources for a published session.
- **Visibility & Security**:
  - Only returns resources if the session has `status === 'published'` and ancestor hierarchy is active.
  - Filters strictly to active resources (`isActiveDeck: true`).
  - Returns resources in deterministic order (`order` ascending).
  - Sanitizes internal admin metadata.
- **Responses**:
  - `200 OK`: `{ resources: [...] }`
  - `404 Not Found`: If session is unpublished or inactive (`SESSION_NOT_FOUND`).

---

## 9. Game Library (`/api/v1/admin/games` & `/api/v1/games`)

### Supported Categories:

### Supported Categories:

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

- `subject`: Academic discipline-specific interactive games (requires active `subjectId`).
- `icebreaker`: Reusable warm-up / energizer games.

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

### Supported Modes:

- `individual`: Single-student interactive mode
- `teacher_vs_student`: Front-of-class interactive challenges
- `multiplayer`: Group / team classroom activities

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/games`

- **Description**: Create a reusable game in the Game Library.
- **Body**:
  ```json
  {
    "title": "Optics Ray Quest",
    "description": "Align laser paths through concave and convex lenses.",
    "category": "subject",
    "supportedModes": ["individual", "multiplayer"],
    "subjectId": "507f1f77bcf86cd799439011",
    "defaultDurationMinutes": 10,
    "xpMultiplier": 1.5,
    "config": {
      "gridSize": "5x5",
      "mirrorTypes": ["plane", "concave", "convex"],
      "levels": 5
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created game.
  - `400 Bad Request`: When `subjectId` is missing for subject games, or when parent class/board is inactive.
  - `404 Not Found`: Subject does not exist (`SUBJECT_NOT_FOUND`).

#### `GET /api/v1/admin/games`

- **Description**: List games with pagination, keyword search (title, description), filtering (`category`, `subjectId`, `supportedMode`, `status`), and sorting (`createdAt`, `title`, `category`).
- **Response**: `200 OK` with `{ games: [...], pagination: { page, limit, total, totalPages } }`.

#### `GET /api/v1/admin/games/:id`

- **Description**: Get single game details by ID with populated subject, class, and board metadata.
- **Response**: `200 OK` with `{ game: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/games/:id`

- **Description**: Update game metadata and configuration. Preserves existing `config` if omitted from payload.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated game.

#### `PATCH /api/v1/admin/games/:id/status`

- **Description**: Toggle game active status (`isActive`).
- **Body**: `{ "isActive": false }`
- **Response**: `200 OK` with `{ game }`.

#### `DELETE /api/v1/admin/games/:id`

- **Description**: Delete game safely.
- **Business Protection**: **Blocked** if any session assignments exist in `SessionGameAssignmentModel` (`GAME_HAS_SESSION_ASSIGNMENTS`). Never cascade deletes.
- **Responses**:
  - `200 OK`: `{ message: "Game deleted successfully.", game: ... }`
  - `400 Bad Request`: If game has assigned sessions.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/games`

- **Description**: Browse active games in the library.
- **Visibility & Security**: Filters strictly to active games (`isActive: true`).
- **Query Parameters**:
  - `category`: Filter by category (`subject` | `icebreaker`)
  - `subjectId`: Filter by subject
  - `supportedMode`: Filter by supported mode (`individual` | `teacher_vs_student` | `multiplayer`)
- **Response**: `200 OK` with `{ games: [...] }` (sorted by title).

#### `GET /api/v1/games/:id`

- **Description**: View single active game details.
- **Response**: `200 OK` with `{ id, title, description, category, supportedModes, subjectId, defaultDurationMinutes, xpMultiplier, config }`.

---

## 10. Session–Game Assignments (`/api/v1/admin/sessions/:sessionId/games` & `/api/v1/sessions/:sessionId/games`)

### Purpose:

### Purpose:

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

Links reusable games from the Game Library to individual teaching sessions. Enables configuring optional `overrideConfig` and associating games with specific `phaseNumber` trajectory phases.

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

### Admin Endpoints (`requireRole(['admin'])`, CSRF enforced on writes):

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

#### `POST /api/v1/admin/sessions/:sessionId/games`

- **Description**: Assign a game to a session.
- **Rules & Validations**:
  - Requires session existence and active ancestor hierarchy (chapter, subject, class, board).
  - Requires active game.
  - For `subject` games, verifies that the game's subject matches the session's subject (`GAME_SUBJECT_MISMATCH`).
  - Icebreaker games can be assigned to any session.
  - If `phaseNumber` is provided, verifies that it matches an existing trajectory phase.
  - Enforces compound uniqueness on `{ sessionId, gameId }` (`GAME_ALREADY_ASSIGNED`).
- **Body**:
  ```json
  {
    "gameId": "607f1f77bcf86cd799439011",
    "phaseNumber": 2,
    "order": 1,
    "overrideConfig": {
      "timeLimitSeconds": 180,
      "difficultyMultiplier": 1.2
    }
  }
  ```
- **Responses**:
  - `201 Created`: Returns created assignment populated with game metadata.
  - `400 Bad Request`: If game/session hierarchy is inactive, subject mismatches, or phase number is invalid.
  - `404 Not Found`: Session or Game not found.
  - `409 Conflict`: Game is already assigned to this session (`GAME_ALREADY_ASSIGNED`).

#### `GET /api/v1/admin/sessions/:sessionId/games`

- **Description**: List all games assigned to a session in display order (`order` ascending).
- **Response**: `200 OK` with `{ assignments: [...], total: N }` including populated game details and computed `effectiveConfig`.

#### `GET /api/v1/admin/game-assignments/:id`

- **Description**: Get individual assignment details by ID with populated game and session details.
- **Response**: `200 OK` with `{ assignment: ... }` or `404 Not Found`.

#### `PATCH /api/v1/admin/game-assignments/:id`

- **Description**: Update assignment details (`phaseNumber`, `order`, `overrideConfig`). Preserves existing `overrideConfig` when omitted.
- **Body**: Non-empty object with fields to update.
- **Response**: `200 OK` with updated assignment.

#### `PATCH /api/v1/admin/sessions/:sessionId/games/reorder`

- **Description**: Reorder all game assignments within a session.
- **Validation**: Enforces that all IDs in `assignmentIds` belong strictly to `:sessionId`.
- **Body**:
  ```json
  {
    "assignmentIds": ["607f1f77bcf86cd799439021", "607f1f77bcf86cd799439022"]
  }
  ```
- **Response**: `200 OK` with `{ assignments: [...] }`.

#### `DELETE /api/v1/admin/game-assignments/:id`

- **Description**: Remove a game assignment from a session.
- **Safety**: Deletes only the assignment record; never deletes the underlying Game.
- **Response**: `200 OK` with `{ message: "Game assignment removed from session successfully.", assignment: ... }`.

---

### Teacher Endpoints (`requireRole(['teacher', 'admin'])`):

#### `GET /api/v1/sessions/:sessionId/games`

- **Description**: View game assignments for a published session.
- **Visibility & Security**:
  - Requires session `status === 'published'` and complete ancestor hierarchy to be active.
  - Filters strictly to assignments where the referenced Game is active (`isActive: true`).
  - Computes `effectiveConfig` (merging base game `config` with assignment `overrideConfig`) dynamically without mutating stored documents.
  - Excludes internal administrative metadata.
- **Response**: `200 OK` with `{ games: [...] }` sorted by order.

---

## 11. Live Classroom Foundation (`/api/v1/classrooms` & Socket.IO)

### Overview:

### Overview:

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

Live classrooms establish real-time classroom sessions between teachers and students. Students join using an unguessable join token without requiring user accounts.

### Classroom Lifecycle States:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### Classroom Lifecycle States:

### REST Endpoints:

- `waiting`: Classroom initialized by teacher; students can join and wait.
- `active`: Class in progress; teaching and activities live.
- `paused`: Class paused by teacher.
- `completed`: Classroom session ended.

### REST Endpoints:

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |

#### Teacher Endpoints (`requireRole(['teacher', 'admin'])`, CSRF enforced on writes):

- `POST /api/v1/classrooms`: Create a new live classroom for a published session.
  - Body: `{ "sessionId": "..." }`
  - Response: `201 Created` with `{ classroom, joinToken }`. (Stores `joinTokenHash` in database, returning raw token once to creator).
- `GET /api/v1/classrooms/:id`: View classroom details, status, and participant count. Enforces creator ownership (or admin oversight).
- `POST /api/v1/classrooms/:id/start`: Transition from `waiting` to `active`.
- `POST /api/v1/classrooms/:id/pause`: Transition from `active` to `paused`.
- `POST /api/v1/classrooms/:id/resume`: Transition from `paused` to `active`.
- `POST /api/v1/classrooms/:id/end`: Transition to `completed`.
- `GET /api/v1/classrooms/:id/participants`: View full participant list with presence states.

#### Student Endpoints (Public, Protected by Rate Limiting):

- `POST /api/v1/classrooms/join`:
  - Body: `{ "joinToken": "...", "displayName": "Alex" }`
  - Validates and normalizes display name.
  - Response: `200 OK` with `{ classroomId, participantId, participantToken, status, classroomStatus }`.
- `POST /api/v1/classrooms/reconnect`:
  - Body: `{ "participantToken": "..." }`
  - Restores participant session upon temporary disconnection or page reload.
  - Response: `200 OK` with `{ classroomId, participantId, displayName, status, classroomStatus }`.

---

### Real-Time Socket.IO Protocol:

#### Connection & Handshake Authentication:

- Teacher connects passing `{ auth: { token: "<jwt_token>" } }`.
- Student connects passing `{ auth: { participantToken: "<participant_token>" } }`.

#### Socket Events:

| Event Name            | Direction        | Payload                                                    | Role    | Description                                  |
| --------------------- | ---------------- | ---------------------------------------------------------- | ------- | -------------------------------------------- |
| `teacher:join`        | Client -> Server | `{ classroomId }`                                          | Teacher | Teacher enters the live classroom room       |
| `classroom:start`     | Client -> Server | `{ classroomId }`                                          | Teacher | Starts the classroom                         |
| `classroom:pause`     | Client -> Server | `{ classroomId }`                                          | Teacher | Pauses the classroom                         |
| `classroom:resume`    | Client -> Server | `{ classroomId }`                                          | Teacher | Resumes the classroom                        |
| `classroom:end`       | Client -> Server | `{ classroomId }`                                          | Teacher | Ends the classroom session                   |
| `student:sync`        | Client -> Server | `{}`                                                       | Student | Syncs classroom state upon connection        |
| `classroom:state`     | Server -> Room   | `{ classroomId, status, startedAt?, pausedAt?, endedAt? }` | All     | Broadcasts classroom lifecycle state changes |
| `participants:update` | Server -> Room   | `{ classroomId, participants: [...], connectedCount }`     | All     | Server-authoritative live presence list      |
