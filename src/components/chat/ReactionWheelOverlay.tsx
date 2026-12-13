import React, { useState } from 'react';
import EmojiPicker, { EmojiClickData, EmojiStyle, Theme } from 'emoji-picker-react';
import { Copy, Forward, Pencil, Pin, Plus, Reply, Trash2, X } from 'lucide-react';
import { QUICK_REACTION_EMOJIS } from '../../lib/constants';
import { Message } from '../../types';

interface ReactionWheelOverlayProps {
  message: Message | null;
  isMine: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onCopy: () => void;
  onPin: () => void;
  onForward: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function ReactionWheelOverlay({
  message,
  isMine,
  onClose,
  onReact,
  onReply,
  onCopy,
  onPin,
  onForward,
  onEdit,
  onDelete,
}: ReactionWheelOverlayProps) {
  const [showFullPicker, setShowFullPicker] = useState(false);
  if (!message) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm space-y-3"
      >
        {/* Quick Emoji Wheel */}
        <div className="flex items-center justify-between gap-1 px-3 py-2.5 rounded-2xl bg-[#151721] border border-white/15 shadow-2xl">
          {QUICK_REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                onReact(emoji);
                onClose();
              }}
              className="w-9 h-9 rounded-xl hover:bg-white/10 text-xl flex items-center justify-center hover:scale-125 transition-transform"
            >
              {emoji}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowFullPicker((s) => !s)}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200 flex items-center justify-center"
          >
            {showFullPicker ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          </button>
        </div>

        {showFullPicker && (
          <div className="h-[320px] rounded-2xl overflow-hidden border border-white/15 shadow-2xl">
            <EmojiPicker
              theme={Theme.DARK}
              emojiStyle={EmojiStyle.NATIVE}
              previewConfig={{ showPreview: false }}
              width="100%"
              height="100%"
              onEmojiClick={(data: EmojiClickData) => {
                onReact(data.emoji);
                onClose();
              }}
            />
          </div>
        )}

        {/* Action Sheet */}
        <div className="rounded-2xl bg-[#11121A] border border-white/15 overflow-hidden shadow-2xl divide-y divide-white/5">
          <button
            type="button"
            onClick={() => {
              onReply();
              onClose();
            }}
            className="w-full px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 flex items-center gap-3"
          >
            <Reply className="w-4 h-4 text-violet-400" />
            <span>Reply</span>
          </button>
          {message.text && (
            <button
              type="button"
              onClick={() => {
                onCopy();
                onClose();
              }}
              className="w-full px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 flex items-center gap-3"
            >
              <Copy className="w-4 h-4 text-zinc-400" />
              <span>Copy Text</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onForward();
              onClose();
            }}
            className="w-full px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 flex items-center gap-3"
          >
            <Forward className="w-4 h-4 text-sky-400" />
            <span>Forward</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onPin();
              onClose();
            }}
            className="w-full px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 flex items-center gap-3"
          >
            <Pin className="w-4 h-4 text-amber-400" />
            <span>Pin in Chat</span>
          </button>
          {isMine && !message.is_deleted && message.type === 'text' && onEdit && (
            <button
              type="button"
              onClick={() => {
                onEdit();
                onClose();
              }}
              className="w-full px-4 py-3 text-left text-sm font-medium text-zinc-100 hover:bg-white/5 flex items-center gap-3"
            >
              <Pencil className="w-4 h-4 text-emerald-400" />
              <span>Edit Message</span>
            </button>
          )}
          {isMine && !message.is_deleted && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="w-full px-4 py-3 text-left text-sm font-medium text-rose-400 hover:bg-rose-500/10 flex items-center gap-3"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Message</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
