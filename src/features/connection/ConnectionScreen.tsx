import { View } from 'react-native';

import { Icon, ShieldCheck } from '@/components/icons';
import { InkCard } from '@/components/ui/Card';
import { LanguageTag } from '@/components/ui/Chip';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/List';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { appConfig } from '@/config/env';
import { useAvailableLanguages } from '@/features/languages/useAvailableLanguages';
import { useServiceMode } from '@/services/api/translationService';
import { useCredentials } from '@/services/credentials';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';

function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/**
 * Translation service status. The app never holds AI-provider credentials: it talks to the TranslateApp gateway,
 * which keeps them server-side. Until a gateway is configured and a session exists, the labelled demo adapter runs.
 */
export function ConnectionScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const mode = useServiceMode();
  const storageStatus = useCredentials((state) => state.status);
  const { languages, fromService, isLoading } = useAvailableLanguages();
  const connected = mode === 'http';
  const host = hostOf(appConfig.apiBaseUrl);

  return (
    <Screen header={<ScreenHeader title="Translation service" />}>
      <InkCard label="Status" style={styles.status}>
        <Text variant="translationSmall" tone="onInk" accessibilityRole="header">
          {connected ? 'Connected' : 'Demo mode'}
        </Text>
        <Text variant="caption" tone="onInkMuted" style={styles.statusText}>
          {connected
            ? 'Translations come from the TranslateApp service.'
            : 'Sample phrases translate for real. Everything else shows a labelled placeholder until the TranslateApp service is connected.'}
        </Text>
      </InkCard>

      <SectionHeader title="Details" />
      <ListGroup>
        <ListRow title="Service" value={host ?? 'Not configured in this build'} />
        <ListRow
          title="Session"
          value={
            storageStatus === 'unavailable'
              ? 'Secure storage unavailable'
              : connected
                ? 'Active'
                : host
                  ? 'Not started'
                  : 'None'
          }
        />
        <ListRow title="Languages" value={isLoading ? 'Checking…' : String(languages.length)} />
      </ListGroup>

      <View style={styles.note}>
        <Icon icon={ShieldCheck} size={18} color={colors.textMuted} />
        <Text variant="caption" tone="muted" style={styles.noteText}>
          This app never stores keys for the translation provider. They stay on the TranslateApp server, which gives
          the app short-lived sessions.
        </Text>
      </View>

      {connected && fromService ? (
        <>
          <SectionHeader title="Supported languages" />
          <ListGroup>
            {languages.map((language) => (
              <ListRow
                key={language.code}
                title={language.name}
                subtitle={language.variant}
                left={<LanguageTag code={language.code} />}
              />
            ))}
          </ListGroup>
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  status: { marginTop: 8 },
  statusText: { marginTop: 6 },
  note: { flexDirection: 'row', gap: 10, marginTop: 20, alignItems: 'flex-start' },
  noteText: { flex: 1 },
}));
