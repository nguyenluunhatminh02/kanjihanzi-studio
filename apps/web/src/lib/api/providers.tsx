'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { getQueryClient } from './hooks/queryClient';

export function ApiProviders({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
