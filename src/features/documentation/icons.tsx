import type { CSSProperties } from 'react';

type IconProps = {
  name: string;
  className?: string;
  style?: CSSProperties;
};

export function Icon({ name, className, style }: IconProps) {
  return (
    <svg
      className={className}
      style={{
        width: 16,
        height: 16,
        flex: 'none',
        stroke: 'currentColor',
        fill: 'none',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        ...style,
      }}
      aria-hidden="true"
      focusable="false"
    >
      <use href={`#${name}`} />
    </svg>
  );
}

export function IconSprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <symbol id="i-doc" viewBox="0 0 16 16">
        <path d="M3.5 1.5h6l3 3v10h-9z" />
        <path d="M9.5 1.5v3h3" />
        <path d="M5.5 8h5M5.5 10.5h5" />
      </symbol>
      <symbol id="i-queue" viewBox="0 0 16 16">
        <path d="M2 4h9M2 8h9M2 12h5" />
        <path d="M10.5 11.5l1.6 1.6L15 10" />
      </symbol>
      <symbol id="i-workflow" viewBox="0 0 16 16">
        <rect x="1" y="5" width="5" height="6" />
        <rect x="10" y="5" width="5" height="6" />
        <path d="M6 8h4" />
      </symbol>
      <symbol id="i-compare" viewBox="0 0 16 16">
        <path d="M8 1.5v13" />
        <path d="M4.5 5L1.5 8l3 3" />
        <path d="M11.5 5l3 3-3 3" />
      </symbol>
      <symbol id="i-batch" viewBox="0 0 16 16">
        <rect x="1.5" y="2" width="13" height="3.6" />
        <rect x="1.5" y="7" width="13" height="3.6" />
        <path d="M1.5 13.6h13" />
      </symbol>
      <symbol id="i-training" viewBox="0 0 16 16">
        <path d="M8 2L1.5 5.2 8 8.4l6.5-3.2z" />
        <path d="M4 7v3.6c0 1.2 1.8 2.1 4 2.1s4-.9 4-2.1V7" />
      </symbol>
      <symbol id="i-audit" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 4.4V8l2.6 1.6" />
      </symbol>
      <symbol id="i-reports" viewBox="0 0 16 16">
        <path d="M2.5 13.5V8M8 13.5V2.5M13.5 13.5V6" />
      </symbol>
      <symbol id="i-admin" viewBox="0 0 16 16">
        <path d="M2 5h12M2 11h12" />
        <circle cx="6" cy="5" r="1.9" />
        <circle cx="10.5" cy="11" r="1.9" />
      </symbol>
      <symbol id="i-search" viewBox="0 0 16 16">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.4 10.4L14 14" />
      </symbol>
      <symbol id="i-help" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6" />
        <path d="M6.2 6.2A1.9 1.9 0 1 1 8.5 8.9v1" />
        <path d="M8.5 11.9h.01" />
      </symbol>
      <symbol id="i-clock" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 4.4V8l2.6 1.6" />
      </symbol>
      <symbol id="i-seal" viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="5.6" />
        <path d="M8 4.2v7.6M4.2 8h7.6" />
      </symbol>
      <symbol id="i-stamp" viewBox="0 0 16 16">
        <rect x="2.2" y="2.2" width="11.6" height="11.6" />
        <path d="M5 6.2h6M5 9.4h3.6" />
      </symbol>
      <symbol id="i-arrow" viewBox="0 0 16 16">
        <path d="M2 8h11" />
        <path d="M9.2 4l4 4-4 4" />
      </symbol>
      <symbol id="i-check" viewBox="0 0 16 16">
        <path d="M2.6 8.6l3.4 3.4 7.4-8" />
      </symbol>
      <symbol id="i-x" viewBox="0 0 16 16">
        <path d="M3.6 3.6l8.8 8.8M12.4 3.6l-8.8 8.8" />
      </symbol>
      <symbol id="i-alert" viewBox="0 0 16 16">
        <path d="M8 2l6.4 12H1.6z" />
        <path d="M8 6.2v3.4M8 11.6h.01" />
      </symbol>
      <symbol id="i-filter" viewBox="0 0 16 16">
        <path d="M1.6 3h12.8l-5 6.1v4.4l-2.8-1.9V9.1z" />
      </symbol>
      <symbol id="i-plus" viewBox="0 0 16 16">
        <path d="M8 2.4v11.2M2.4 8h11.2" />
      </symbol>
      <symbol id="i-download" viewBox="0 0 16 16">
        <path d="M8 2v8" />
        <path d="M4.6 6.8L8 10.2l3.4-3.4" />
        <path d="M2.4 13.6h11.2" />
      </symbol>
      <symbol id="i-print" viewBox="0 0 16 16">
        <path d="M4.5 6V2.4h7V6" />
        <rect x="2.4" y="6" width="11.2" height="5" />
        <path d="M4.5 11v2.6h7V11" />
      </symbol>
      <symbol id="i-edit" viewBox="0 0 16 16">
        <path d="M11 2.4l2.6 2.6-8 8H3v-2.6z" />
        <path d="M9.6 3.8l2.6 2.6" />
      </symbol>
      <symbol id="i-lock" viewBox="0 0 16 16">
        <rect x="3" y="7" width="10" height="7" />
        <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" />
      </symbol>
      <symbol id="i-user" viewBox="0 0 16 16">
        <circle cx="8" cy="5.6" r="2.7" />
        <path d="M2.6 14c0-2.8 2.4-4.1 5.4-4.1s5.4 1.3 5.4 4.1" />
      </symbol>
      <symbol id="i-word" viewBox="0 0 16 16">
        <rect x="1.5" y="2.5" width="13" height="11" />
        <path d="M4.4 5.6L5.8 10.6 8 6.4l2.2 4.2 1.4-5" />
      </symbol>
      <symbol id="i-history" viewBox="0 0 16 16">
        <path d="M2.4 8a5.6 5.6 0 1 0 1.7-4" />
        <path d="M2 2v3.2h3.2" />
        <path d="M8 5.2V8l2.2 1.4" />
      </symbol>
      <symbol id="i-bell" viewBox="0 0 16 16">
        <path d="M4 6.8a4 4 0 1 1 8 0c0 3 1.2 4.2 1.2 4.2H2.8S4 9.8 4 6.8z" />
        <path d="M6.6 13a1.6 1.6 0 0 0 2.8 0" />
      </symbol>
    </svg>
  );
}
