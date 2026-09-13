/*
 * Hand-authored inline SVG glyphs, committed to the repository (D-20).
 *
 * No icon npm package and no icon CDN — every path below is drawn here. The
 * third-party-asset guard from plan 01-01 fails the build on an external
 * asset URL; D-20 (GDPR Art. 9 child health data, no third-party egress) is
 * the reason it exists.
 *
 * Each icon is decorative by default (aria-hidden) — the control that wraps
 * it carries the accessible label. Pass `title` + drop aria-hidden only when
 * an icon stands alone with no adjacent text.
 *
 * The seven glyphs named by the UI-SPEC Phase 1 target set:
 *   ChevronLeft, ChevronRight, Calendar, Check, Close, Eye, EyeOff
 * Plus two navigation glyphs the bottom bar needs (Overview, Settings) —
 * same hand-authored, no-package rule.
 */
import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function Icon({ children, ...props }: IconProps) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={props['aria-label'] ? undefined : true}
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function ChevronLeft(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 5 8 12l7 7" />
    </Icon>
  );
}

export function ChevronRight(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m9 5 7 7-7 7" />
    </Icon>
  );
}

export function Calendar(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3.5" y="5" width="17" height="14.5" rx="2" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
    </Icon>
  );
}

export function Check(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m5 12.5 4.5 4.5L19 7" />
    </Icon>
  );
}

export function Close(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  );
}

export function Eye(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Icon>
  );
}

export function EyeOff(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 4l16 16" />
      <path d="M9.6 5.6A10.6 10.6 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a17.6 17.6 0 0 1-3.4 4.1M6.3 7.7A17.5 17.5 0 0 0 2 12s3.5 6.5 10 6.5a10.9 10.9 0 0 0 4.2-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </Icon>
  );
}

/**
 * The near-limit caution glyph (03-UI-SPEC "Warning" contract). A triangle
 * outline with a vertical tick and a dot — the universal caution symbol,
 * visually distinct from Check/Close at both 24px and 16px. Rendered at
 * 16x16 inside QuotaStateMarker via a width/height override; always
 * aria-hidden — the adjacent "near" text is the accessible content.
 */
export function Warning(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.5 21.5 20h-19L12 3.5Z" />
      <path d="M12 10v4" />
      <path d="M12 17h.01" />
    </Icon>
  );
}

export function Archive(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3.5" y="4.5" width="17" height="4" rx="1" />
      <path d="M5 8.5V18a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18V8.5" />
      <path d="M10 12h4" />
    </Icon>
  );
}

/**
 * The connectivity-lost glyph for OfflineBanner (D-01/D-02, 04-UI-SPEC).
 * Three concentric signal arcs rising bottom-left to top-right, like a
 * Wi-Fi/cellular-strength glyph, with a single diagonal strike-through —
 * the universal "no signal / offline" symbol, visually distinct from
 * Warning's triangle at both 24px and 16px. Always aria-hidden — the
 * adjacent banner text is the accessible content.
 */
export function OfflineIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 17h.01" />
      <path d="M8.5 13.5a6.5 6.5 0 0 1 4-1.5" />
      <path d="M12 9a10.5 10.5 0 0 1 7.5 3.1" />
      <path d="M3 3l18 18" />
    </Icon>
  );
}

/**
 * The system share-sheet glyph (D-07, 04-UI-SPEC). An upward arrow above an
 * open-topped rounded rectangle ("tray") — the standard iOS/Android share
 * affordance, so the iOS instructional banner's icon matches what the parent
 * will actually tap. Used decoratively (aria-hidden) in the iOS InstallPrompt
 * banner.
 */
export function Share(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12" />
    </Icon>
  );
}

/* --- Navigation glyphs (bottom bar) --- */

export function OverviewIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 13 12 5l8 8" />
      <path d="M6 11v8h12v-8" />
    </Icon>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3.5v2.2M12 18.3v2.2M4.6 7.8l1.9 1.1M17.5 15.1l1.9 1.1M4.6 16.2l1.9-1.1M17.5 8.9l1.9-1.1" />
    </Icon>
  );
}

export function HistoryIcon(props: IconProps) {
  // A log of days: three rows, each a leading tick/bullet plus a rule line.
  // Visually distinct from OverviewIcon (a house) and ChildrenIcon (two heads)
  // at 24px.
  return (
    <Icon {...props}>
      <path d="M5 7h.01M5 12h.01M5 17h.01" />
      <path d="M9.5 7h9M9.5 12h9M9.5 17h9" />
    </Icon>
  );
}

export function ChildrenIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="8.5" cy="7" r="2.6" />
      <circle cx="16" cy="8.5" r="2.1" />
      <path d="M4 19v-1.5a4.5 4.5 0 0 1 9 0V19" />
      <path d="M14 19v-1a3.8 3.8 0 0 1 6 0v1" />
    </Icon>
  );
}
