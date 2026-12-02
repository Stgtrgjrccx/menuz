import React from 'react';
import { Award, Crown, Medal, Utensils } from 'lucide-react';
import { Tier } from '../utils/tiers';

const ICON = { taster: Utensils, regular: Medal, gourmand: Award, legend: Crown } as const;

/**
 * A metal medal that sits next to a diner's name. One simple shape (a six-sided medal), four metals:
 * bronze, silver, gold, and a rare emerald-and-flame for the top level. Not a tick, and not blue.
 */
export const TierBadge: React.FC<{ tier: Tier; size?: number; title?: boolean; locked?: boolean }> = ({ tier, size = 20, title = true, locked }) => {
  const Icon = ICON[tier.id];
  const gid = `tb-${tier.id}-${size}-${locked ? 'l' : 'u'}`;
  const big = size >= 40;
  return (
    <span
      className="relative inline-flex items-center justify-center align-middle shrink-0"
      style={{
        width: size,
        height: size,
        filter: locked ? 'saturate(.8) brightness(.96) opacity(.88)' : `drop-shadow(0 ${Math.max(1, size * 0.06)}px ${Math.max(2, size * 0.18)}px ${tier.glow})`
      }}
      role="img"
      aria-label={`${tier.name} level`}
      title={title ? `${tier.name} level` : undefined}
    >
      <svg viewBox="0 0 24 24" width={size} height={size} className="absolute inset-0" aria-hidden>
        <defs>
          <linearGradient id={`${gid}-body`} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor={tier.colors[0]} />
            <stop offset="0.45" stopColor={tier.colors[1]} />
            <stop offset="1" stopColor={tier.colors[2]} />
          </linearGradient>
          <linearGradient id={`${gid}-rim`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={tier.rim[0]} />
            <stop offset="1" stopColor={tier.rim[1]} />
          </linearGradient>
          <linearGradient id={`${gid}-gloss`} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* rim */}
        <path d="M12 0.9 21.6 6.45v11.1L12 23.1 2.4 17.55V6.45z" fill={`url(#${gid}-rim)`} />
        {/* body */}
        <path d="M12 2.3 20.4 7.15v9.7L12 21.7 3.6 16.85v-9.7z" fill={`url(#${gid}-body)`} />
        {/* fine inner line */}
        <path d="M12 3.6 19.3 7.8v8.4L12 20.4 4.7 16.2V7.8z" fill="none" stroke="#fff" strokeOpacity="0.38" strokeWidth="0.45" />
        {/* gloss */}
        <path d="M12 2.3 20.4 7.15v3.2C16.6 9 8 10.6 3.6 12.1V7.15z" fill={`url(#${gid}-gloss)`} />
      </svg>
      <Icon className="relative text-white" style={{ width: size * 0.46, height: size * 0.46, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.35))' }} strokeWidth={2.5} />
      {big && !locked && tier.id === 'legend' && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-white animate-ping" style={{ opacity: 0.8 }} aria-hidden />}
    </span>
  );
};
