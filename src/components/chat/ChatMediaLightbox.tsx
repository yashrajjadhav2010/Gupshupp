import React, { useEffect } from 'react';
import { Download, Reply, X } from 'lucide-react';
import { Message } from '../../types';

interface ChatMediaLightboxProps {
  message: Message | null;
  senderName: string;
  onClose: () => void;
  onReply?: (msg: Message) => void;
}

export function ChatMediaLightbox({
  message,
  senderName,
  onClose,
  onReply,
}: ChatMediaLightboxProps) {
  useEffect(() => {
    if (!message) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [message, onClose]);

  if (!message || !message.media_url) return null;

  const isDoodle = message.type === 'doodle';
  const timeStr = new Date(message.created_at).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleDownload = async () => {
    if (!message.media_url) return;
    try {
      const res = await fetch(message.media_url);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `tashaan-${isDoodle ? 'doodle' : 'photo'}-${message.id.slice(-6)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      const a = document.createElement('a');
      a.href = message.media_url;
      a.download = `tashaan-${isDoodle ? 'doodle' : 'photo'}.png`;
      a.click();
    }
  };

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isDoodle ? 'Doodle preview' : 'Photo preview'}
      className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex flex-col justify-between p-3 sm:p-5"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex items-center justify-between gap-3 pt-[env(safe-area-inset-top)]"
      >
        <div className="min-w-0">
          <div className="text-sm font-bold text-white truncate">{senderName}</div>
          <div className="text-xs text-zinc-400 font-mono-num">{timeStr}</div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onReply && (
            <button
              type="button"
              onClick={() => {
                onReply(message);
                onClose();
              }}
              aria-label="Reply to media"
              className="min-w-[42px] min-h-[42px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Reply className="w-4 h-4" />
              <span className="hidden sm:inline">Reply</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleDownload()}
            aria-label="Download media"
            className="min-w-[42px] min-h-[42px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="min-w-[42px] min-h-[42px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center active:scale-95 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Media Stage */}
      <div className="flex-1 flex items-center justify-center min-h-0 py-4">
        <img
          src={message.media_url}
          alt={isDoodle ? 'Hand-drawn doodle' : 'Chat photo'}
          referrerPolicy="no-referrer"
          onClick={(e) => e.stopPropagation()}
          className="max-h-[80dvh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/10"
        />
      </div>

      {/* Caption */}
      {message.text ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="max-w-xl mx-auto px-4 py-2.5 rounded-2xl bg-[#11121A]/90 border border-white/10 text-sm text-zinc-100 text-center pb-[max(0.625rem,env(safe-area-inset-bottom))]"
        >
          {message.text}
        </div>
      ) : (
        <div className="h-2 pb-[env(safe-area-inset-bottom)]" />
      )}
    </div>
  );
}
