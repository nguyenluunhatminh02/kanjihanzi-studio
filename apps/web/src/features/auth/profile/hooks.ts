"use client";

/**
 * Mutations and helpers for the profile/settings feature.
 * Session reads go through features/auth/useSession (SESSION_QUERY_KEY);
 * this module owns profile writes and the data-export download.
 */

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  ApiSuccess,
  UpdateProfileRequest,
  UserProfile,
} from "@kanjihanzi/shared";
import { apiClient } from "@/lib/api/client";
import { mapApiErrorToToast } from "@/lib/api/errorHandler";
import { SESSION_QUERY_KEY } from "@/features/auth/useSession";
import type { ProfileDataExport } from "./types";

/**
 * PATCH /users/me — update display name and/or preferred language/script.
 * Invalidates the shared session cache so useSession consumers (header,
 * ProtectedRoute, profile page) pick up the new values without a reload.
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateProfileRequest) =>
      apiClient.patch<ApiSuccess<UserProfile>>("/users/me", data),
    onSuccess: (response) => {
      // Warm the session cache with the authoritative updated profile.
      if (response.data) {
        queryClient.setQueryData(SESSION_QUERY_KEY, response.data);
      }
      queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    },
  });
}

/**
 * Trigger a browser download of a JSON blob. Client-only
 * (uses URL.createObjectURL / document).
 */
export function downloadJson(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Assemble the learner's profile + progress into a downloadable JSON export.
 * Fetches server state on demand so the export reflects the latest data
 * rather than whatever happens to be in the React Query cache.
 */
export function useExportProfileData() {
  const [isExporting, setIsExporting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const exportData = React.useCallback(async (): Promise<void> => {
    setIsExporting(true);
    setError(null);
    try {
      const profileRes = await apiClient.get<ApiSuccess<UserProfile>>(
        "/users/me"
      );
      const summaryRes = await apiClient.get<ApiSuccess<unknown>>(
        "/progress/summary"
      );
      const charactersRes = await apiClient.get<ApiSuccess<unknown[]>>(
        "/progress/characters?limit=500"
      );
      const lessonsRes = await apiClient.get<ApiSuccess<unknown[]>>(
        "/progress/lessons"
      );

      const profile = profileRes.data;
      const payload: ProfileDataExport = {
        exportVersion: 1,
        exportedAt: new Date().toISOString(),
        profile: {
          id: profile.id,
          email: profile.email,
          displayName: profile.displayName,
          role: profile.role,
          preferredLanguage: profile.preferredLanguage,
          preferredScriptVariant: profile.preferredScriptVariant,
          createdAt: profile.createdAt,
          updatedAt: profile.updatedAt,
        },
        progress: {
          summary: summaryRes.data,
          characters: charactersRes.data,
          lessons: lessonsRes.data,
        },
      };

      const safeEmail = profile.email
        .replace(/[^a-z0-9]+/gi, "-")
        .toLowerCase();
      downloadJson(`kanjihanzi-export-${safeEmail}.json`, payload);
    } catch (err) {
      const toast = mapApiErrorToToast(err);
      setError(toast.description);
    } finally {
      setIsExporting(false);
    }
  }, []);

  return { exportData, isExporting, error };
}
