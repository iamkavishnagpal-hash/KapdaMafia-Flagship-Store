'use client';

import React, { useEffect, useState, useRef } from 'react';

export type BellaMood =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'working'
  | 'happy'
  | 'mischief';

interface BellaCatAvatarProps {
  mood?: BellaMood;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  interactive?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 28,
  sm: 38,
  md: 64,
  lg: 112,
  xl: 164,
};

/**
 * BELLA — Black Persian naughty male cat & Chief of Staff.
 * Original vector sculpture with expressive amber-gold eyes, cursor tracking,
 * blinking, breathing, ear twitches, and tail sway. Respects prefers-reduced-motion.
 */
export function BellaCatAvatar({
  mood = 'idle',
  size = 'md',
  interactive = true,
  className = '',
}: BellaCatAvatarProps) {
  const px = SIZE_MAP[size];
  const svgRef = useRef<SVGSVGElement>(null);
  const [pupilOffset, setPupilOffset] = useState({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);
  const [poke, setPoke] = useState(false);

  // Periodic natural blink
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const delay = 2600 + Math.random() * 3400;
      timeout = setTimeout(() => {
        setBlink(true);
        setTimeout(() => setBlink(false), 140);
        schedule();
      }, delay);
    };
    schedule();
    return () => clearTimeout(timeout);
  }, []);

  // Gentle cursor eye-tracking (subtle, disabled for reduced-motion)
  useEffect(() => {
    if (!interactive || typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const onMove = (e: MouseEvent) => {
      if (!svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const maxShift = 2.4;
      setPupilOffset({
        x: (dx / dist) * Math.min(maxShift, dist / 90),
        y: (dy / dist) * Math.min(maxShift, dist / 90),
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [interactive]);

  const effectiveMood: BellaMood = poke ? 'mischief' : mood;

  const isSquint =
    effectiveMood === 'thinking' || effectiveMood === 'mischief' || effectiveMood === 'happy';
  const eyeScaleY = blink ? 0.08 : isSquint ? 0.72 : effectiveMood === 'listening' ? 1.12 : 1;

  const accentGlow =
    effectiveMood === 'working'
      ? '#7BD499'
      : effectiveMood === 'thinking'
      ? '#E5B24E'
      : effectiveMood === 'mischief'
      ? '#D96B4F'
      : '#D4A24C';

  return (
    <button
      type="button"
      onClick={() => {
        if (!interactive) return;
        setPoke(true);
        setTimeout(() => setPoke(false), 900);
      }}
      aria-label={`BELLA Chief of Staff (${effectiveMood})`}
      title="BELLA — Click to poke the boss"
      className={`bella-avatar-btn relative inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7BD499] ${
        interactive ? 'cursor-pointer' : 'cursor-default'
      } ${className}`}
      style={{ width: px, height: px }}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 120 120"
        width={px}
        height={px}
        className={`bella-svg bella-mood-${effectiveMood} overflow-visible`}
        role="img"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="bella-fur-main" cx="42%" cy="32%" r="68%">
            <stop offset="0%" stopColor="#2F3338" />
            <stop offset="55%" stopColor="#17191C" />
            <stop offset="100%" stopColor="#0C0D0F" />
          </radialGradient>
          <radialGradient id="bella-fur-ruff" cx="50%" cy="25%" r="75%">
            <stop offset="0%" stopColor="#3B4046" />
            <stop offset="65%" stopColor="#1A1C1F" />
            <stop offset="100%" stopColor="#0D0E10" />
          </radialGradient>
          <radialGradient id="bella-eye-amber" cx="40%" cy="38%" r="65%">
            <stop offset="0%" stopColor="#FFE699" />
            <stop offset="55%" stopColor="#E0A639" />
            <stop offset="100%" stopColor="#9C6514" />
          </radialGradient>
        </defs>

        {/* Subtle ambient status halo */}
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={accentGlow}
          strokeOpacity={effectiveMood === 'idle' ? 0.14 : 0.42}
          strokeWidth={effectiveMood === 'working' || effectiveMood === 'thinking' ? 2 : 1.2}
          strokeDasharray={effectiveMood === 'working' ? '10 6' : undefined}
          className={effectiveMood === 'working' ? 'bella-spin-slow' : ''}
        />

        {/* Tail (behind body) */}
        <path
          d="M 88 86 C 108 82, 114 60, 102 48 C 96 42, 90 48, 95 54"
          fill="none"
          stroke="#16181B"
          strokeWidth="9"
          strokeLinecap="round"
          className="bella-tail"
        />

        {/* Fluffy Persian chest & breathing shoulders */}
        <g className="bella-breathe">
          <ellipse cx="60" cy="88" rx="33" ry="22" fill="url(#bella-fur-ruff)" />
          {/* Plush collar ruff tufts */}
          <path
            d="M 32 76 Q 40 94 60 95 Q 80 94 88 76 Q 78 82 60 83 Q 42 82 32 76 Z"
            fill="#26292E"
            opacity="0.72"
          />
          {/* Minimalist brass owner-approved crest tag */}
          <circle cx="60" cy="92" r="4.2" fill="#D4A24C" stroke="#17191C" strokeWidth="1.2" />
        </g>

        {/* Head group */}
        <g className="bella-head">
          {/* Left Ear */}
          <g className="bella-ear-left">
            <path d="M 28 45 L 22 18 L 47 32 Z" fill="url(#bella-fur-main)" />
            <path d="M 31 41 L 27 24 L 42 33 Z" fill="#2A2628" opacity="0.75" />
          </g>
          {/* Right Ear */}
          <g className="bella-ear-right">
            <path d="M 92 45 L 98 18 L 73 32 Z" fill="url(#bella-fur-main)" />
            <path d="M 89 41 L 93 24 L 78 33 Z" fill="#2A2628" opacity="0.75" />
          </g>

          {/* Wide fluffy Persian cheeks & round cranium */}
          <ellipse cx="60" cy="54" rx="36" ry="29" fill="url(#bella-fur-main)" />
          {/* Cheek floof left & right */}
          <ellipse cx="29" cy="60" rx="11" ry="12" fill="#1B1D21" />
          <ellipse cx="91" cy="60" rx="11" ry="12" fill="#1B1D21" />
          {/* Soft crown sheen */}
          <ellipse cx="52" cy="34" rx="15" ry="6" fill="#FFFFFF" opacity="0.06" />

          {/* Expressive Eyes */}
          <g style={{ transformOrigin: '45px 53px', transform: `scaleY(${eyeScaleY})`, transition: 'transform 110ms ease' }}>
            <ellipse cx="45" cy="53" rx="9.5" ry="9" fill="url(#bella-eye-amber)" />
            <ellipse
              cx={45 + pupilOffset.x}
              cy={53 + pupilOffset.y}
              rx={effectiveMood === 'mischief' ? 2.4 : effectiveMood === 'listening' ? 4.8 : 3.6}
              ry={effectiveMood === 'listening' ? 6.6 : 6.1}
              fill="#0A0B0D"
            />
            <circle cx={42 + pupilOffset.x * 0.4} cy={49.5 + pupilOffset.y * 0.4} r="2.2" fill="#FFFFFF" opacity="0.92" />
            <circle cx={47.5 + pupilOffset.x * 0.3} cy={55.5} r="0.9" fill="#FFFFFF" opacity="0.5" />
          </g>

          <g style={{ transformOrigin: '75px 53px', transform: `scaleY(${eyeScaleY})`, transition: 'transform 110ms ease' }}>
            <ellipse cx="75" cy="53" rx="9.5" ry="9" fill="url(#bella-eye-amber)" />
            <ellipse
              cx={75 + pupilOffset.x}
              cy={53 + pupilOffset.y}
              rx={effectiveMood === 'mischief' ? 2.4 : effectiveMood === 'listening' ? 4.8 : 3.6}
              ry={effectiveMood === 'listening' ? 6.6 : 6.1}
              fill="#0A0B0D"
            />
            <circle cx={72 + pupilOffset.x * 0.4} cy={49.5 + pupilOffset.y * 0.4} r="2.2" fill="#FFFFFF" opacity="0.92" />
            <circle cx={77.5 + pupilOffset.x * 0.3} cy={55.5} r="0.9" fill="#FFFFFF" opacity="0.5" />
          </g>

          {/* Naughty brow slant when thinking/mischief */}
          {(effectiveMood === 'thinking' || effectiveMood === 'mischief') && (
            <>
              <path d="M 35 42 L 52 46" stroke="#0C0D0F" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M 85 42 L 68 46" stroke="#0C0D0F" strokeWidth="3.2" strokeLinecap="round" />
            </>
          )}

          {/* Tiny dark Persian flat nose */}
          <path d="M 56.5 61.5 Q 60 59.5 63.5 61.5 Q 61.5 64.8 60 65.2 Q 58.5 64.8 56.5 61.5 Z" fill="#3E363A" />

          {/* Expressive mouth */}
          {effectiveMood === 'speaking' ? (
            <ellipse cx="60" cy="69.5" rx="3.8" ry="2.8" fill="#5A393E" className="bella-talk" />
          ) : effectiveMood === 'mischief' ? (
            <path d="M 53 68 Q 60 72.5 68 66.5" fill="none" stroke="#8C8F94" strokeWidth="1.5" strokeLinecap="round" />
          ) : (
            <path d="M 54 67.5 Q 57 70.5 60 67.5 Q 63 70.5 66 67.5" fill="none" stroke="#6E7278" strokeWidth="1.4" strokeLinecap="round" />
          )}

          {/* Fine whiskers */}
          <g stroke="#6E737A" strokeWidth="0.9" strokeLinecap="round" opacity="0.55" className="bella-whiskers">
            <line x1="28" y1="63" x2="10" y2="60" />
            <line x1="27" y1="67" x2="9" y2="68" />
            <line x1="92" y1="63" x2="110" y2="60" />
            <line x1="93" y1="67" x2="111" y2="68" />
          </g>
        </g>
      </svg>
    </button>
  );
}
