# Admin List/Detail Endpoints Implementation

## Summary

Successfully implemented all missing admin list and detail endpoints for the KanjiHanzi Studio CMS (PRD sections 29.1, 29.3, 20.10).

## Changes Made

### 1. Database Schema Update

**File**: `packages/db/prisma/schema.prisma`

- Added `status` column to the `Character` model with `ContentStatus` enum (DRAFT, PUBLISHED, ARCHIVED)
- Default value: `DRAFT`
- Migration created and applied successfully

### 2. New DTOs Created

All DTOs include proper validation decorators and Swagger documentation:

- `apps/api/src/modules/admin/dto/list-admin-characters.query.ts`
  - Filters: language, scriptVariant, status, q (search)
  - Pagination: limit, cursor

- `apps/api/src/modules/admin/dto/list-admin-lessons.query.ts`
  - Filters: levelId, trackId, status, q (search)
  - Pagination: limit, cursor

- `apps/api/src/modules/admin/dto/list-admin-stroke-data.query.ts`
  - Filters: status (pipeline status), scriptVariant, q (search)
  - Pagination: limit, cursor

- `apps/api/src/modules/admin/dto/list-admin-users.query.ts`
  - Filters: role, status, q (search over email/displayName)
  - Pagination: limit, cursor

- `apps/api/src/modules/admin/dto/update-admin-user.dto.ts`
  - Fields: role, status

### 3. Admin Service Methods

**File**: `apps/api/src/modules/admin/admin.service.ts`

Added the following methods:

- `listCharacters(query)` - Cursor-paginated character list with search and filters
- `getCharacterDetail(characterId)` - Full character detail for edit forms
- `listLessons(query)` - Cursor-paginated lesson list with search and filters
- `getLessonDetail(lessonId)` - Lesson detail with ordered characters
- `listStrokeData(query)` - Cursor-paginated stroke-data pipeline list
- `listUsers(query)` - Cursor-paginated user account list
- `updateUser(adminUserId, userId, dto)` - Update user role/status with audit logging

All list methods implement:

- Keyset cursor pagination for stable ordering
- Configurable page size (default 20, max 100)
- Flexible filtering with AND logic
- Case-insensitive search where applicable

### 4. Admin Controller Endpoints

**File**: `apps/api/src/modules/admin/admin.controller.ts`

Added the following endpoints (all protected by `AdminGuard`):

#### Characters

- `GET /admin/characters` - List characters with filters
- `GET /admin/characters/:id` - Get character detail

#### Lessons

- `GET /admin/lessons` - List lessons with filters
- `GET /admin/lessons/:id` - Get lesson detail

#### Stroke Data

- `GET /admin/stroke-data` - List stroke datasets with pipeline status filter

#### Users

- `GET /admin/users` - List user accounts with filters
- `PATCH /admin/users/:id` - Update user role/status (with audit logging)

### 5. Type Definitions

**File**: `apps/api/src/modules/admin/admin.types.ts`

Added comprehensive type definitions:

- `AdminCharacterSummary` - Character list row
- `AdminCharacterDetail` - Full character detail for edit forms
- `AdminLessonSummary` - Lesson list row
- `AdminLessonDetail` - Lesson detail with characters
- `AdminStrokeDataSetSummary` - Stroke data pipeline row
- `AdminUserSummary` - User account list row
- `AdminUserStatus` - Account lifecycle status type

Updated `AdminAuditAction` to include `'USER_UPDATE'`.

## Implementation Details

### Cursor Pagination

All list endpoints use keyset cursor pagination with base64url-encoded JSON cursors:

- **Characters**: Ordered by (languageCode, unicodeSequence, id)
- **Lessons**: Ordered by (levelId, sortOrder, id)
- **Stroke Data**: Ordered by (createdAt DESC, id DESC)
- **Users**: Ordered by (createdAt DESC, id DESC)

### Status Mapping

The stroke-data pipeline status mapping:

| Pipeline Status           | Quality Status |
| ------------------------- | -------------- |
| DRAFT/IMPORTED/VALIDATING | UNVERIFIED     |
| REVIEWED                  | REVIEWED       |
| PUBLISHED                 | VERIFIED       |
| REJECTED                  | REJECTED       |
| SUPERSEDED                | REVIEWED       |

### Audit Logging

The `PATCH /admin/users/:id` endpoint records audit logs with:

- Action: `USER_UPDATE`
- Entity ID: User UUID
- Payload: Changed fields

All mutations are wrapped in database transactions to ensure atomicity.

## Testing

The implementation:

- ✅ Passes TypeScript type checking
- ✅ Builds successfully
- ✅ Database migration applied
- ✅ Follows existing code patterns and conventions
- ✅ Matches shared package contracts
- ✅ Compatible with web UI hooks (`useAdmin.ts`)

## API Contract Compliance

All endpoints match the contracts defined in:

- `packages/shared/src/api/admin.ts`
- `apps/web/src/lib/api/hooks/useAdmin.ts`

Response shapes include:

- `ApiSuccess<T>` for single resources
- `PaginatedApiSuccess<T>` for lists with `data` array and `page` metadata
- ISO-8601 UTC timestamps
- UUID identifiers
- Proper error handling (404, 400, 409)

## Next Steps

The admin CMS now has full CRUD capabilities:

1. Character management (list, create, read, update)
2. Lesson management (list, create, read, update)
3. Stroke data pipeline (list, import, validate, publish)
4. User account management (list, update role/status)
5. Audit log viewing (existing)

The web UI can now consume these endpoints to provide a complete admin experience.
