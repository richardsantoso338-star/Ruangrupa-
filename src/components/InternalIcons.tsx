import React from 'react';

export interface InternalIconProps {
  className?: string;
  active?: boolean;
  variant?: 'staff' | 'admin';
}

function getToneClasses(variant: 'staff' | 'admin' = 'admin', active = false): string {
  const base = 'crm-custom-icon transition-transform duration-200 ease-out';
  if (!active) return base;
  return variant === 'admin'
    ? `${base} scale-105 drop-shadow-[0_0_6px_rgba(197,155,109,0.45)]`
    : `${base} scale-105 drop-shadow-[0_0_6px_rgba(154,107,63,0.40)]`;
}

/** 1. Analitik — Prism Dual-Bar & Rising Signal */
export function CrmAnalyticsIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <rect x="3" y="13" width="4" height="8" rx="1.2" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.7" />
      <rect x="10" y="9" width="4" height="12" rx="1.2" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.7" />
      <rect x="17" y="4" width="4" height="17" rx="1.2" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.7" />
      <path d="M4 9.5L10.5 5.5L15 7.5L20 3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="3" r="1.4" fill="currentColor" />
    </svg>
  );
}

/** 2. Penjualan & Kontrak B2B — Trend & Conversion Peak */
export function CrmSalesIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M3 17.5L8.5 12L13 15L20.5 6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 6.5H20.5V11"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3 20.5H21"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.55"
      />
      <circle cx="8.5" cy="12" r="1.6" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="13" cy="15" r="1.6" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

/** 3. Tim & Klien Korporat — Executive Cohort Emblem */
export function CrmCustomersIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <circle cx="9.5" cy="7.5" r="3.2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M3.5 19.5C3.5 15.9 6.1 13.5 9.5 13.5C12.9 13.5 15.5 15.9 15.5 19.5"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <circle cx="17" cy="9" r="2.3" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.85" />
      <path
        d="M16.5 14C19 14.3 20.8 16.2 21 19"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
    </svg>
  );
}

/** 4. Pipeline & SLA Shield */
export function CrmComplaintsIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M12 2.8L19.5 6.8V13.2C19.5 17.5 16.2 20.6 12 21.8C7.8 20.6 4.5 17.5 4.5 13.2V6.8L12 2.8Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M12 8.2V12.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="12" cy="15.8" r="1.1" fill="currentColor" />
    </svg>
  );
}

/** 5. Kontrak & Settlement Vault */
export function CrmTransactionsIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="4.5"
        width="18"
        height="15"
        rx="2.6"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path d="M7 10H16.5M14 7.5L16.8 10L14 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 14.8H7.5M10 12.3L7.2 14.8L10 17.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 6. Laporan — Executive Folio Ledger */
export function CrmReportsIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M6 3.5H14.5L19 8V20.5H6C5 20.5 4.5 19.9 4.5 19V5C4.5 4.1 5 3.5 6 3.5Z"
        fill="currentColor"
        fillOpacity="0.15"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M14.5 3.5V8H19" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8.5 16.5V13.5M12 16.5V11M15.5 16.5V12.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/** 7. Produk Furnitur B2B — Isometric Architectural Cube */
export function CrmProductsIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M12 3L20 7.4V16.6L12 21L4 16.6V7.4L12 3Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M4 7.4L12 11.8L20 7.4M12 11.8V21" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** 8. Aktivitas Konsultansi — Cadence Pulse & Nodes */
export function CrmActivityIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="3.5"
        width="17"
        height="17"
        rx="4"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M6 12.5H9L10.8 8.2L13.4 16L15.2 12.5H18"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 9. Layanan Konsultan (Admin SLA Crest) */
export function CrmServiceIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M4.5 14V11.5C4.5 7.4 7.9 4 12 4C16.1 4 19.5 7.4 19.5 11.5V14"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <rect x="3" y="12.5" width="3.5" height="6" rx="1.4" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.6" />
      <rect x="17.5" y="12.5" width="3.5" height="6" rx="1.4" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9.5 18.5L11.3 20.2L14.8 16.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 10. B2B Property Towers */
export function CrmB2bIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M4 20V6.5L11 4V20M11 9.5L19.5 7.5V20M2.5 20H21.5"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7.5 9.5H7.6M7.5 13H7.6M15 12H15.1M15 15.5H15.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** 11. Sistem & Pengaturan — Octagonal Control Dial */
export function CrmSettingsIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M9.2 3.5H14.8L19.5 8.2V15.8L14.8 20.5H9.2L4.5 15.8V8.2L9.2 3.5Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

/** 12. Retainer & Diskon B2B */
export function CrmDiscountIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M4 11.5V5.2C4 4.5 4.5 4 5.2 4H11.5L20 12.5L12.5 20L4 11.5Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="8.2" cy="8.2" r="1.1" fill="currentColor" />
      <path d="M10.5 14.5L14.5 10.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <circle cx="10.8" cy="11.1" r="0.9" fill="currentColor" />
      <circle cx="14.2" cy="14" r="0.9" fill="currentColor" />
    </svg>
  );
}

/** 13. Jadwal Tim PIC — Calendar Grid with Dedicated Clock Crest */
export function CrmScheduleIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <rect
        x="3.5"
        y="5"
        width="16"
        height="15"
        rx="2.6"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path d="M7.5 3V6.5M15.5 3V6.5M3.5 9.5H19.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M7 13.5H10.5M7 16.8H9.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle
        cx="16.5"
        cy="16.2"
        r="4.3"
        fill="var(--glass-solid-bg, #FAF8F4)"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <path d="M16.5 14.2V16.4L18 17.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 14. Notif Khusus Pekerjaan — Alert Bell & Overdue Pulse */
export function CrmWorkNotifIcon({ className = 'w-4 h-4', active, variant }: InternalIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`${getToneClasses(variant, active)} ${className}`}
      aria-hidden="true"
    >
      <path
        d="M6.2 15.5C5.4 15.5 5 14.8 5.4 14.1L6.5 12V9.8C6.5 6.8 8.9 4.4 12 4.4C15.1 4.4 17.5 6.8 17.5 9.8V12L18.6 14.1C19 14.8 18.6 15.5 17.8 15.5H6.2Z"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M9.8 18.2C10.3 19.3 11.1 19.8 12 19.8C12.9 19.8 13.7 19.3 14.2 18.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M12 8.2V11.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="13.4" r="0.9" fill="currentColor" />
    </svg>
  );
}
