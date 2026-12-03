import React, { useId, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Info,
  XCircle,
} from 'lucide-react';
import { ThemeTokens } from '../types/crm';

export type GlinSurfaceVariant =
  | 'glass'
  | 'liquid'
  | 'matte'
  | 'glow'
  | 'outline'
  | 'ghost';

export type GlinButtonVariant = GlinSurfaceVariant | 'shimmer';

export type GlinAlertVariant = 'info' | 'success' | 'warning' | 'destructive';

const SURFACE_CLASS_MAP: Record<GlinSurfaceVariant, string> = {
  glass: 'glin-surface--glass',
  liquid: 'glin-surface--liquid',
  matte: 'glin-surface--matte',
  glow: 'glin-surface--glow',
  outline: 'glin-surface--outline',
  ghost: 'glin-surface--ghost',
};

export function GlinCard({
  variant = 'liquid',
  spotlight = false,
  interactive = false,
  t,
  className = '',
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & {
  variant?: GlinSurfaceVariant;
  spotlight?: boolean;
  interactive?: boolean;
  t?: ThemeTokens;
}) {
  return (
    <div
      className={`rounded-2xl border ${t?.border || 'border-[#DDD4C4] dark:border-[#3A332A]'} ${
        SURFACE_CLASS_MAP[variant]
      } ${spotlight ? 'glin-spotlight' : ''} ${
        interactive ? 'glass-card--interactive cursor-pointer' : ''
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function GlinSpotlightCard({
  variant = 'glow',
  t,
  className = '',
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & {
  variant?: GlinSurfaceVariant;
  t?: ThemeTokens;
}) {
  return (
    <GlinCard
      variant={variant}
      spotlight
      t={t}
      className={className}
      {...rest}
    >
      <div className="relative z-10">{children}</div>
    </GlinCard>
  );
}

export function GlinButton({
  variant = 'shimmer',
  t,
  className = '',
  type = 'button',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: GlinButtonVariant;
  t?: ThemeTokens;
}) {
  const variantClasses: Record<GlinButtonVariant, string> = {
    glass:
      'glin-surface--glass border border-[#DDD4C4] dark:border-[#3A332A] text-[#24211D] dark:text-[#F5F1E8]',
    liquid:
      'glin-surface--liquid border border-[#C59B6D]/60 text-[#24211D] dark:text-[#F5F1E8]',
    matte: `glin-surface--matte border ${t?.border || 'border-[#DDD4C4] dark:border-[#3A332A]'}`,
    glow: 'bg-[#2B2620] text-[#FAF8F4] border border-[#9A6B3F]/65 shadow-sm',
    shimmer:
      'bg-[#9A6B3F] hover:bg-[#825730] text-[#FAF8F4] border border-[#9A6B3F] shadow-sm',
    outline: `glin-surface--outline border ${t?.border || 'border-[#DDD4C4] dark:border-[#3A332A]'}`,
    ghost: 'glin-surface--ghost hover:bg-[#EFEAE0] dark:hover:bg-white/10',
  };

  return (
    <button
      type={type}
      className={`glin-btn rounded-xl px-3.5 py-2 text-xs whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#9A6B3F] disabled:opacity-50 ${variantClasses[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function GlinAlert({
  variant = 'info',
  surface = 'glass',
  title,
  description,
  action,
  className = '',
}: {
  variant?: GlinAlertVariant;
  surface?: 'glass' | 'matte' | 'glow';
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  const palette: Record<
    GlinAlertVariant,
    {
      box: string;
      titleColor: string;
      iconColor: string;
      Icon: React.ComponentType<{ className?: string }>;
    }
  > = {
    info: {
      box: 'border-[#9A6B3F]/45 bg-[#9A6B3F]/10',
      titleColor: 'text-[#7A512B] dark:text-[#D6AE80]',
      iconColor: 'text-[#9A6B3F] dark:text-[#C59B6D]',
      Icon: Info,
    },
    success: {
      box: 'border-emerald-600/40 bg-emerald-500/10',
      titleColor: 'text-emerald-800 dark:text-emerald-300',
      iconColor: 'text-emerald-600 dark:text-emerald-400',
      Icon: CheckCircle2,
    },
    warning: {
      box: 'border-amber-600/45 bg-amber-500/10',
      titleColor: 'text-amber-800 dark:text-amber-300',
      iconColor: 'text-amber-600 dark:text-amber-400',
      Icon: AlertTriangle,
    },
    destructive: {
      box: 'border-red-600/45 bg-red-500/10',
      titleColor: 'text-red-800 dark:text-red-300',
      iconColor: 'text-red-600 dark:text-red-400',
      Icon: XCircle,
    },
  };

  const { box, titleColor, iconColor, Icon } = palette[variant];
  const surfaceClass =
    surface === 'matte'
      ? 'glin-surface--matte'
      : surface === 'glow'
      ? 'glin-surface--glow'
      : 'glin-surface--glass';

  return (
    <div
      role="status"
      className={`rounded-2xl border p-3 flex items-start justify-between gap-2.5 ${surfaceClass} ${box} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
        <div className="min-w-0 space-y-0.5">
          <p className={`text-xs font-extrabold leading-snug ${titleColor}`}>
            {title}
          </p>
          {description && (
            <p className="text-[11px] leading-relaxed text-[#6E685F] dark:text-[#B8AFA2]">
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

export interface GlinAccordionItem {
  id: string;
  title: string;
  subtitle?: string;
  content: React.ReactNode;
}

export function GlinAccordion({
  items,
  variant = 'separated',
  defaultOpenId,
  t,
  className = '',
}: {
  items: GlinAccordionItem[];
  variant?: 'glass' | 'separated' | 'outline';
  defaultOpenId?: string | null;
  t: ThemeTokens;
  className?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId ?? null);
  const baseId = useId();

  return (
    <div
      className={`${
        variant === 'separated'
          ? 'space-y-2'
          : `rounded-2xl border ${t.border} ${
              variant === 'glass' ? 'glin-surface--glass' : 'glin-surface--outline'
            } divide-y divide-[#DDD4C4] dark:divide-[#3A332A]`
      } ${className}`}
    >
      {items.map((item) => {
        const isOpen = openId === item.id;
        const headerId = `${baseId}-hdr-${item.id}`;
        const panelId = `${baseId}-pnl-${item.id}`;
        return (
          <div
            key={item.id}
            className={
              variant === 'separated'
                ? `rounded-2xl border ${t.border} glin-surface--glass glin-spotlight overflow-hidden`
                : 'overflow-hidden'
            }
          >
            <button
              id={headerId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-[#EFEAE0]/60 dark:hover:bg-white/5 transition-colors focus-visible:outline-2 focus-visible:outline-[#9A6B3F]"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold leading-snug">{item.title}</p>
                {item.subtitle && (
                  <p className={`text-[10px] truncate ${t.textSec}`}>
                    {item.subtitle}
                  </p>
                )}
              </div>
              <ChevronDown
                className={`w-4 h-4 shrink-0 ${t.primary} transition-transform duration-200 ${
                  isOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            <div
              id={panelId}
              role="region"
              aria-labelledby={headerId}
              data-open={isOpen ? 'true' : 'false'}
              className="glin-accordion__panel"
            >
              <div className="glin-accordion__inner">
                <div className={`px-3.5 pb-3 pt-0.5 text-[11px] leading-relaxed ${t.textSec}`}>
                  {item.content}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function GlinAvatar({
  name,
  variant = 'glow',
  size = 'md',
  className = '',
}: {
  name: string;
  variant?: 'glass' | 'glow' | 'matte';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'RR';

  const sizeClasses =
    size === 'sm'
      ? 'w-7 h-7 text-[10px]'
      : size === 'lg'
      ? 'w-11 h-11 text-sm'
      : 'w-9 h-9 text-xs';

  const ringClasses =
    variant === 'glow'
      ? 'bg-[#9A6B3F] text-[#FAF8F4] border border-[#C59B6D] shadow-sm'
      : variant === 'matte'
      ? 'bg-[#2B2620] text-[#FAF8F4] border border-[#6E685F]/40'
      : 'glin-surface--glass text-[#9A6B3F] dark:text-[#D6AE80] border border-[#DDD4C4] dark:border-[#3A332A]';

  return (
    <span
      aria-label={name}
      className={`inline-flex items-center justify-center rounded-full font-extrabold tracking-tight shrink-0 select-none ${sizeClasses} ${ringClasses} ${className}`}
    >
      {initials}
    </span>
  );
}
