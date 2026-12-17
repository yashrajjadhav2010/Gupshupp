import React from 'react';
import { Megaphone, X } from 'lucide-react';
import { OfficialAlertComposer } from './OfficialAlertComposer';

interface OfficialAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  authenticatedEmail?: string;
}

export function OfficialAlertModal({
  isOpen,
  onClose,
  authenticatedEmail,
}: OfficialAlertModalProps) {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-3xl bg-[#0a0c13] border border-white/10 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[90dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5" />
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Megaphone className="w-4 h-4 text-emerald-400" />
            <span>Official GupShup Alert Broadcast</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close official broadcast composer"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <OfficialAlertComposer
            mode="official"
            authenticatedEmail={authenticatedEmail}
          />
        </div>
      </div>
    </div>
  );
}
