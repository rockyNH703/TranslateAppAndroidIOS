import type { LucideProps } from 'lucide-react-native';
import type { ComponentType } from 'react';

import { useTheme } from '@/theme/ThemeProvider';
import { sizes } from '@/theme/tokens';

/**
 * One import point for icons. Each icon is deep-imported so the bundle carries only the glyphs the app uses
 * (the package's root barrel would pull in the whole set). Glossa's icon language: 1.6px round line icons.
 */
export { default as ArrowLeftRight } from 'lucide-react-native/icons/arrow-left-right';
export { default as ArrowRight } from 'lucide-react-native/icons/arrow-right';
export { default as AudioLines } from 'lucide-react-native/icons/audio-lines';
export { default as BookOpen } from 'lucide-react-native/icons/book-open';
export { default as Bookmark } from 'lucide-react-native/icons/bookmark';
export { default as Check } from 'lucide-react-native/icons/check';
export { default as ChevronDown } from 'lucide-react-native/icons/chevron-down';
export { default as ChevronLeft } from 'lucide-react-native/icons/chevron-left';
export { default as ChevronRight } from 'lucide-react-native/icons/chevron-right';
export { default as CircleAlert } from 'lucide-react-native/icons/circle-alert';
export { default as CircleCheck } from 'lucide-react-native/icons/circle-check';
export { default as Clock } from 'lucide-react-native/icons/clock';
export { default as Copy } from 'lucide-react-native/icons/copy';
export { default as Ellipsis } from 'lucide-react-native/icons/ellipsis';
export { default as Eye } from 'lucide-react-native/icons/eye';
export { default as Globe } from 'lucide-react-native/icons/globe';
export { default as History } from 'lucide-react-native/icons/history';
export { default as Info } from 'lucide-react-native/icons/info';
export { default as Keyboard } from 'lucide-react-native/icons/keyboard';
export { default as Languages } from 'lucide-react-native/icons/languages';
export { default as MessagesSquare } from 'lucide-react-native/icons/messages-square';
export { default as Mic } from 'lucide-react-native/icons/mic';
export { default as MicOff } from 'lucide-react-native/icons/mic-off';
export { default as Monitor } from 'lucide-react-native/icons/monitor';
export { default as Moon } from 'lucide-react-native/icons/moon';
export { default as Pause } from 'lucide-react-native/icons/pause';
export { default as Pencil } from 'lucide-react-native/icons/pencil';
export { default as Play } from 'lucide-react-native/icons/play';
export { default as Plus } from 'lucide-react-native/icons/plus';
export { default as RotateCcw } from 'lucide-react-native/icons/rotate-ccw';
export { default as Search } from 'lucide-react-native/icons/search';
export { default as Settings } from 'lucide-react-native/icons/settings';
export { default as Share } from 'lucide-react-native/icons/share';
export { default as Share2 } from 'lucide-react-native/icons/share-2';
export { default as ShieldCheck } from 'lucide-react-native/icons/shield-check';
export { default as Sparkles } from 'lucide-react-native/icons/sparkles';
export { default as Square } from 'lucide-react-native/icons/square';
export { default as Star } from 'lucide-react-native/icons/star';
export { default as Sun } from 'lucide-react-native/icons/sun';
export { default as Trash2 } from 'lucide-react-native/icons/trash-2';
export { default as User } from 'lucide-react-native/icons/user';
export { default as Volume2 } from 'lucide-react-native/icons/volume-2';
export { default as WifiOff } from 'lucide-react-native/icons/wifi-off';
export { default as X } from 'lucide-react-native/icons/x';

export type LucideIcon = ComponentType<LucideProps>;

export interface IconProps {
  icon: LucideIcon;
  size?: number;
  color?: string;
  fill?: string;
  strokeWidth?: number;
}

/** Decorative glyph in the theme's text colour unless told otherwise (labels live on the control, not the icon). */
export function Icon({ icon: Glyph, size = sizes.icon, color, fill = 'none', strokeWidth = sizes.iconStroke }: IconProps) {
  const { colors } = useTheme();
  return <Glyph size={size} color={color ?? colors.text} fill={fill} strokeWidth={strokeWidth} />;
}
