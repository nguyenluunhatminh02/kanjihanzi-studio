/**
 * Zod schemas for auth request bodies (PRD section 20.2).
 * Runtime dependency: zod only.
 */

import { z } from "zod";

/** Email must be a normalizable address; length caps abuse attempts. */
export const emailSchema = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .email("Invalid email address");

/**
 * Password policy: minimum length only at the schema layer;
 * composition rules stay in the API service so they can evolve.
 */
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Display name is required")
  .max(50, "Display name must be at most 50 characters");

/** POST /auth/register body. */
export const registerRequestSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
});

export type RegisterRequestInput = z.infer<typeof registerRequestSchema>;

/** POST /auth/login body. */
export const loginRequestSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export type LoginRequestInput = z.infer<typeof loginRequestSchema>;
