import type { ReactNode } from 'react';
import { View } from 'react-native';

import { makeStyles } from '@/theme/makeStyles';
import { layout, radii } from '@/theme/tokens';

import type { SegmentPosition } from './historyList';

export interface CardSegmentProps {
  position: SegmentPosition;
  children: ReactNode;
}

/**
 * One row's slice of a white hairline card (the ListGroup look), inset by the screen margin. A FlashList cannot wrap
 * a group of its rows in one view, so each row draws its own part: rounded top, inset divider, rounded bottom.
 */
export function CardSegment({ position, children }: CardSegmentProps) {
  const styles = useStyles();
  const isTop = position === 'first' || position === 'only';
  const isBottom = position === 'last' || position === 'only';
  return (
    <View style={[styles.segment, isTop && styles.top, isBottom && styles.bottom]}>
      {isTop ? null : <View style={styles.divider} />}
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  segment: {
    marginHorizontal: layout.screenMargin,
    backgroundColor: t.colors.surface,
    borderColor: t.colors.border,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  top: { borderTopWidth: 1, borderTopLeftRadius: radii.card, borderTopRightRadius: radii.card },
  bottom: { borderBottomWidth: 1, borderBottomLeftRadius: radii.card, borderBottomRightRadius: radii.card },
  divider: { height: 1, marginHorizontal: layout.cardPadding, backgroundColor: t.colors.border },
}));
