import { Linking, View, type StyleProp, type ViewStyle } from 'react-native';

import { CircleAlert, Icon, MicOff, type LucideIcon } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { logWarn } from '@/utils/log';

import type { RecognizerStatus } from './useSpeechRecognizer';

export type RecognizerAction = 'retry' | 'settings' | 'type';

export interface RecognizerProblem {
  icon: LucideIcon;
  title: string;
  message: string;
  action: RecognizerAction;
  actionLabel: string;
}

/** Plain copy for every recognizer state that needs the person to act; null while things are fine. */
export function describeRecognizerProblem(
  status: RecognizerStatus,
  canAskAgain: boolean,
  errorMessage: string | null,
): RecognizerProblem | null {
  switch (status) {
    case 'denied':
      return canAskAgain
        ? {
            icon: MicOff,
            title: 'Microphone access is off',
            message: 'Allow access so the app can hear what you say.',
            action: 'retry',
            actionLabel: 'Allow microphone',
          }
        : {
            icon: MicOff,
            title: 'Microphone access is off',
            message: 'Turn on the microphone for this app in Settings, then come back.',
            action: 'settings',
            actionLabel: 'Open Settings',
          };
    case 'unavailable':
      return {
        icon: MicOff,
        title: 'Speech recognition is not available on this phone',
        message: 'You can type what you want to translate instead.',
        action: 'type',
        actionLabel: 'Type instead',
      };
    case 'no-speech':
      return {
        icon: CircleAlert,
        title: 'Didn’t catch that',
        message: 'Nothing was heard. Try again when you are ready.',
        action: 'retry',
        actionLabel: 'Try again',
      };
    case 'error':
      return {
        icon: CircleAlert,
        title: 'Could not listen',
        message: errorMessage ?? 'Speech recognition stopped unexpectedly.',
        action: 'retry',
        actionLabel: 'Try again',
      };
    default:
      return null;
  }
}

function openSettings(): void {
  Linking.openSettings().catch((error: unknown) => logWarn('Could not open the system settings', error));
}

export interface RecognizerNoticeProps {
  status: RecognizerStatus;
  canAskAgain: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  onTypeInstead: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Truthful recognizer problem (permission, no recognizer, nothing heard, error) with the one way forward. */
export function RecognizerNotice({ status, canAskAgain, errorMessage, onRetry, onTypeInstead, style }: RecognizerNoticeProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const problem = describeRecognizerProblem(status, canAskAgain, errorMessage);
  if (!problem) return null;

  const onAction = problem.action === 'settings' ? openSettings : problem.action === 'type' ? onTypeInstead : onRetry;

  return (
    <Card style={style}>
      <View style={styles.body} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <View style={styles.head}>
          <Icon icon={problem.icon} size={20} color={colors.accentText} />
          <Text variant="bodyStrong" style={styles.title}>
            {problem.title}
          </Text>
        </View>
        <Text variant="caption" tone="muted">
          {problem.message}
        </Text>
      </View>
      <Button label={problem.actionLabel} onPress={onAction} variant="outline" size="md" style={styles.action} />
    </Card>
  );
}

const useStyles = makeStyles(() => ({
  body: { gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flexShrink: 1 },
  action: { alignSelf: 'flex-start', marginTop: 12 },
}));
