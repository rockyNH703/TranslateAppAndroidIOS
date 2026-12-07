import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { ReactElement } from 'react';

import { renderWithProviders } from '@/features/translate/testUtils';

import { TabBar } from '../TabBar';

// Stand-in for a shared Jest setup gap (see src/features/translate/testStubs.ts).
jest.mock('@/components/icons', () =>
  jest.requireActual<typeof import('@/features/translate/testStubs')>('@/features/translate/testStubs').iconsStub(),
);
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

let mockFocusedTab = 'index';
const mockSwitchTab = jest.fn<(name: string) => void>();

type SlotChild = ReactElement<{ isFocused?: boolean; onPress?: () => void }>;

// Minimal TabTrigger: like the real asChild slot, it hands its child the focus state and a press handler.
jest.mock('expo-router/ui', () => {
  const { cloneElement } = jest.requireActual<typeof import('react')>('react');
  return {
    TabTrigger: ({ name, children }: { name: string; children: SlotChild }) =>
      cloneElement(children, { isFocused: name === mockFocusedTab, onPress: () => mockSwitchTab(name) }),
  };
});

const TABS = [
  ['index', 'Translate'],
  ['saved', 'Saved'],
  ['history', 'History'],
  ['you', 'You'],
] as const;

afterEach(() => {
  jest.clearAllMocks();
  mockFocusedTab = 'index';
});

describe('TabBar', () => {
  it.each(TABS)('marks only the %s tab (%s) as selected when it is focused', async (name, label) => {
    mockFocusedTab = name;
    await renderWithProviders(<TabBar />);

    expect(screen.getAllByRole('tab')).toHaveLength(TABS.length);
    // getByRole throws when more than one tab is selected.
    expect(screen.getByRole('tab', { selected: true })).toHaveAccessibleName(label);
    expect(screen.getAllByRole('tab', { selected: false })).toHaveLength(TABS.length - 1);
  });

  it('switches tabs through the trigger when a tab is pressed', async () => {
    await renderWithProviders(<TabBar />);

    await fireEvent.press(screen.getByRole('tab', { name: 'History' }));

    expect(mockSwitchTab).toHaveBeenCalledWith('history');
  });

  it('opens voice translation, already listening, from the raised microphone', async () => {
    await renderWithProviders(<TabBar />);

    await fireEvent.press(screen.getByRole('button', { name: 'Voice translation' }));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/voice', params: { listen: '1' } });
    expect(Haptics.impactAsync).toHaveBeenCalled();
    expect(mockSwitchTab).not.toHaveBeenCalled();
  });
});
