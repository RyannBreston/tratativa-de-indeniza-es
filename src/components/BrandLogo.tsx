import React from 'react';

interface BrandLogoProps {
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = 'w-9 h-9' }) => {
  const uid = React.useId().replace(/:/g, '');
  const bgId = `ti-bg-${uid}`;
  const glowId = `ti-glow-${uid}`;
  const accentId = `ti-accent-${uid}`;
  const borderId = `ti-border-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="24" y1="16" x2="488" y2="496" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B1220" />
          <stop offset="55%" stopColor="#111C35" />
          <stop offset="100%" stopColor="#0E2A3A" />
        </linearGradient>
        <radialGradient id={glowId} cx="76%" cy="24%" r="60%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#10B981" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#0B1220" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={accentId} x1="342" y1="144" x2="398" y2="368" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <linearGradient id={borderId} x1="40" y1="24" x2="472" y2="488" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.26" />
          <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#10B981" stopOpacity="0.30" />
        </linearGradient>
      </defs>

      <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#${bgId})`} />
      <rect x="16" y="16" width="480" height="480" rx="116" fill={`url(#${glowId})`} />
      <rect x="20" y="20" width="472" height="472" rx="112" stroke={`url(#${borderId})`} strokeWidth="5" />

      <rect x="114" y="144" width="196" height="54" rx="16" fill="#F8FAFC" />
      <rect x="185" y="144" width="54" height="224" rx="16" fill="#F8FAFC" />
      <rect x="342" y="144" width="56" height="54" rx="16" fill="#38BDF8" />
      <rect x="342" y="224" width="56" height="144" rx="16" fill={`url(#${accentId})`} />
    </svg>
  );
};
