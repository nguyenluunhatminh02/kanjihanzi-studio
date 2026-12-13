"use client";

/**
 * Display-name edit form (PRD section 17 UsersModule, E06-06).
 * Submits PATCH /users/me with only displayName; validation mirrors
 * displayNameSchema from @kanjihanzi/shared.
 */

import * as React from "react";
import type { UserProfile } from "@kanjihanzi/shared";
import { displayNameSchema } from "@kanjihanzi/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mapApiErrorToToast } from "@/lib/api/errorHandler";
import { useUpdateProfile } from "../hooks";

export interface ProfileFormProps {
  profile: UserProfile;
}

const MAX_LENGTH = 50;

export function ProfileForm({ profile }: ProfileFormProps) {
  const updateProfile = useUpdateProfile();
  const [displayName, setDisplayName] = React.useState(profile.displayName);
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<
    { kind: "success" } | { kind: "error"; message: string } | null
  >(null);

  // Keep the field in sync when the server profile refreshes (e.g. after login).
  React.useEffect(() => {
    setDisplayName(profile.displayName);
  }, [profile.displayName]);

  const isDirty = displayName.trim() !== profile.displayName;
  const isPending = updateProfile.isPending;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldError(null);
    setStatus(null);

    const parsed = displayNameSchema.safeParse(displayName);
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Invalid display name");
      return;
    }

    try {
      await updateProfile.mutateAsync({ displayName: parsed.data });
      setStatus({ kind: "success" });
    } catch (err) {
      const toast = mapApiErrorToToast(err);
      setStatus({ kind: "error", message: toast.description });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Display name</CardTitle>
        <CardDescription>
          This name appears on your profile and in shared activity. Between 1
          and {MAX_LENGTH} characters.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="display-name">Display name</Label>
            <Input
              id="display-name"
              name="displayName"
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                if (fieldError) setFieldError(null);
                if (status) setStatus(null);
              }}
              maxLength={MAX_LENGTH}
              autoComplete="nickname"
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? "display-name-error" : undefined}
              disabled={isPending}
            />
            {fieldError ? (
              <p
                id="display-name-error"
                role="alert"
                className="text-sm text-destructive"
              >
                {fieldError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={isPending} disabled={!isDirty || isPending}>
              Save changes
            </Button>
            {status?.kind === "success" ? (
              <p role="status" className="text-sm text-emerald-700">
                Display name updated.
              </p>
            ) : null}
            {status?.kind === "error" ? (
              <p role="alert" className="text-sm text-destructive">
                {status.message}
              </p>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
