import React from 'react';
import { Keyboard, X } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: '⌘K / Ctrl+K', desc: 'Focus chat search & Secret Vault code input' },
  { keys: '⌘1', desc: 'Switch to Messages' },
  { keys: '⌘2', desc: 'Switch to Sparks Feed' },
  { keys: '⌘3', desc: 'Switch to Explore & 24h Notes' },
  { keys: '⌘4', desc: 'Switch to Profile' },
  { keys: '⌘5', desc: 'Switch to Tashaan Watch Party' },
  { keys: '⌘\\ / Ctrl+\\', desc: 'Collapse or expand chat sidebar' },
  { keys: '?', desc: 'Open or close Keyboard Shortcuts' },
  { keys: 'Esc', desc: 'Close active modal or clear chat selection' },
];

export function KeyboardShortcutsModal({ isOpen, onClose }: KeyboardShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-3xl p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Keyboard className="w-4 h-4 text-fuchsia-400" />
            <span>Keyboard Shortcuts</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              className="flex items-center justify-between gap-4 p-2.5 rounded-xl bg-[#0c0e14] border border-white/5"
            >
              <span className="text-xs text-zinc-300">{s.desc}</span>
              <kbd className="px-2 py-1 rounded-lg bg-white/10 border border-white/10 text-[11px] font-bold text-white font-mono-num shrink-0">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
