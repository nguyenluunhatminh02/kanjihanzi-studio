-- CreateIndex: guest session lookup by token (primary auth path for guests)
CREATE INDEX IF NOT EXISTS "sentence_practice_sessions_guest_token_idx" ON "sentence_practice_sessions"("guest_token");

-- CreateIndex: lesson-scoped attempt queries
CREATE INDEX IF NOT EXISTS "writing_attempts_lesson_id_idx" ON "writing_attempts"("lesson_id");

-- CreateIndex: cursor pagination tiebreaker (user_id, created_at DESC, id DESC)
CREATE INDEX IF NOT EXISTS "writing_attempts_user_id_created_at_id_idx" ON "writing_attempts"("user_id", "created_at" DESC, "id" DESC);

-- CreateIndex: review due-list query without join
CREATE INDEX IF NOT EXISTS "review_schedules_user_id_next_review_at_idx" ON "review_schedules"("user_id", "next_review_at");

-- CreateIndex: dataset source uniqueness (concurrent seed safety)
CREATE UNIQUE INDEX IF NOT EXISTS "dataset_sources_name_version_key" ON "dataset_sources"("name", "version");

-- CreateIndex: prevent duplicate enrollments per user/track/level
CREATE UNIQUE INDEX IF NOT EXISTS "user_enrollments_user_id_track_id_level_id_key" ON "user_enrollments"("user_id", "track_id", "level_id");
