-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "ScriptVariant" AS ENUM ('JAPANESE_KANJI', 'CHINESE_SIMPLIFIED', 'CHINESE_TRADITIONAL');

-- CreateEnum
CREATE TYPE "ReadingType" AS ENUM ('ONYOMI', 'KUNYOMI', 'PINYIN', 'ZHUYIN', 'OTHER');

-- CreateEnum
CREATE TYPE "QualityStatus" AS ENUM ('UNVERIFIED', 'REVIEWED', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PracticeMode" AS ENUM ('TRACE', 'FREEHAND', 'REVIEW');

-- CreateEnum
CREATE TYPE "PracticeResult" AS ENUM ('PASSED', 'NEEDS_IMPROVEMENT', 'INCOMPLETE');

-- CreateEnum
CREATE TYPE "ProgressStatus" AS ENUM ('NEW', 'LEARNING', 'REVIEW', 'MASTERED');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "display_name" VARCHAR(100) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "preferred_language" VARCHAR(10),
    "preferred_script_variant" "ScriptVariant",
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "languages" (
    "id" UUID NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "name" VARCHAR(100) NOT NULL,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_tracks" (
    "id" UUID NOT NULL,
    "language_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "curriculum_version" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',

    CONSTRAINT "learning_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_levels" (
    "id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "description" TEXT,

    CONSTRAINT "learning_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" UUID NOT NULL,
    "level_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL,
    "estimated_minutes" INTEGER NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_lesson_completions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "completed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_lesson_completions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "characters" (
    "id" UUID NOT NULL,
    "glyph" TEXT NOT NULL,
    "unicode_sequence" VARCHAR(255) NOT NULL,
    "language_code" VARCHAR(10) NOT NULL,
    "script_variant" "ScriptVariant" NOT NULL,
    "meaning_summary" TEXT NOT NULL,
    "radical" VARCHAR(255),
    "stroke_count" INTEGER NOT NULL,
    "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
    "vocabulary" JSONB NOT NULL DEFAULT '[]',
    "sentences" JSONB,
    "mnemonic" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "character_readings" (
    "id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "reading_type" "ReadingType" NOT NULL,
    "reading" VARCHAR(255) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "notes" TEXT,

    CONSTRAINT "character_readings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "character_meanings" (
    "id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "meaning" TEXT NOT NULL,
    "language" VARCHAR(10) NOT NULL,
    "sort_order" INTEGER NOT NULL,

    CONSTRAINT "character_meanings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dataset_sources" (
    "id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "source_url" TEXT NOT NULL,
    "license_name" VARCHAR(200) NOT NULL,
    "license_url" TEXT NOT NULL,
    "copyright_notice" TEXT NOT NULL,
    "version" VARCHAR(50) NOT NULL,
    "imported_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dataset_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "character_stroke_sets" (
    "id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "writing_standard" VARCHAR(100) NOT NULL,
    "dataset_version" VARCHAR(50) NOT NULL,
    "stroke_count" INTEGER NOT NULL,
    "coordinate_system" JSONB NOT NULL,
    "strokes" JSONB NOT NULL DEFAULT '[]',
    "asset_key" TEXT NOT NULL,
    "checksum" VARCHAR(255) NOT NULL,
    "direction_verified" BOOLEAN NOT NULL,
    "quality_status" "QualityStatus" NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "character_stroke_sets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lesson_characters" (
    "id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "lesson_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_enrollments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "level_id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_accessed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "user_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_character_progress" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "status" "ProgressStatus" NOT NULL DEFAULT 'NEW',
    "practice_count" INTEGER NOT NULL DEFAULT 0,
    "successful_count" INTEGER NOT NULL DEFAULT 0,
    "mastery_score" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "last_practiced_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "user_character_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "writing_attempts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "lesson_id" UUID,
    "attempt_mode" "PracticeMode" NOT NULL,
    "dataset_version" VARCHAR(50) NOT NULL,
    "algorithm_version" VARCHAR(50) NOT NULL,
    "total_strokes" INTEGER NOT NULL,
    "passed_strokes" INTEGER NOT NULL,
    "mistake_count" INTEGER NOT NULL,
    "overall_score" DECIMAL(5,2) NOT NULL,
    "result" "PracticeResult" NOT NULL,
    "duration_ms" INTEGER NOT NULL,
    "idempotency_key" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "writing_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "writing_attempt_strokes" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "stroke_index" INTEGER NOT NULL,
    "score" DECIMAL(5,2) NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "error_codes" JSONB NOT NULL,
    "metrics" JSONB NOT NULL,

    CONSTRAINT "writing_attempt_strokes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_schedules" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "next_review_at" TIMESTAMPTZ NOT NULL,
    "interval_days" INTEGER NOT NULL,
    "ease_factor" DECIMAL(4,2) NOT NULL DEFAULT 2.50,
    "repetition_count" INTEGER NOT NULL DEFAULT 0,
    "lapse_count" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "review_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "curriculum_character_mappings" (
    "id" UUID NOT NULL,
    "character_id" UUID NOT NULL,
    "track_id" UUID NOT NULL,
    "level_id" UUID NOT NULL,
    "curriculum_version" VARCHAR(50) NOT NULL,
    "classification" VARCHAR(50) NOT NULL,

    CONSTRAINT "curriculum_character_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "progress_sync_records" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "record_id" VARCHAR(128) NOT NULL,
    "batch_id" UUID NOT NULL,
    "synced_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "progress_sync_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_events" (
    "id" UUID NOT NULL,
    "event_name" VARCHAR(64) NOT NULL,
    "anonymous_id" VARCHAR(128),
    "user_id" UUID,
    "properties" JSONB NOT NULL DEFAULT '{}',
    "occurred_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_audit_logs" (
    "id" UUID NOT NULL,
    "admin_user_id" UUID NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "entity_id" VARCHAR(100) NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sentence_practice_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "guest_token" TEXT,
    "original_text" TEXT NOT NULL,
    "normalized_text" TEXT NOT NULL,
    "language" VARCHAR(10) NOT NULL,
    "script_variant" VARCHAR(40) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'READY',
    "expires_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sentence_practice_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sentence_practice_characters" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "character_id" UUID,
    "character" VARCHAR(16) NOT NULL,
    "position" INTEGER NOT NULL,
    "token_index" INTEGER,
    "practice_status" VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
    "stroke_data_status" VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN',

    CONSTRAINT "sentence_practice_characters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sentence_practice_attempts" (
    "id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "sentence_character_id" UUID NOT NULL,
    "character_id" UUID,
    "writing_attempt_id" UUID,
    "completed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sentence_practice_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "languages_code_key" ON "languages"("code");

-- CreateIndex
CREATE INDEX "learning_tracks_language_id_idx" ON "learning_tracks"("language_id");

-- CreateIndex
CREATE UNIQUE INDEX "learning_tracks_language_id_code_key" ON "learning_tracks"("language_id", "code");

-- CreateIndex
CREATE INDEX "learning_levels_track_id_idx" ON "learning_levels"("track_id");

-- CreateIndex
CREATE UNIQUE INDEX "learning_levels_track_id_code_key" ON "learning_levels"("track_id", "code");

-- CreateIndex
CREATE INDEX "lessons_level_id_sort_order_idx" ON "lessons"("level_id", "sort_order");

-- CreateIndex
CREATE INDEX "user_lesson_completions_user_id_idx" ON "user_lesson_completions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_lesson_completions_user_id_lesson_id_key" ON "user_lesson_completions"("user_id", "lesson_id");

-- CreateIndex
CREATE INDEX "characters_language_code_script_variant_idx" ON "characters"("language_code", "script_variant");

-- CreateIndex
CREATE UNIQUE INDEX "characters_language_code_script_variant_unicode_sequence_key" ON "characters"("language_code", "script_variant", "unicode_sequence");

-- CreateIndex
CREATE INDEX "character_readings_character_id_reading_type_idx" ON "character_readings"("character_id", "reading_type");

-- CreateIndex
CREATE INDEX "character_meanings_character_id_idx" ON "character_meanings"("character_id");

-- CreateIndex
CREATE INDEX "character_stroke_sets_character_id_dataset_version_idx" ON "character_stroke_sets"("character_id", "dataset_version");

-- CreateIndex
CREATE INDEX "character_stroke_sets_quality_status_idx" ON "character_stroke_sets"("quality_status");

-- CreateIndex
CREATE INDEX "lesson_characters_lesson_id_sort_order_idx" ON "lesson_characters"("lesson_id", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "lesson_characters_lesson_id_character_id_key" ON "lesson_characters"("lesson_id", "character_id");

-- CreateIndex
CREATE INDEX "user_enrollments_user_id_track_id_idx" ON "user_enrollments"("user_id", "track_id");

-- CreateIndex
CREATE INDEX "user_character_progress_status_idx" ON "user_character_progress"("status");

-- CreateIndex
CREATE UNIQUE INDEX "user_character_progress_user_id_character_id_key" ON "user_character_progress"("user_id", "character_id");

-- CreateIndex
CREATE INDEX "writing_attempts_user_id_created_at_idx" ON "writing_attempts"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "writing_attempts_character_id_created_at_idx" ON "writing_attempts"("character_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "writing_attempts_user_id_idempotency_key_key" ON "writing_attempts"("user_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "writing_attempt_strokes_attempt_id_stroke_index_key" ON "writing_attempt_strokes"("attempt_id", "stroke_index");

-- CreateIndex
CREATE INDEX "review_schedules_user_id_next_review_at_idx" ON "review_schedules"("user_id", "next_review_at");

-- CreateIndex
CREATE UNIQUE INDEX "review_schedules_user_id_character_id_key" ON "review_schedules"("user_id", "character_id");

-- CreateIndex
CREATE INDEX "curriculum_character_mappings_track_id_level_id_character_i_idx" ON "curriculum_character_mappings"("track_id", "level_id", "character_id");

-- CreateIndex
CREATE UNIQUE INDEX "curriculum_character_mappings_character_id_track_id_level_i_key" ON "curriculum_character_mappings"("character_id", "track_id", "level_id", "curriculum_version");

-- CreateIndex
CREATE INDEX "progress_sync_records_user_id_synced_at_idx" ON "progress_sync_records"("user_id", "synced_at");

-- CreateIndex
CREATE UNIQUE INDEX "progress_sync_records_user_id_record_id_key" ON "progress_sync_records"("user_id", "record_id");

-- CreateIndex
CREATE INDEX "analytics_events_event_name_occurred_at_idx" ON "analytics_events"("event_name", "occurred_at");

-- CreateIndex
CREATE INDEX "analytics_events_occurred_at_idx" ON "analytics_events"("occurred_at");

-- CreateIndex
CREATE INDEX "analytics_events_anonymous_id_idx" ON "analytics_events"("anonymous_id");

-- CreateIndex
CREATE INDEX "admin_audit_logs_admin_user_id_idx" ON "admin_audit_logs"("admin_user_id");

-- CreateIndex
CREATE INDEX "admin_audit_logs_entity_id_idx" ON "admin_audit_logs"("entity_id");

-- CreateIndex
CREATE INDEX "admin_audit_logs_action_idx" ON "admin_audit_logs"("action");

-- CreateIndex
CREATE INDEX "admin_audit_logs_created_at_idx" ON "admin_audit_logs"("created_at" DESC);

-- CreateIndex
CREATE INDEX "sentence_practice_sessions_user_id_created_at_idx" ON "sentence_practice_sessions"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "sentence_practice_sessions_status_idx" ON "sentence_practice_sessions"("status");

-- CreateIndex
CREATE INDEX "sentence_practice_sessions_expires_at_idx" ON "sentence_practice_sessions"("expires_at");

-- CreateIndex
CREATE INDEX "sentence_practice_characters_character_id_idx" ON "sentence_practice_characters"("character_id");

-- CreateIndex
CREATE UNIQUE INDEX "sentence_practice_characters_session_id_position_key" ON "sentence_practice_characters"("session_id", "position");

-- CreateIndex
CREATE INDEX "sentence_practice_attempts_session_id_idx" ON "sentence_practice_attempts"("session_id");

-- CreateIndex
CREATE INDEX "sentence_practice_attempts_sentence_character_id_idx" ON "sentence_practice_attempts"("sentence_character_id");

-- AddForeignKey
ALTER TABLE "learning_tracks" ADD CONSTRAINT "learning_tracks_language_id_fkey" FOREIGN KEY ("language_id") REFERENCES "languages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learning_levels" ADD CONSTRAINT "learning_levels_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "learning_tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "learning_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_lesson_completions" ADD CONSTRAINT "user_lesson_completions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_lesson_completions" ADD CONSTRAINT "user_lesson_completions_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "character_readings" ADD CONSTRAINT "character_readings_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "character_meanings" ADD CONSTRAINT "character_meanings_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "character_stroke_sets" ADD CONSTRAINT "character_stroke_sets_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "character_stroke_sets" ADD CONSTRAINT "character_stroke_sets_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "dataset_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_characters" ADD CONSTRAINT "lesson_characters_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_characters" ADD CONSTRAINT "lesson_characters_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_enrollments" ADD CONSTRAINT "user_enrollments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_enrollments" ADD CONSTRAINT "user_enrollments_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "learning_tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_enrollments" ADD CONSTRAINT "user_enrollments_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "learning_levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_character_progress" ADD CONSTRAINT "user_character_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_character_progress" ADD CONSTRAINT "user_character_progress_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "writing_attempts" ADD CONSTRAINT "writing_attempts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "writing_attempts" ADD CONSTRAINT "writing_attempts_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "writing_attempts" ADD CONSTRAINT "writing_attempts_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "writing_attempt_strokes" ADD CONSTRAINT "writing_attempt_strokes_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "writing_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_schedules" ADD CONSTRAINT "review_schedules_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_schedules" ADD CONSTRAINT "review_schedules_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_character_mappings" ADD CONSTRAINT "curriculum_character_mappings_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_character_mappings" ADD CONSTRAINT "curriculum_character_mappings_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "learning_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "curriculum_character_mappings" ADD CONSTRAINT "curriculum_character_mappings_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "learning_levels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "progress_sync_records" ADD CONSTRAINT "progress_sync_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_practice_sessions" ADD CONSTRAINT "sentence_practice_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_practice_characters" ADD CONSTRAINT "sentence_practice_characters_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sentence_practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_practice_characters" ADD CONSTRAINT "sentence_practice_characters_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_practice_attempts" ADD CONSTRAINT "sentence_practice_attempts_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sentence_practice_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_practice_attempts" ADD CONSTRAINT "sentence_practice_attempts_sentence_character_id_fkey" FOREIGN KEY ("sentence_character_id") REFERENCES "sentence_practice_characters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_practice_attempts" ADD CONSTRAINT "sentence_practice_attempts_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_practice_attempts" ADD CONSTRAINT "sentence_practice_attempts_writing_attempt_id_fkey" FOREIGN KEY ("writing_attempt_id") REFERENCES "writing_attempts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

