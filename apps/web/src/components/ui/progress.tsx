'use client';

import * as React from 'react';
import * as ProgressPrimitive from '@radix-ui/react-progress';
import { cn } from '@/lib/utils';

export interface ProgressProps extends React.ComponentPropsWithoutRef<
  typeof ProgressPrimitive.Root
> {
  /**
   * Completion value from 0 to 100.
   * Omit to render an indeterminate bar.
   */
  value?: number;
}

const Progress = React.forwardRef<React.ElementRef<typeof ProgressPrimitive.Root>, ProgressProps>(
  ({ className, value, max = 100, ...props }, ref) => {
    const safeMax = max > 0 ? max : 100;
    const clamped =
      typeof value === 'number' ? Math.min(100, Math.max(0, (value / safeMax) * 100)) : null;
    const label = clamped === null ? undefined : `${Math.round(clamped)}%`;

    return (
      <ProgressPrimitive.Root
        ref={ref}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={typeof value === 'number' ? value : undefined}
        aria-valuetext={label}
        className={cn('relative h-2 w-full overflow-hidden rounded-full bg-muted', className)}
        value={value}
        max={max}
        {...props}
      >
        <ProgressPrimitive.Indicator
          className={cn(
            'h-full w-full flex-1 bg-primary transition-transform duration-500 ease-out',
            'motion-reduce:transition-none',
            clamped === null ? 'animate-pulse motion-reduce:animate-none' : '',
          )}
          style={
            clamped === null
              ? { transform: 'translateX(-100%)', animationDuration: '1.5s' }
              : { transform: `translateX(-${100 - clamped}%)` }
          }
        />
      </ProgressPrimitive.Root>
    );
  },
);
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
