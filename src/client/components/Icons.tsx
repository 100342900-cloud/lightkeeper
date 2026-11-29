import type { ReactNode } from 'react';

// One consistent hand-set icon family: 24px grid, 1.8 stroke, round caps. No emoji in the UI.
const I = ({ children, size = 22 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const LanternIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 22}>
    <path d="M9.5 3.5h5M10 3.5 8 7h8l-2-3.5" />
    <path d="M8 7l-1 9h10l-1-9" />
    <path d="M7 16h10M12 16v4" />
    <path d="M12 9.5v3" strokeWidth="1.4" />
  </I>
);
export const RockIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 22}>
    <path d="M3.5 18.5 6 10l4.5-4.5 5 1.5 4 5-1 6.5z" />
    <path d="M6 10l4.5-4.5L13 11l-4 3z" strokeWidth="1.3" />
  </I>
);
export const PrismIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 22}>
    <path d="M12 3.5 19.5 12 12 20.5 4.5 12z" />
    <path d="M12 3.5v17M4.5 12h15" strokeWidth="1.2" />
  </I>
);
export const MirrorIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 22}>
    <rect x="2.5" y="9.5" width="19" height="5" rx="2.5" transform="rotate(-45 12 12)" />
  </I>
);
export const EraseIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 22}>
    <path d="m7 20-3.2-3.2a1.5 1.5 0 0 1 0-2.1L14 4.5a1.5 1.5 0 0 1 2.1 0l3.4 3.4a1.5 1.5 0 0 1 0 2.1L11 18.5" />
    <path d="M7 20h12M9 8l6.5 6.5" />
  </I>
);
export const SoundIcon = ({ on, size }: { on: boolean; size?: number }) => (
  <I size={size ?? 20}>
    <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" />
    {on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="m16 9.5 4 5m0-5-4 5" />}
  </I>
);
export const UndoIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 18}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  </I>
);
export const ClearIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 18}>
    <path d="M5 7h14M10 7V4.5h4V7M7 7l1 12h8l1-12" />
  </I>
);
export const BackIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 20}>
    <path d="M14.5 5.5 8 12l6.5 6.5" />
  </I>
);
export const ArchiveIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 18}>
    <rect x="3.5" y="5" width="17" height="4.5" rx="1" />
    <path d="M5 9.5V19h14V9.5M10 13h4" />
  </I>
);
export const FlameIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 16}>
    <path d="M12 3c.5 3.5 4.5 5.5 4.5 10a4.5 4.5 0 0 1-9 0c0-2 1-3 2-4 .3 1.2 1 1.8 1.8 2C11 8.5 11 5.5 12 3z" />
  </I>
);
export const ShareIcon = ({ size }: { size?: number }) => (
  <I size={size ?? 18}>
    <path d="M5 6.5h14v9H11l-4 3v-3H5z" />
  </I>
);
export const Star = ({ on, size = 34 }: { on: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="m12 2.8 2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3.1 1.1-6.4L2.8 9.6l6.4-.9z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);
