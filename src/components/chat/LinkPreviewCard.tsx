import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Link2, Play, Users } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { extractInviteCodeFromInput, PublicGroupInvitePreview } from '../../lib/groupInvites';
import { fetchLinkPreview, LinkPreviewData, sanitizeHttpUrl } from '../../services/linkPreviewService';
import { VerificationBadge } from '../common/VerificationBadge';

interface LinkPreviewCardProps {
  url: string;
  isMine?: boolean;
}

function getLocalInviteCodeIfMatching(rawUrl: string): string | null {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    const isSameOrigin =
      typeof window !== 'undefined' && parsed.origin === window.location.origin;
    const hostLower = parsed.hostname.toLowerCase();
    const isAppHost = hostLower.includes('tashaan') || hostLower.includes('tashan') || hostLower.includes('gupshup');
    if (!isSameOrigin && !isAppHost) return null;

    const pathMatch = /^\/join\/([a-z0-9_-]{6,24})\/?$/i.exec(parsed.pathname);
    if (pathMatch?.[1]) {
      return extractInviteCodeFromInput(pathMatch[1]) || null;
    }
    const joinParam = parsed.searchParams.get('join');
    if (!joinParam) return null;
    return extractInviteCodeFromInput(joinParam) || null;
  } catch {
    return null;
  }
}

export function LinkPreviewCard({ url, isMine = false }: LinkPreviewCardProps) {
  const { lookupGroupInvite } = useApp();
  const safeUrl = sanitizeHttpUrl(url);
  const localInviteCode = safeUrl ? getLocalInviteCodeIfMatching(safeUrl) : null;

  const [loading, setLoading] = useState(Boolean(safeUrl));
  const [preview, setPreview] = useState<LinkPreviewData | null>(null);
  const [invitePreview, setInvitePreview] = useState<PublicGroupInvitePreview | null>(null);
  const [imgError, setImgError] = useState(false);
  const [faviconError, setFaviconError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setImgError(false);
    setFaviconError(false);

    if (!safeUrl) {
      setLoading(false);
      setPreview(null);
      setInvitePreview(null);
      return;
    }

    if (localInviteCode) {
      setLoading(true);
      setPreview(null);
      void lookupGroupInvite(localInviteCode).then((res) => {
        if (cancelled) return;
        setInvitePreview(res.invite);
        setLoading(false);
      });
      return () => {
        cancelled = true;
      };
    }

    setInvitePreview(null);
    setLoading(true);
    void fetchLinkPreview(safeUrl).then((data) => {
      if (cancelled) return;
      setPreview(data);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [localInviteCode, lookupGroupInvite, safeUrl]);

  if (!safeUrl) return null;

  if (localInviteCode && invitePreview) {
    const initials = (invitePreview.groupName || 'G')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');

    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          window.dispatchEvent(
            new CustomEvent('gupshup:open-invite', { detail: { code: invitePreview.code } })
          );
        }}
        className={`mt-2 w-full max-w-[280px] text-left rounded-xl overflow-hidden border transition-colors ${
          isMine
            ? 'bg-black/25 hover:bg-black/35 border-white/20'
            : 'bg-[#0b0d14]/85 hover:bg-[#10131e] border-white/15'
        } p-3 flex items-center gap-3`}
      >
        {invitePreview.groupAvatar && !imgError ? (
          <img
            src={invitePreview.groupAvatar}
            alt={invitePreview.groupName}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-11 h-11 rounded-xl object-cover shrink-0 border border-white/10"
          />
        ) : (
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-xs font-extrabold text-white shrink-0">
            {initials || 'G'}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold text-fuchsia-300 flex items-center gap-1">
            <Link2 className="w-3 h-3 shrink-0" />
            <span>Group Invite</span>
          </div>
          <div className="text-xs font-bold text-white truncate flex items-center gap-1 mt-0.5">
            <span className="truncate">{invitePreview.groupName}</span>
            <VerificationBadge tier={invitePreview.verifiedTier} size="xs" />
          </div>
          <div className="text-[11px] text-zinc-300/80 flex items-center gap-1 mt-0.5 font-mono-num">
            <Users className="w-3 h-3 text-zinc-400 shrink-0" />
            <span className="font-sans">
              {invitePreview.memberCount} members ·{' '}
              {invitePreview.viewerStatus === 'member'
                ? 'Joined'
                : invitePreview.requireApproval
                ? 'Request to join'
                : 'Tap to join'}
            </span>
          </div>
        </div>
      </button>
    );
  }

  if (loading) {
    let hostLabel = '';
    try {
      hostLabel = new URL(safeUrl).hostname.replace(/^www\./i, '');
    } catch {
      hostLabel = 'link';
    }
    return (
      <div
        className={`mt-2 w-full max-w-[280px] rounded-xl border p-2.5 space-y-1.5 ${
          isMine ? 'bg-black/20 border-white/15' : 'bg-black/30 border-white/10'
        }`}
      >
        <div className="flex items-center gap-1.5 text-[10px] text-zinc-300/70">
          <Globe className="w-3 h-3 shrink-0" />
          <span className="truncate">{hostLabel}</span>
        </div>
        <div className="h-3 w-4/5 rounded bg-white/10 animate-pulse" />
        <div className="h-2.5 w-3/5 rounded bg-white/5 animate-pulse" />
      </div>
    );
  }

  if (!preview) return null;

  const hasImage = Boolean(preview.image && !imgError);

  return (
    <a
      href={preview.finalUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`mt-2 block w-full max-w-[290px] rounded-xl overflow-hidden border transition-colors text-left ${
        isMine
          ? 'bg-black/25 hover:bg-black/35 border-white/20'
          : 'bg-[#0b0d14]/85 hover:bg-[#10131e] border-white/15'
      }`}
    >
      {hasImage && preview.image && (
        <div className="relative w-full h-36 bg-black/40 overflow-hidden">
          <img
            src={preview.image}
            alt={preview.title || preview.domain}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
          {preview.kind === 'video' && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/25">
              <span className="w-9 h-9 rounded-full bg-black/70 border border-white/25 flex items-center justify-center text-white">
                <Play className="w-4 h-4 ml-0.5 fill-current" />
              </span>
            </span>
          )}
        </div>
      )}

      <div className="p-2.5 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-300/80">
          <span className="flex items-center gap-1.5 min-w-0">
            {preview.favicon && !faviconError ? (
              <img
                src={preview.favicon}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setFaviconError(true)}
                className="w-3.5 h-3.5 rounded-sm object-contain shrink-0"
              />
            ) : (
              <Globe className="w-3 h-3 text-zinc-400 shrink-0" />
            )}
            <span className="truncate font-semibold">
              {preview.siteName || preview.domain}
              {preview.siteName && preview.siteName.toLowerCase() !== preview.domain.toLowerCase()
                ? ` · ${preview.domain}`
                : ''}
            </span>
          </span>
          <ExternalLink className="w-3 h-3 text-zinc-400 shrink-0" />
        </div>

        <div className="text-xs font-bold text-white leading-snug line-clamp-2">
          {preview.title || preview.domain}
        </div>

        {preview.description && (
          <div className="text-[11px] text-zinc-300/80 leading-relaxed line-clamp-2">
            {preview.description}
          </div>
        )}
      </div>
    </a>
  );
}
