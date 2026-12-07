import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { renderWithProviders } from '@/features/translate/testUtils';

import { showToast, ToastHost } from '../Toast';

// Stand-in for a shared Jest setup gap (see src/features/translate/testStubs.ts).
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('@/features/translate/testStubs')>('@/features/translate/testStubs').reanimatedStub(),
);

/** Mirrors TOAST_MS in Toast.tsx. */
const TOAST_MS = 1800;

/** The toast is visual only (screen readers get the announcement), so it sits outside the accessibility tree. */
const toastText = (message: string) => screen.queryByText(message, { includeHiddenElements: true });

async function show(message: string): Promise<void> {
  await act(async () => showToast(message));
}

async function wait(ms: number): Promise<void> {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

describe('Toast', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(async () => {
    // Let any toast expire while the host is still mounted: the toast store is module state shared by every test.
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('shows the message and announces it to screen readers', async () => {
    await renderWithProviders(<ToastHost />);
    expect(toastText('Copied')).not.toBeOnTheScreen();

    await show('Copied');

    expect(toastText('Copied')).toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Copied');
    // Hidden from the accessibility tree so screen readers do not read it a second time.
    expect(screen.queryByText('Copied')).not.toBeOnTheScreen();
  });

  it('disappears after its timeout', async () => {
    await renderWithProviders(<ToastHost />);
    await show('Saved');

    await wait(TOAST_MS - 1);
    expect(toastText('Saved')).toBeOnTheScreen();

    await wait(1);
    expect(toastText('Saved')).not.toBeOnTheScreen();
  });

  it('replaces the current toast with a newer one that gets the full time', async () => {
    await renderWithProviders(<ToastHost />);
    await show('Copied');
    await wait(1000);

    await show('Saved');
    expect(toastText('Copied')).not.toBeOnTheScreen();
    expect(toastText('Saved')).toBeOnTheScreen();

    await wait(TOAST_MS - 1);
    expect(toastText('Saved')).toBeOnTheScreen();
    await wait(1);
    expect(toastText('Saved')).not.toBeOnTheScreen();
  });

  it('restarts the timer when the same message is shown again', async () => {
    await renderWithProviders(<ToastHost />);
    await show('Saved');
    await wait(1000);

    await show('Saved');
    await wait(TOAST_MS - 1);

    expect(toastText('Saved')).toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledTimes(2);
  });
});
