-- AlterEnum
-- The Prisma schema declares five ScriptVariant values but migration 0001
-- only created three. Add the kana variants so a fresh `migrate deploy`
-- matches the schema (blocks the kana roadmap otherwise).
-- NOTE: PostgreSQL forbids using a newly added enum value inside the same
-- transaction that adds it. This migration only adds values and inserts no
-- rows, so it is safe within Prisma's per-migration transaction.
ALTER TYPE "ScriptVariant" ADD VALUE IF NOT EXISTS 'HIRAGANA';
ALTER TYPE "ScriptVariant" ADD VALUE IF NOT EXISTS 'KATAKANA';
