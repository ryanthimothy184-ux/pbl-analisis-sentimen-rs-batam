import type { ReactNode, SVGProps } from "react";

// Ikon garis 2 px, ujung membulat — Lucide (https://lucide.dev), satu set.
// Ikon bertanda "wireframe" diambil persis dari set milik pengguna (ANS icon-set-2026-11-01);
// warna hardcode #374151/#000 diganti currentColor agar mengikuti warna teks tema.
export function Icon({
  children,
  size = 20,
  ...rest
}: SVGProps<SVGSVGElement> & { children: ReactNode; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IcUser = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </Icon>
);

export const IcChat = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719" />
  </Icon>
);

// wireframe: icon-arrow-up-send (viewBox 32)
export const IcUpload = ({
  size = 32,
  ...p
}: SVGProps<SVGSVGElement> & { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" {...p}>
    <path
      d="M16 4V20M9.33333 10.6667L16 4L22.6667 10.6667M28 20V25.3333C28 26.0406 27.719 26.7189 27.219 27.219C26.7189 27.719 26.0406 28 25.3333 28H6.66667C5.95942 28 5.28115 27.719 4.78105 27.219C4.28095 26.7189 4 26.0406 4 25.3333V20"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);

export const IcList = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="M3 5h.01" />
    <path d="M3 12h.01" />
    <path d="M3 19h.01" />
    <path d="M8 5h13" />
    <path d="M8 12h13" />
    <path d="M8 19h13" />
  </Icon>
);

export const IcChart = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="M3 3v16a2 2 0 0 0 2 2h16" />
    <path d="M7 16h8" />
    <path d="M7 11h12" />
    <path d="M7 6h3" />
  </Icon>
);

export const IcDownload = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="M12 15V3" />
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="m7 10 5 5 5-5" />
  </Icon>
);

export const IcLogout = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
  </Icon>
);

export const IcAlert = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </Icon>
);

export const IcSearch = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="m21 21-4.34-4.34" />
    <circle cx="11" cy="11" r="8" />
  </Icon>
);

// wireframe: icon-caret-down-solid
export const IcCaretDown = (p: SVGProps<SVGSVGElement>) => (
  <svg width={12} height={11} viewBox="0 0 12 11" aria-hidden="true" {...p}>
    <path d="M0 0H12L6 11Z" fill="currentColor" />
  </svg>
);

// wireframe: icon-black-circle — titik badge NETRAL
export const IcDot = (p: SVGProps<SVGSVGElement>) => (
  <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true" {...p}>
    <circle cx={6} cy={6} r={6} fill="currentColor" />
  </svg>
);

// wireframe: icon-checkmark-circle (belum terpakai, siap untuk state sukses)
export const IcCheckCircle = (p: SVGProps<SVGSVGElement>) => (
  <svg width={22} height={22} viewBox="0 0 22 22" fill="none" aria-hidden="true" {...p}>
    <path
      d="M8.00056 11.0008L10.0007 13.001L14.001 9.00064M21.0016 11.0008C21.0016 16.5241 16.5241 21.0016 11.0008 21.0016C5.47751 21.0016 1 16.5241 1 11.0008C1 5.47751 5.47751 1 11.0008 1C16.5241 1 21.0016 5.47751 21.0016 11.0008Z"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
    />
  </svg>
);

// wireframe: icon-divider-line (belum terpakai, siap untuk pemisah)
export const IcDivider = (p: SVGProps<SVGSVGElement>) => (
  <svg width={61} height={2} viewBox="0 0 61 2" fill="none" aria-hidden="true" {...p}>
    <rect width={61} height={2} fill="currentColor" />
  </svg>
);

export const IcStar = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
  </Icon>
);

export const IcX = (p: SVGProps<SVGSVGElement> & { size?: number }) => (
  <Icon {...p}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </Icon>
);
