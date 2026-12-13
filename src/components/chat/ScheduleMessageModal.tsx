import React, { useState } from 'react';
import { Clock, Send, X } from 'lucide-react';

interface ScheduleMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialText: string;
  onSchedule: (text: string, isoTime: string) => Promise<void>;
}

export function ScheduleMessageModal({
  isOpen,
  onClose,
  initialText,
  onSchedule,
}: ScheduleMessageModalProps) {
  const defaultDate = new Date(Date.now() + 10 * 60 * 1000);
  const localIso = new Date(defaultDate.getTime() - defaultDate.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);

  const [text, setText] = useState(initialText);
  const [dateTime, setDateTime] = useState(localIso);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !dateTime) return;
    await onSchedule(text.trim(), new Date(dateTime).toISOString());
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
          onChange={(e) => setText(e.target.value)}
          placeholder="Write the message to deliver later..."
          required
          className="w-full px-4 py-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
        />

        <div>
          <label className="block text-xs font-semibold text-zinc-400 mb-1.5">
            Delivery Date & Time
          </label>
          <input
            type="datetime-local"
            value={dateTime}
            onChange={(e) => setDateTime(e.target.value)}
            required
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white focus:outline-none focus:border-violet-500"
          />
        </div>

        <button
          type="submit"
          className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
        >
          <Send className="w-4 h-4" />
          <span>Schedule Delivery</span>
        </button>
      </form>
    </div>
  );
}
