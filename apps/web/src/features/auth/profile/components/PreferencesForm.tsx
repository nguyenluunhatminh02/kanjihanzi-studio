"use client";

/**
 * Preferred language and script settings (PRD section 17 UsersModule).
 * Japanese only pairs with JAPANESE_KANJI; Chinese pairs with Simplified
 * or Traditional. Submitting PATCH /users/me with both fields.
 */

import * as React from "react";
import type { LanguageCode, ScriptVariant, UserProfile } from "@kanjihanzi/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { mapApiErrorToToast } from "@/lib/api/errorHandler";
import { useUpdateProfile } from "../hooks";

export interface PreferencesFormProps {
  profile: UserProfile;
}

const LANGUAGE_OPTIONS: ReadonlyArray<{ value: LanguageCode; label: string }> = [
  { value: "ja", label: "Japanese" },
  { value: "zh", label: "Chinese" },
];

/** Script variants allowed per language track (PRD section 6 character identity). */
const SCRIPTS_BY_LANGUAGE: Record<LanguageCode, ReadonlyArray<{ value: ScriptVariant; label: string }>> = {
  ja: [{ value: "JAPANESE_KANJI", label: "Japanese Kanji" }],
  zh: [
    { value: "CHINESE_SIMPLIFIED", label: "Chinese Simplified" },
    { value: "CHINESE_TRADITIONAL", label: "Chinese Traditional" },
  ],
};

const UNSET = "__unset__";

function toSelectValue<T extends string>(value: T | undefined | null): string {
  return value ?? UNSET;
}

export function PreferencesForm({ profile }: PreferencesFormProps) {
  const updateProfile = useUpdateProfile();
  const [language, setLanguage] = React.useState<LanguageCode | null>(
    profile.preferredLanguage ?? null
  );
  const [script, setScript] = React.useState<ScriptVariant | null>(
    profile.preferredScriptVariant ?? null
  );
  const [status, setStatus] = React.useState<
    { kind: "success" } | { kind: "error"; message: string } | null
  >(null);

  React.useEffect(() => {
    setLanguage(profile.preferredLanguage ?? null);
    setScript(profile.preferredScriptVariant ?? null);
  }, [profile.preferredLanguage, profile.preferredScriptVariant]);

  const scriptOptions = language
    ? SCRIPTS_BY_LANGUAGE[language]
    : [];

  const handleLanguageChange = (value: string) => {
    if (value === UNSET) {
      setLanguage(null);
      setScript(null);
      setStatus(null);
      return;
    }
    const next = value as LanguageCode;
    setLanguage(next);
    // Reset script when it is no longer valid for the new language.
    const allowed = SCRIPTS_BY_LANGUAGE[next];
    if (!script || !allowed.some((option) => option.value === script)) {
      setScript(allowed[0]?.value ?? null);
    }
    setStatus(null);
  };

  const handleScriptChange = (value: string) => {
    if (value === UNSET) {
      setScript(null);
      setStatus(null);
      return;
    }
    setScript(value as ScriptVariant);
    setStatus(null);
  };

  const isDirty =
    (profile.preferredLanguage ?? null) !== language ||
    (profile.preferredScriptVariant ?? null) !== script;

  const isPending = updateProfile.isPending;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);

    try {
      await updateProfile.mutateAsync({
        ...(language !== null ? { preferredLanguage: language } : {}),
        ...(script !== null ? { preferredScriptVariant: script } : {}),
      });
      setStatus({ kind: "success" });
    } catch (err) {
      const toast = mapApiErrorToToast(err);
      setStatus({ kind: "error", message: toast.description });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Learning preferences</CardTitle>
        <CardDescription>
          Choose the language track and script variant you want to practice by
          default. Characters are never assumed equivalent across scripts.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="preferred-language">Preferred language</Label>
              <Select
                value={toSelectValue(language)}
                onValueChange={handleLanguageChange}
                disabled={isPending}
              >
                <SelectTrigger
                  id="preferred-language"
                  aria-label="Preferred language"
                >
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNSET}>No preference</SelectItem>
                  {LANGUAGE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="preferred-script">Preferred script</Label>
              <Select
                value={toSelectValue(script)}
                onValueChange={handleScriptChange}
                disabled={isPending || !language}
              >
                <SelectTrigger
                  id="preferred-script"
                  aria-label="Preferred script variant"
                >
                  <SelectValue
                    placeholder={language ? "Select script" : "Select a language first"}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNSET}>No preference</SelectItem>
                  {scriptOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={isPending} disabled={!isDirty || isPending}>
              Save preferences
            </Button>
            {status?.kind === "success" ? (
              <p role="status" className="text-sm text-emerald-700">
                Preferences updated.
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
