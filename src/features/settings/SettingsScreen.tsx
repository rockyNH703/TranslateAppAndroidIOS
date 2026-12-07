import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, type AlertButton } from 'react-native';

import { ChevronDown, ChevronRight, Icon } from '@/components/icons';
import { Card } from '@/components/ui/Card';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/List';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { showToast } from '@/components/ui/Toast';
import { SegmentedControl, type SegmentOption } from '@/components/ui/Toggle';
import { appConfig } from '@/config/env';
import { displayCode, getLanguage, languageLabel } from '@/features/languages/catalog';
import { queryClient } from '@/lib/queryClient';
import { getTranslationService, useServiceMode, type ServiceMode } from '@/services/api/translationService';
import type { ServiceCapabilities } from '@/services/api/types';
import { clearSession } from '@/services/credentials';
import { clearAllStorage } from '@/services/storage/kv';
import { useConversation } from '@/store/conversation';
import { useDraft } from '@/store/draft';
import { useHistory } from '@/store/history';
import { useSaved } from '@/store/saved';
import { SPEECH_RATES, useSettings, type ThemePreference } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { logWarn } from '@/utils/log';

import { ActionRow, ToggleRow } from './SettingRows';
import { chosenVoice, useVoices, voiceOptionRows } from './voices';

const APP_NAME = Constants.expoConfig?.name ?? 'Translate';
/** numberOfLines 0 means no limit: row titles wrap at 320pt and at large text sizes instead of being cut off. */
const WRAP = 0;
const VERSION = Constants.expoConfig?.version ?? null;

type RateKey = keyof typeof SPEECH_RATES;
const RATE_KEYS = Object.keys(SPEECH_RATES) as RateKey[];
const RATE_LABELS: Record<RateKey, string> = { slow: 'Slow', normal: 'Normal', fast: 'Fast' };

const THEME_OPTIONS: readonly SegmentOption<ThemePreference>[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/**
 * Capabilities of the live adapter. `mode` is the cache key: React Compiler memoises an argument-free call made
 * during render for the component's lifetime, which would keep the first adapter's answer after the mode changes.
 */
function liveCapabilities(mode: ServiceMode): ServiceCapabilities {
  return getTranslationService().capabilities;
}

function rateLabel(rate: number): string {
  return RATE_LABELS[RATE_KEYS.find((key) => SPEECH_RATES[key] === rate) ?? 'normal'];
}

function chooseReadingSpeed() {
  const options: AlertButton[] = RATE_KEYS.map((key) => ({
    text: RATE_LABELS[key],
    onPress: () => useSettings.getState().update({ speechRate: SPEECH_RATES[key] }),
  }));
  // Android shows at most three buttons and closes on a tap outside; iOS needs an explicit way out.
  const buttons: AlertButton[] = Platform.OS === 'ios' ? [...options, { text: 'Cancel', style: 'cancel' }] : options;
  Alert.alert('Reading speed', 'How fast translations are read aloud.', buttons, { cancelable: true });
}

function confirmClearHistory() {
  Alert.alert('Clear history?', 'Every translation in your history is removed from this phone.', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Clear history',
      style: 'destructive',
      onPress: () => {
        useHistory.getState().clear();
        showToast('History cleared');
      },
    },
  ]);
}

/** Clears every store in memory and on the phone. Resetting settings returns the app to onboarding (root guard). */
async function eraseAllData(): Promise<void> {
  useHistory.getState().clear();
  useSaved.getState().clear();
  useDraft.getState().clear();
  useConversation.getState().reset();
  queryClient.clear();
  await clearSession().catch((error: unknown) => logWarn('Could not end the translation service session', error));
  await clearAllStorage();
  useSettings.getState().reset();
}

function confirmEraseAll() {
  Alert.alert(
    'Erase everything on this phone?',
    'This removes your history, saved phrases and preferences, and starts the app from the beginning. It cannot be undone.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Erase everything',
        style: 'destructive',
        onPress: () => {
          eraseAllData().catch((error: unknown) => {
            logWarn('Erasing data failed', error);
            Alert.alert(
              'Not everything was erased',
              'History and saved phrases are cleared, but some stored data could not be removed. Try again.',
            );
          });
        },
      },
    ],
  );
}

function showLicences() {
  Alert.alert('Fonts and icons', 'Fraunces, Onest and Geist Mono: SIL Open Font License 1.1. Icons: Lucide, ISC licence.');
}

