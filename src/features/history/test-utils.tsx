import { render } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '@/theme/ThemeProvider';

/**
 * Test-only helper for the History and Saved screen tests (Jest runs every file inside __tests__ as a suite, so it
 * lives here). Never import it from app code.
 */

/** iPhone-sized frame so safe areas have real numbers in tests. */
const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function Providers({ children }: { children: ReactNode }) {
  return (
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

export function renderWithProviders(element: ReactElement) {
  return render(element, { wrapper: Providers });
}
