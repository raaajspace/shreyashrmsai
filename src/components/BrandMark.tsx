import { useState } from 'react';
import shreyasGroupBlackLogo from '../assets/logos/shreyas_group_black_logo.png';
import shreyasSquadLogo from '../assets/logos/shreyas_squad_logo.png';

interface BrandMarkProps {
  variant?: 'group' | 'squad';
  size?: number;
  className?: string;
}

export function BrandMark({
  variant = 'group',
  size = 36,
  className = '',
}: BrandMarkProps) {
  const [failed, setFailed] = useState(false);
  const src = variant === 'squad' ? shreyasSquadLogo : shreyasGroupBlackLogo;
  const alt = variant === 'squad' ? 'Shreyas Squad' : 'Shreyas Group';

  if (failed) {
    return (
      <span
        className={`font-display font-extrabold tracking-[-0.03em] text-[#1f1f1f] whitespace-nowrap ${className}`}
        style={{ fontSize: Math.max(14, Math.round(size * 0.52)) }}
      >
        {alt}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ height: size }}
      className={`w-auto object-contain shrink-0 select-none ${className}`}
    />
  );
}
