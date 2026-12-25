import React, { useState } from 'react';
import { BarChart3, Plus, Send, Trash2, X } from 'lucide-react';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { PollData } from '../../types';

interface CreatePollModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreatePoll: (poll: PollData) => Promise<void>;
}

export function CreatePollModal({ isOpen, onClose, onCreatePoll }: CreatePollModalProps) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);

  if (!isOpen) return null;

  const handleAddOption = () => {
    if (options.length < 6) setOptions([...options, '']);
  };

  const handleRemoveOption = (idx: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== idx));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validOpts = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || validOpts.length < 2) return;
    if (containsRestrictedEmoji([question, validOpts])) {
      notifyRestrictedEmoji();
      return;
    }

    await onCreatePoll({
      question: question.trim(),
      options: validOpts.map((text, idx) => ({
        id: `opt_${idx}_${Date.now()}`,
        text,
        votes: [],
      })),
      allowMultiple,
    });
    setQuestion('');
    setOptions(['', '']);
    setAllowMultiple(false);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-4 shadow-2xl max-h-[86dvh] overflow-y-auto"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <BarChart3 className="w-4 h-4 text-fuchsia-400" />
            <span>Create Live Poll</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close poll creator"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(sanitizeRestrictedInput(e.target.value).value)}
          placeholder="Ask a question..."
          required
          className="w-full min-h-[46px] px-4 py-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
        />

        <div className="space-y-2">
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={opt}
                onChange={(e) => {
                  const next = [...options];
                  next[idx] = sanitizeRestrictedInput(e.target.value).value;
                  setOptions(next);
                }}
                placeholder={`Option ${idx + 1}`}
                required
                className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveOption(idx)}
                  aria-label="Remove option"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 active:scale-95 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button
              type="button"
              onClick={handleAddOption}
              className="min-h-[38px] px-1 text-xs font-semibold text-fuchsia-400 hover:text-fuchsia-300 flex items-center gap-1 pt-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Option</span>
            </button>
          )}
        </div>

        <label className="min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 cursor-pointer">
          <span className="text-xs font-medium text-zinc-300">Allow multiple answers</span>
          <input
            type="checkbox"
            checked={allowMultiple}
            onChange={(e) => setAllowMultiple(e.target.checked)}
            className="accent-fuchsia-500 w-4 h-4"
          />
        </label>

        <button
          type="submit"
          className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
        >
          <Send className="w-4 h-4" />
          <span>Send Poll</span>
        </button>
      </form>
    </div>
  );
}
