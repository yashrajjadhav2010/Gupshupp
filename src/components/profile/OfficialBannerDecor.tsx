import React from 'react';
import { VerificationBadge } from '../common/VerificationBadge';

interface OfficialBannerDecorProps {
  vibe?: string;
}

export function OfficialBannerDecor({ vibe }: OfficialBannerDecorProps) {
  return (
    <div className="relative h-24 sm:h-36 rounded-t-3xl bg-gradient-to-br from-[#231447] via-[#131029] to-[#0c1630] overflow-hidden border-b border-violet-400/20">
      {/* Subtle geometric dot matrix */}
      <div
        className="absolute inset-0 bg-[radial-gradient(rgba(192,132,252,0.18)_1px,transparent_1px)] [background-size:16px_16px] sm:[background-size:18px_18px] pointer-events-none"
        aria-hidden="true"
      />
      {/* Measured ambient glows */}
      <div
        className="absolute -top-12 -left-10 w-44 sm:w-56 h-44 sm:h-56 rounded-full bg-fuchsia-500/20 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-14 right-4 w-48 sm:w-60 h-48 sm:h-60 rounded-full bg-indigo-500/25 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Precision vector seal watermark on far right (pure geometry, zero text) */}
      <svg
        viewBox="0 0 120 120"
        className="absolute -right-3 -bottom-5 w-28 h-28 sm:w-44 sm:h-44 opacity-[0.14] pointer-events-none text-violet-300"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx="60" cy="60" r="38" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M44 61l11 11 22-23"
        />
      </svg>

      {/* Clean unboxed editorial official identifier bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 sm:px-6 pt-3 sm:pt-3.5">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-[11px] sm:text-xs text-violet-100/90">
          <VerificationBadge tier="gupshup" size="sm" />
          <span className="font-bold tracking-tight text-white truncate">
            Official Channel
          </span>
          <span className="hidden sm:inline text-violet-300/60" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline text-violet-200/75 truncate">
            Verified GupShup Account
          </span>
        </div>

        {vibe ? (
          <span className="text-[11px] font-medium text-violet-200/85 shrink-0 truncate max-w-[125px] sm:max-w-[180px]">
            {vibe}
          </span>
        ) : null}
      </div>
    </div>
  );
}
