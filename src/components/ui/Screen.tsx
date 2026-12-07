import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { ChevronLeft, X } from '@/components/icons';
import { makeStyles } from '@/theme/makeStyles';
import { layout } from '@/theme/tokens';

import { IconButton } from './Button';
import { Text } from './Text';

export interface ScreenProps {
  children: ReactNode;
  /** Fixed content above the scrolling area (headers). */
  header?: ReactNode;
  /** Fixed content below it (primary actions). Lifts with the keyboard. */
  footer?: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  testID?: string;
}

/**
 * Screen frame: safe areas, page background, 20pt margins, a content column capped for tablets, keyboard avoidance
 * (Expo apps are edge-to-edge on Android, so `padding` is used on both platforms).
 */
export function Screen({
  children,
  header,
  footer,
  scroll = true,
  edges = ['top'],
  contentContainerStyle,
  refreshControl,
  testID,
}: ScreenProps) {
  const styles = useStyles();
  const body = scroll ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}>
      <View style={styles.column}>{children}</View>
    </ScrollView>
  ) : (
    <View style={[styles.flex, styles.staticContent, contentContainerStyle]}>
      <View style={[styles.column, styles.flex]}>{children}</View>
    </View>
  );

  return (
    <SafeAreaView edges={edges} style={styles.screen} testID={testID}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        {header ? <View style={styles.headerWrap}>{header}</View> : null}
        {body}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export interface ScreenHeaderProps {
  title?: string;
  left?: 'back' | 'close' | 'none';
  onLeftPress?: () => void;
  right?: ReactNode;
}

/** Compact header: circle back/close button, centred title, optional actions. */
export function ScreenHeader({ title, left = 'back', onLeftPress, right }: ScreenHeaderProps) {
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <View style={styles.side}>
        {left === 'none' ? null : (
          <IconButton
            icon={left === 'close' ? X : ChevronLeft}
            label={left === 'close' ? 'Close' : 'Back'}
            onPress={onLeftPress ?? goBack}
          />
        )}
      </View>
      {title ? (
        <Text variant="heading" accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      ) : (
        <View style={styles.title} />
      )}
      <View style={[styles.side, styles.sideRight]}>{right}</View>
    </View>
  );
}

/** Tab-root header: large Fraunces title with actions on the right (History, Saved, You). */
export function LargeTitleHeader({ title, right }: { title: string; right?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.largeHeader}>
      <Text variant="largeTitle" accessibilityRole="header" numberOfLines={1} style={styles.largeTitle}>
        {title}
      </Text>
      {right ? <View style={styles.actions}>{right}</View> : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.background },
  flex: { flex: 1 },
  scrollContent: { paddingHorizontal: layout.screenMargin, paddingBottom: 32, flexGrow: 1 },
  staticContent: { paddingHorizontal: layout.screenMargin },
  column: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  headerWrap: { paddingHorizontal: layout.screenMargin, width: '100%', maxWidth: layout.maxContentWidth + 2 * layout.screenMargin, alignSelf: 'center' },
  footer: {
    paddingHorizontal: layout.screenMargin,
    paddingTop: 12,
    paddingBottom: 16,
    width: '100%',
    maxWidth: layout.maxContentWidth + 2 * layout.screenMargin,
    alignSelf: 'center',
  },
  header: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 8 },
  side: { minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sideRight: { justifyContent: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
  largeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, paddingBottom: 10, gap: 12 },
  largeTitle: { flexShrink: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
}));
