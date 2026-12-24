import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SoftIconTone = 'primary' | 'ink' | 'amber' | 'sky' | 'rose' | 'violet';

const TONE_CLASS: Record<SoftIconTone, string> = {
  primary: 'soft3d--primary',
  ink: 'soft3d--ink',
  amber: 'soft3d--amber',
  sky: 'soft3d--sky',
  rose: 'soft3d--rose',
  violet: 'soft3d--violet',
};

const SIZE_CLASS = {
  sm: 'h-8 w-8',
  md: 'h-11 w-11',
  lg: 'h-14 w-14',
  xl: 'h-16 w-16',
} as const;

const ICON_SIZE = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
  xl: 'h-8 w-8',
} as const;

interface SoftIconProps {
  icon: LucideIcon;
  tone?: SoftIconTone;
  size?: keyof typeof SIZE_CLASS;
  className?: string;
  iconClassName?: string;
  label?: string;
}

/**
 * Icône « soft 3D » : pastille dégradée avec reflet supérieur et ombre douce.
 * Utilisée pour harmoniser les icônes du site (accueil, navigation, tableaux de bord).
 */
export function SoftIcon({ icon: Icon, tone = 'primary', size = 'md', className, iconClassName, label }: SoftIconProps) {
  return (
    <span
      className={cn('soft3d', TONE_CLASS[tone], SIZE_CLASS[size], className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Icon className={cn(ICON_SIZE[size], 'relative z-10', iconClassName)} strokeWidth={2.1} />
    </span>
  );
}
