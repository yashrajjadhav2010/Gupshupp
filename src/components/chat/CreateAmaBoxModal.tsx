import React, { useState } from 'react';
import { EyeOff, Send, X } from 'lucide-react';
import { AMA_PROMPT_PRESETS, DEFAULT_AMA_PROMPT } from '../../lib/ama';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';

interface CreateAmaBoxModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (prompt: string) => Promise<void>;
}

export function CreateAmaBoxModal({ isOpen, onClose, onCreate }: CreateAmaBoxModalProps) {
  const [prompt, setPrompt] = useState(DEFAULT_AMA_PROMPT);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (containsRestrictedEmoji(prompt)) {
      notifyRestrictedEmoji();
      return;
    }
    const clean = prompt.trim().slice(0, 90) || DEFAULT_AMA_PROMPT;
    if (submitting) return;
    setSubmitting(true);
    try {
      await onCreate(clean);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <EyeOff className="w-4 h-4 text-fuchsia-400" />
            <span>Drop Anonymous Q&amp;A Box</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-zinc-300">Prompt</label>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(sanitizeRestrictedInput(e.target.value).value.slice(0, 90))}
              placeholder={DEFAULT_AMA_PROMPT}
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/15 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {AMA_PROMPT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setPrompt(preset)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                  prompt === preset
                    ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                    : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.08]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 text-white text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-all"
          >
            <Send className="w-4 h-4" />
            <span>Drop Q&amp;A Box in Chat</span>
          </button>
        </form>
      </div>
    </div>
  );
}
