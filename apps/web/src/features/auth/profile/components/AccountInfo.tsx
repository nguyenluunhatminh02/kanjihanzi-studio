"use client";

/**
 * Read-only account information card (PRD section 8.3 Account > Profile).
 * Shows email, role, preferred language/script and membership dates.
 */

import * as React from "react";
import type { UserProfile } from "@kanjihanzi/shared";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AccountInfoItem } from "../types";

export interface AccountInfoProps {
  profile: UserProfile;
}

const LANGUAGE_LABELS: Record<string, string> = {
  ja: "Japanese",
  zh: "Chinese",
};

const SCRIPT_LABELS: Record<string, string> = {
  JAPANESE_KANJI: "Japanese Kanji",
  CHINESE_SIMPLIFIED: "Chinese Simplified",
  CHINESE_TRADITIONAL: "Chinese Traditional",
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export function AccountInfo({ profile }: AccountInfoProps) {
  const items: AccountInfoItem[] = [
    { label: "Email", value: profile.email },
    {
      label: "Preferred language",
      value: profile.preferredLanguage
        ? LANGUAGE_LABELS[profile.preferredLanguage] ?? profile.preferredLanguage
        : "Not set",
    },
    {
      label: "Preferred script",
      value: profile.preferredScriptVariant
        ? SCRIPT_LABELS[profile.preferredScriptVariant] ??
          profile.preferredScriptVariant
        : "Not set",
    },
    { label: "Member since", value: formatDate(profile.createdAt) },
    { label: "Last updated", value: formatDate(profile.updatedAt) },
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Account</CardTitle>
          <Badge variant={profile.role === "ADMIN" ? "default" : "secondary"}>
            {profile.role}
          </Badge>
        </div>
        <CardDescription>
          Basic information about your account. Email changes are not yet
          supported.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <div key={item.label} className="space-y-0.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {item.label}
              </dt>
              <dd className="text-sm break-all">{item.value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
