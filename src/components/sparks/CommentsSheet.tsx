import React, { useEffect, useState } from 'react';
import { Send, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { SparkPost } from '../../types';

interface CommentsSheetProps {
  spark: SparkPost | null;
  onClose: () => void;
}

export function CommentsSheet({ spark, onClose }: CommentsSheetProps) {
  const { usersById, sparkCommentsBySpark, loadSparkComments, addSparkComment } = useApp();
  const [text, setText] = useState('');

  useEffect(() => {
    if (spark) {
      loadSparkComments(spark.id);
    }
  }, [spark?.id]);

  if (!spark) return null;

  const comments = sparkCommentsBySpark[spark.id] || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    await addSparkComment(spark.id, text);
    setText('');
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 flex flex-col max-h-[75dvh] shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <span className="text-sm font-bold text-white">Comments ({comments.length})</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-3">
          {comments.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No comments yet — be the first!
            </div>
          ) : (
            comments.map((c) => {
              const author = usersById[c.author_id];
              return (
                <div key={c.id} className="flex items-start gap-2.5">
                  <img
                    src={author?.avatar_url || getUserAvatarFallback(author?.handle || 'u')}
                    alt={author?.display_name || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white">
                      {author?.display_name || 'User'}{' '}
                      <span className="text-zinc-500 font-normal">@{author?.handle}</span>
                    </div>
                    <p className="text-xs text-zinc-200 mt-0.5 break-words">{c.text}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={handleSubmit} className="pt-2 border-t border-white/10 flex items-center gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Add a comment..."
            className="flex-1 px-4 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
          />
          <button
            type="submit"
            className="p-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
