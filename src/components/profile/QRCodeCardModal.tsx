import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode, Share2, X } from 'lucide-react';
import { buildPublicProfileUrl, shareOrCopyLink } from '../../lib/publicLinks';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { UserProfile } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface QRCodeCardModalProps {
  isOpen: boolean;
  user: UserProfile | null;
  onClose: () => void;
}

export function QRCodeCardModal({ isOpen, user, onClose }: QRCodeCardModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);

  const shareUrl = user ? buildPublicProfileUrl(user.handle) : '';

  useEffect(() => {
    if (!isOpen || !shareUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#09090b',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, shareUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !user) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleNativeShare = async () => {
    const res = await shareOrCopyLink({
      url: shareUrl,
      title: `${user.display_name} (@${user.handle}) — Tashaan`,
      text: `Connect with me on Tashaan (@${user.handle})`,
    });
    if (res === 'copied' || res === 'shared') {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `tashaan-${user.handle}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs bg-[#11121A] border border-white/15 rounded-3xl overflow-hidden shadow-2xl"
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <QrCode className="w-4 h-4 text-fuchsia-400" />
            <span>Profile QR Card</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR card"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-center">
          <div className="flex items-center justify-center gap-2.5">
            <img
              src={optimizeCloudinaryUrl(
                user.avatar_url || getUserAvatarFallback(user.handle),
                { width: 120 }
              )}
              alt={user.display_name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-white/20 shrink-0"
            />
            <div className="text-left min-w-0">
              <div className="text-sm font-extrabold text-white truncate flex items-center gap-1">
                <span className="truncate">{user.display_name}</span>
                <VerificationBadge tier={getUserVerificationTier(user)} size="xs" />
              </div>
              <div className="text-xs text-fuchsia-300 font-semibold truncate">@{user.handle}</div>
            </div>
          </div>

          <div className="mx-auto w-52 h-52 rounded-2xl bg-white p-3 flex items-center justify-center shadow-lg shadow-fuchsia-950/30 ring-2 ring-fuchsia-500/30">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR code for @${user.handle}`}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <div className="text-xs text-zinc-500 font-medium">Generating QR...</div>
            )}
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-[11px] font-mono text-fuchsia-200 truncate">
            {shareUrl.replace(/^https?:\/\//i, '')}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="flex-1 min-h-[42px] px-3 py-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>{copiedLink ? 'Shared / Copied!' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              title="Copy link"
              aria-label="Copy profile link"
              className="min-h-[42px] px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center active:scale-[0.98] transition-all"
            >
              <Copy className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              title="Download QR PNG"
              aria-label="Download QR PNG"
              className="min-h-[42px] px-3 py-2 rounded-2xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1 active:scale-[0.98] transition-all"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
