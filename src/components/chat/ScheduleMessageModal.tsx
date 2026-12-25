import React, { useEffect, useState } from 'react';
import { Clock, Loader2, Send, X } from 'lucide-react';
import {
  containsRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';

interface ScheduleMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialText: string;
  onSchedule: (text: string, isoTime: string) => Promise<void>;
}

function toLocalDateTimeInput(msOffset: number): string {
  const now = new Date();
  const extraMs = now.getSeconds() >= 40 && msOffset <= 120 * 1000 ? 60 * 1000 : 0;
  const target = new Date(now.getTime() + msOffset + extraMs);
  return new Date(target.getTime() - target.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

const PRESET_OFFSETS = [
  { label: '+1 min', ms: 60 * 1000 },
  { label: '+5 min', ms: 5 * 60 * 1000 },
  { label: '+15 min', ms: 15 * 60 * 1000 },
  { label: '+1 hr', ms: 60 * 60 * 1000 },
];

export function ScheduleMessageModal({
  isOpen,
  onClose,
  initialText,
  onSchedule,
}: ScheduleMessageModalProps) {
  const [text, setText] = useState(initialText);
  const [dateTime, setDateTime] = useState(() => toLocalDateTimeInput(5 * 60 * 1000));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setText(initialText);
    setDateTime(toLocalDateTimeInput(5 * 60 * 1000));
    setError('');
    setSubmitting(false);
  }, [isOpen, initialText]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Please write a message to schedule.');
      return;
    }
    if (containsRestrictedEmoji(trimmed)) {
      setError(RESTRICTED_EMOJI_ERROR);
      return;
    }
    if (!dateTime) {
      setError('Please choose a delivery date & time.');
      return;
    }

    const targetDate = new Date(dateTime);
    if (Number.isNaN(targetDate.getTime()) || targetDate.getTime() <= Date.now()) {
      setError('Please pick a time in the future.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSchedule(trimmed, targetDate.toISOString());
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not schedule message. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-4 shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Clock className="w-4 h-4 text-fuchsia-400" />
            <span>Schedule Message</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close schedule modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(sanitizeRestrictedInput(e.target.value, setError).value)}
          placeholder="Write the message to deliver later..."
          required
          className="w-full px-4 py-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
        />

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-zinc-400">
              Delivery Date & Time
            </label>
            <span className="text-[11px] text-zinc-500">Quick set</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {PRESET_OFFSETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setDateTime(toLocalDateTimeInput(preset.ms));
                  setError('');
                }}
                className="py-2 rounded-xl bg-white/5 hover:bg-violet-500/20 border border-white/10 hover:border-violet-400/40 text-xs font-semibold text-zinc-200 active:scale-95 transition-all"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <input
            type="datetime-local"
            value={dateTime}
            onChange={(e) => {
              setDateTime(e.target.value);
              setError('');
            }}
            required
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white focus:outline-none focus:border-violet-500"
          />
        </div>

        {error && (
          <p className="text-xs font-medium text-rose-400 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          <span>{submitting ? 'Scheduling...' : 'Schedule Delivery'}</span>
        </button>
      </form>
    </div>
  );
}
