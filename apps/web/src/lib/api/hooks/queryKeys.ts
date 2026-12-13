/**
 * TanStack Query keys factory for consistent cache management.
 * Hierarchical structure allows selective invalidation.
 *
 * Filter parameters accept `object` so any query interface can be passed
 * without requiring an index signature.
 */

export const queryKeys = {
  auth: {
    all: ['auth'] as const,
    me: () => [...queryKeys.auth.all, 'me'] as const,
  },
  tracks: {
    all: ['tracks'] as const,
    lists: () => [...queryKeys.tracks.all, 'list'] as const,
    list: (filters?: object) =>
      [...queryKeys.tracks.lists(), filters] as const,
    details: () => [...queryKeys.tracks.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.tracks.details(), id] as const,
  },
  levels: {
    all: ['levels'] as const,
    lists: () => [...queryKeys.levels.all, 'list'] as const,
    list: (trackId: string, filters?: object) =>
      [...queryKeys.levels.lists(), trackId, filters] as const,
  },
  lessons: {
    all: ['lessons'] as const,
    lists: () => [...queryKeys.lessons.all, 'list'] as const,
    list: (levelId: string, filters?: object) =>
      [...queryKeys.lessons.lists(), levelId, filters] as const,
    details: () => [...queryKeys.lessons.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.lessons.details(), id] as const,
  },
  characters: {
    all: ['characters'] as const,
    lists: () => [...queryKeys.characters.all, 'list'] as const,
    list: (filters?: object) =>
      [...queryKeys.characters.lists(), filters] as const,
    infiniteLists: () => [...queryKeys.characters.all, 'infinite'] as const,
    infiniteList: (filters?: object) =>
      [...queryKeys.characters.infiniteLists(), filters] as const,
    details: () => [...queryKeys.characters.all, 'detail'] as const,
    detail: (id: string) => [...queryKeys.characters.details(), id] as const,
    strokeData: (characterId: string) =>
      [...queryKeys.characters.detail(characterId), 'strokeData'] as const,
  },
  progress: {
    all: ['progress'] as const,
    summary: () => [...queryKeys.progress.all, 'summary'] as const,
    characters: (filters?: object) =>
      [...queryKeys.progress.all, 'characters', filters] as const,
    lessons: () => [...queryKeys.progress.all, 'lessons'] as const,
    tracks: (trackId: string) =>
      [...queryKeys.progress.all, 'tracks', trackId] as const,
  },
  review: {
    all: ['review'] as const,
    due: (filters?: object) =>
      [...queryKeys.review.all, 'due', filters] as const,
    stats: () => [...queryKeys.review.all, 'stats'] as const,
  },
  practice: {
    all: ['practice'] as const,
    attempts: (filters?: object) =>
      [...queryKeys.practice.all, 'attempts', filters] as const,
    attemptDetail: (id: string) =>
      [...queryKeys.practice.all, 'attempt', id] as const,
    characterHistory: (characterId: string) =>
      [...queryKeys.practice.all, 'characterHistory', characterId] as const,
  },
  admin: {
    all: ['admin'] as const,
    characters: () => [...queryKeys.admin.all, 'characters'] as const,
    characterList: (filters?: object) =>
      [...queryKeys.admin.characters(), 'list', filters] as const,
    characterDetail: (id: string) =>
      [...queryKeys.admin.characters(), 'detail', id] as const,
    lessons: () => [...queryKeys.admin.all, 'lessons'] as const,
    lessonList: (filters?: object) =>
      [...queryKeys.admin.lessons(), 'list', filters] as const,
    lessonDetail: (id: string) =>
      [...queryKeys.admin.lessons(), 'detail', id] as const,
    strokeData: () => [...queryKeys.admin.all, 'strokeData'] as const,
    strokeDataList: (filters?: object) =>
      [...queryKeys.admin.strokeData(), 'list', filters] as const,
    users: () => [...queryKeys.admin.all, 'users'] as const,
    userList: (filters?: object) =>
      [...queryKeys.admin.users(), 'list', filters] as const,
    analytics: () => [...queryKeys.admin.all, 'analytics'] as const,
    analyticsSummary: (filters?: object) =>
      [...queryKeys.admin.analytics(), 'summary', filters] as const,
    audit: () => [...queryKeys.admin.all, 'audit'] as const,
    auditList: (filters?: object) =>
      [...queryKeys.admin.audit(), 'list', filters] as const,
  },
} as const;
