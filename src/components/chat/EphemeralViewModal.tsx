import React from 'react';
import { EyeOff, X } from 'lucide-react';
import { Message } from '../../types';

interface EphemeralViewModalProps {
  message: Message | null;
  onClose: () => void;
}

export function EphemeralViewModal({ message, onClose }: EphemeralViewModalProps) {
  if (!message) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] select-none"
    >
      <div className="w-full max-w-lg flex items-center justify-between gap-3 mb-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 min-w-0">
          <EyeOff className="w-4 h-4 shrink-0" />
          <span className="truncate">View-Once Ephemeral Message — Disappears on close</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close ephemeral message"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 active:scale-95 transition-all shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-[#11121A] border border-white/15 p-4 sm:p-5 flex flex-col items-center gap-4 shadow-2xl"
      >
        {message.media_url && (
          <img
            src={message.media_url}
            alt="View-once media"
            referrerPolicy="no-referrer"
            className="max-h-[62dvh] w-auto rounded-2xl object-contain"
          />
        )}
        {message.text && (
          <p className="text-base font-medium text-white text-center">{message.text}</p>
        )}
      </div>
    </div>
  );
}
