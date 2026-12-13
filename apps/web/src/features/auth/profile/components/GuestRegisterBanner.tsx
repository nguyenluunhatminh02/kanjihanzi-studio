"use client";

/**
 * Guest-to-register conversion banner (PRD sections 9.1, 9.4).
 * Non-blocking invitation shown to unauthenticated visitors so they can
 * create an account and synchronize local progress across devices.
 */

import * as React from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Mirrors Button size classes so Link CTAs match Button visually. */
const buttonSizes = {
  sm: "h-9 rounded-md px-3 text-sm",
} as const;

export interface GuestRegisterBannerProps {
  className?: string;
  /** Optional callback when the banner is dismissed (e.g. for analytics). */
  onDismiss?: () => void;
}

export function GuestRegisterBanner({
  className,
  onDismiss,
}: GuestRegisterBannerProps) {
  const [dismissed, setDismissed] = React.useState(false);

  const handleDismiss = () => {
    setDismissed(true);
    onDismiss?.();
  };

  if (dismissed) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Create an account to sync progress"
      className={cn(
        "relative rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-6",
        className
      )}
    >
      <button
        type="button"
        aria-label="Dismiss registration banner"
        onClick={handleDismiss}
        className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>

      <div className="pr-8">
        <h2 className="text-base font-semibold sm:text-lg">
          Save your progress across devices
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          You are learning as a guest. Create a free account to synchronize
          lessons, character mastery and review schedules — your local progress
          can be merged after sign-up.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/register"
            className={cn(buttonVariants.default, buttonSizes.sm)}
          >
            Create account
          </Link>
          <Link
            href="/login"
            className={cn(buttonVariants.outline, buttonSizes.sm)}
          >
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
