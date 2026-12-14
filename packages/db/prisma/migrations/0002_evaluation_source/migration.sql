-- Add evaluationSource to writing_attempts (PR-1 F-01):
-- SERVER = verdict re-verified server-side; CLIENT_LOCAL = browser-side (ADR-002).
ALTER TABLE "writing_attempts" ADD COLUMN "evaluation_source" VARCHAR(20) NOT NULL DEFAULT 'CLIENT_LOCAL';
