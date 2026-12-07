import { afterEach } from '@jest/globals';
import { notifyManager, QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { cleanup, render } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import { createQueryClient } from '@/lib/queryClient';
import { ThemeProvider } from '@/theme/ThemeProvider';

/** Test-only helpers for screen tests (imported by __tests__ files, never by the app). */

const METRICS: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

// TanStack Query notifies React on a 0 ms timer, which lands outside RNTL's act(); a microtask lands inside it.
notifyManager.setScheduler((callback) => queueMicrotask(callback));

const clients: QueryClient[] = [];

afterEach(async () => {
  // Unmount first, then drop cached queries and their garbage-collection timers so Jest can exit cleanly.
  await cleanup();
  for (const client of clients.splice(0)) client.clear();
});

/** Renders `ui` inside the app's providers: a fresh query cache, the theme and real safe-area metrics. */
export function renderWithProviders(ui: ReactElement) {
  const client = createQueryClient();
  clients.push(client);
  function AppProviders({ children }: { children: ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={METRICS}>
        <QueryClientProvider client={client}>
          <ThemeProvider>{children}</ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    );
  }
  return render(ui, { wrapper: AppProviders });
}
