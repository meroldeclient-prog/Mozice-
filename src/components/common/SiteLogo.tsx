import { cn } from '@/lib/utils';

type SiteLogoSize = 'header' | 'auth' | 'footer' | 'sidebar';

const SIZE_CLASSES: Record<SiteLogoSize, string> = {
  header: 'w-[104px]',
  auth: 'w-32',
  footer: 'w-36',
  sidebar: 'w-[108px]',
};

export function SiteLogo({ size = 'header', className }: { size?: SiteLogoSize; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-md bg-white p-1 shadow-sm', className)}>
      <img
        src={`${import.meta.env.BASE_URL}images/logo/mozice-logo.png`}
        alt="Mozice"
        className={cn('block h-auto object-contain', SIZE_CLASSES[size])}
      />
    </span>
  );
}
