import React, { useMemo, useState } from 'react';
import { CalendarClock, MapPin, Sparkles, X } from 'lucide-react';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { ChatEventData, EventAccentId } from '../../types';

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateEvent: (event: ChatEventData) => Promise<void>;
}

const EVENT_PRESETS = [
  { emoji: '🎬', title: 'Movie Night', accent: 'violet' as EventAccentId },
  { emoji: '🎂', title: 'Birthday Bash', accent: 'sunset' as EventAccentId },
  { emoji: '☕', title: 'Coffee Hangout', accent: 'emerald' as EventAccentId },
  { emoji: '🎮', title: 'Squad Game Night', accent: 'sky' as EventAccentId },
  { emoji: '🎵', title: 'Live Gig / Concert', accent: 'violet' as EventAccentId },
];

const EVENT_EMOJIS = ['🎉', '🎬', '🎂', '☕', '🎮', '🎵', '✈️', '🍕', '⚽', '🌙'];

const ACCENT_OPTIONS: { id: EventAccentId; label: string; swatch: string }[] = [
  { id: 'violet', label: 'Violet', swatch: 'from-violet-600 via-fuchsia-600 to-pink-500' },
  { id: 'sunset', label: 'Sunset', swatch: 'from-amber-500 via-orange-500 to-rose-500' },
  { id: 'emerald', label: 'Emerald', swatch: 'from-emerald-500 via-teal-500 to-cyan-500' },
  { id: 'sky', label: 'Midnight', swatch: 'from-sky-500 via-indigo-500 to-violet-600' },
];

function getDefaultDateTimeLocal() {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return { dateStr, timeStr };
}

export function CreateEventModal({ isOpen, onClose, onCreateEvent }: CreateEventModalProps) {
  const defaults = useMemo(() => getDefaultDateTimeLocal(), []);
  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('🎉');
  const [dateStr, setDateStr] = useState(defaults.dateStr);
  const [timeStr, setTimeStr] = useState(defaults.timeStr);
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [accentId, setAccentId] = useState<EventAccentId>('violet');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const parsedTarget = new Date(`${dateStr}T${timeStr}`);
  const isValidDate = !Number.isNaN(parsedTarget.getTime());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || !isValidDate || submitting) return;
    if (containsRestrictedEmoji([cleanTitle, location, description, emoji])) {
      notifyRestrictedEmoji();
      return;
    }
    setSubmitting(true);
    try {
      const event: ChatEventData = {
        id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle.slice(0, 80),
        startsAt: parsedTarget.toISOString(),
        location: location.trim().slice(0, 60) || undefined,
        description: description.trim().slice(0, 140) || undefined,
        emoji,
        accentId,
        rsvps: {},
      };
      await onCreateEvent(event);
      setTitle('');
      setLocation('');
      setDescription('');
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
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[90dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-fuchsia-400" />
            <h2 className="text-sm font-extrabold text-white">Drop Event &amp; Countdown</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event modal"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Presets */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {EVENT_PRESETS.map((preset) => (
            <button
              key={preset.title}
              type="button"
              onClick={() => {
                setTitle(preset.title);
                setEmoji(preset.emoji);
                setAccentId(preset.accent);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#0c0e14] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-200 whitespace-nowrap shrink-0"
            >
              {preset.emoji} {preset.title}
            </button>
          ))}
        </div>

        {/* Event Title & Emoji */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Event Name
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(sanitizeRestrictedInput(e.target.value).value.slice(0, 80))}
            placeholder="e.g. Friday Rooftop Hangout..."
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
          />
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {EVENT_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`w-8 h-8 rounded-xl text-base flex items-center justify-center shrink-0 transition-all ${
                  emoji === em
                    ? 'bg-fuchsia-500/25 border border-fuchsia-400 scale-105'
                    : 'bg-[#0c0e14] border border-white/5 hover:bg-white/10'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* Date & Time */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Date
            </label>
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-sm text-white focus:outline-none focus:border-fuchsia-500"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Time
            </label>
            <input
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-sm text-white focus:outline-none focus:border-fuchsia-500"
            />
          </div>
        </div>

        {/* Optional Location */}
        <div className="relative">
          <MapPin className="w-4 h-4 text-fuchsia-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(sanitizeRestrictedInput(e.target.value).value.slice(0, 60))}
            placeholder="Location or link (optional)"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
          />
        </div>

        {/* Optional Note */}
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(sanitizeRestrictedInput(e.target.value).value.slice(0, 140))}
          placeholder="Short note (e.g. Bring snacks!)"
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
        />

        {/* Card Accent */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Card Style
          </div>
          <div className="grid grid-cols-4 gap-2">
            {ACCENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAccentId(opt.id)}
                className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                  accentId === opt.id
                    ? 'border-white bg-white/10 text-white'
                    : 'border-white/10 bg-[#0c0e14] text-zinc-400 hover:text-white'
                }`}
              >
                <span className={`w-3 h-3 rounded-full bg-gradient-to-br ${opt.swatch} shrink-0`} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={!title.trim() || !isValidDate || submitting}
          className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-lg shadow-fuchsia-950/30 active:scale-[0.99] transition-all"
        >
          <Sparkles className="w-4 h-4" />
          <span>{submitting ? 'Sending...' : 'Send Event Card'}</span>
        </button>
      </form>
    </div>
  );
}
