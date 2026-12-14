-- CreateIndex: guest session lookup by token (primary auth path for guests)
CREATE INDEX IF NOT EXISTS "sentence_practice_sessions_guestToken_idx" ON "sentence_practice_sessions"("guestToken");

-- CreateIndex: lesson-scoped attempt queries
CREATE INDEX IF NOT EXISTS "writing_attempts_lessonId_idx" ON "writing_attempts"("lessonId");

-- CreateIndex: cursor pagination tiebreaker (userId, createdAt DESC, id DESC)
CREATE INDEX IF NOT EXISTS "writing_attempts_userId_createdAt_id_idx" ON "writing_attempts"("userId", "createdAt" DESC, "id" DESC);

-- CreateIndex: review due-list query without join
CREATE INDEX IF NOT EXISTS "review_schedules_userId_nextReviewAt_idx" ON "review_schedules"("userId", "nextReviewAt");

-- CreateIndex: dataset source uniqueness (concurrent seed safety)
CREATE UNIQUE INDEX IF NOT EXISTS "dataset_sources_name_version_key" ON "dataset_sources"("name", "version");

-- CreateIndex: prevent duplicate enrollments per user/track/level
CREATE UNIQUE INDEX IF NOT EXISTS "user_enrollments_userId_trackId_levelId_key" ON "user_enrollments"("userId", "trackId", "levelId");