export function SettingsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const {
    source,
    target,
    theme,
    showPronunciation,
    formal,
    speechRate,
    voices,
    saveHistory,
    onDeviceSpeech,
    update,
    setTheme,
    setVoice,
  } = useSettings();
  const historyCount = useHistory((state) => state.entries.length);
  const voiceList = useVoices(target);
  const [voicesOpen, setVoicesOpen] = useState(false);
  const mode = useServiceMode();
  const capabilities = liveCapabilities(mode);

  const targetName = getLanguage(target)?.name ?? languageLabel(target);
  const current = chosenVoice(voiceList, voices[target]);
  const pickVoice = (identifier: string | null) => {
    setVoice(target, identifier);
    setVoicesOpen(false);
  };

  return (
    <Screen header={<ScreenHeader title="Settings" />} edges={['top', 'bottom']}>
      <SectionHeader title="Translation" />
      <ListGroup>
        <ListRow
          title="Languages"
          titleLines={WRAP}
          value={`${source === 'auto' ? 'Detect' : displayCode(source)} to ${displayCode(target)}`}
          accessibilityLabel={`Languages, ${source === 'auto' ? 'detect language' : languageLabel(source)} to ${languageLabel(target)}`}
          accessibilityHint="Opens the language list"
          chevron
          onPress={() => router.push({ pathname: '/choose-language', params: { side: 'target' } })}
        />
        {capabilities.pronunciation ? (
          <ToggleRow
            title="Show pronunciation"
            value={showPronunciation}
            onValueChange={(value) => update({ showPronunciation: value })}
          />
        ) : null}
        {capabilities.formality ? (
          <ToggleRow
            title="Formal by default"
            subtitle="Use the polite form when a language has one"
            value={formal}
            onValueChange={(value) => update({ formal: value })}
          />
        ) : null}
      </ListGroup>

      <SectionHeader title="Voice" />
      <ListGroup>
        <ListRow
          title="Reading speed"
          titleLines={WRAP}
          value={rateLabel(speechRate)}
          chevron
          onPress={chooseReadingSpeed}
        />
        <ListRow
          title={`Voice for ${targetName}`}
          titleLines={WRAP}
          value={current === undefined ? undefined : (current?.name ?? 'System default')}
          right={<Icon icon={voicesOpen ? ChevronDown : ChevronRight} size={18} color={colors.textSubtle} />}
          accessibilityHint={voicesOpen ? 'Hides the voice list' : 'Shows the voices on this phone'}
          onPress={() => setVoicesOpen(!voicesOpen)}
        />
        {voicesOpen ? voiceOptionRows(voiceList, current, targetName, pickVoice) : null}
        <ToggleRow
          title="Keep speech on this phone"
          subtitle="Use on-device recognition when the phone supports it"
          value={onDeviceSpeech}
          onValueChange={(value) => update({ onDeviceSpeech: value })}
        />
      </ListGroup>

      <SectionHeader title="Appearance" />
      <Card>
        <SegmentedControl options={THEME_OPTIONS} value={theme} onChange={setTheme} accessibilityLabel="Appearance" />
      </Card>

      <SectionHeader title="Privacy" />
      <ListGroup>
        <ToggleRow
          title="Save history"
          subtitle="Keep your translations on this phone"
          value={saveHistory}
          onValueChange={(value) => update({ saveHistory: value })}
        />
        <ActionRow
          title="Clear history"
          subtitle={historyCount === 0 ? 'Your history is empty' : undefined}
          destructive
          disabled={historyCount === 0}
          onPress={confirmClearHistory}
        />
        <ActionRow
          title="Erase all data"
          subtitle="History, saved phrases and preferences"
          destructive
          onPress={confirmEraseAll}
        />
      </ListGroup>

      <SectionHeader title="About" />
      <ListGroup>
        <ListRow title="Version" titleLines={WRAP} value={VERSION ?? 'Unknown'} />
        <ListRow
          title="Translation service"
          titleLines={WRAP}
          value={mode === 'http' ? 'Connected' : 'Demo data'}
          subtitle={
            appConfig.configError ?? (mode === 'http' ? undefined : 'Connect the translation API to translate any text')
          }
          accessibilityHint="Opens the translation service"
          chevron
          onPress={() => router.push('/connection')}
        />
        <ListRow title="Fonts and icons" titleLines={WRAP} chevron onPress={showLicences} />
      </ListGroup>

      <Text variant="caption" tone="muted" align="center" style={styles.footer}>
        {VERSION ? `${APP_NAME} ${VERSION}` : APP_NAME}
      </Text>
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  footer: { marginTop: 28 },
}));
