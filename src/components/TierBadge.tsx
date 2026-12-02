import React from 'react';
import { Award, Crown, Medal, Utensils } from 'lucide-react';
import { Tier } from '../utils/tiers';

const ICON = { taster: Utensils, regular: Medal, gourmand: Award, legend: Crown } as const;

/** A small hexagon medal that sits next to a diner's name (like a verified mark, but its own shape and colours). */
export const TierBadge: React.FC<{ tier: Tier; size?: number; title?: boolean; locked?: boolean }> = ({ tier, size = 20, title = true, locked }) => {
  const Icon = ICON[tier.id];
  const gid = `tb-${tier.id}-${size}`;
  return (
    <span
      className="relative inline-flex items-center justify-center align-middle shrink-0"
      style={{ width: size, height: size, filter: locked ? 'grayscale(1) opacity(.45)' : undefined }}
      role="img"
      aria-label={`${tier.name} level`}
      title={title ? `${tier.name} level` : undefined}
    >
      <svg viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0" aria-hidden>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={tier.colors[0]} />
            <stop offset="1" stopColor={tier.colors[1]} />
          </linearGradient>
        </defs>
        <path d="M12 1.6 21 6.8v10.4L12 22.4 3 17.2V6.8z" fill={`url(#${gid})`} stroke="rgba(255,255,255,.85)" strokeWidth="1" strokeLinejoin="round" />
      </svg>
      <Icon className="relative text-white" style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2.4} />
    </span>
  );
};
