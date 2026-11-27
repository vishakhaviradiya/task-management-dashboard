import React, { useState } from 'react';
import { MessageSquare, Send, Edit3, Trash2 } from 'lucide-react';

/**
 * Reusable CommentsSection component used by both TaskDetails and SubtaskDetails.
 */
export default function CommentsSection({
  comments = [],
  onAddComment,
  onUpdateComment,
  onDeleteComment,
  title = 'Activity & Comments',
  placeholder = 'Write a comment or note...',
  emptyMessage = 'No comments yet. Start a discussion or leave a note above!',
}) {
  const [newCommentText, setNewCommentText] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');

  const handleAddSubmit = (e) => {
    e.preventDefault();
    const trimmed = newCommentText.trim();
    if (!trimmed || !onAddComment) return;
    onAddComment(trimmed);
    setNewCommentText('');
  };

  const handleUpdateSubmit = (e, commentId) => {
    e.preventDefault();
    const trimmed = editingCommentText.trim();
    if (!trimmed || !onUpdateComment) return;
    onUpdateComment(commentId, trimmed);
    setEditingCommentId(null);
    setEditingCommentText('');
  };

  const handleCancelEdit = () => {
    setEditingCommentId(null);
    setEditingCommentText('');
  };

  return (
    <div className="pt-3 border-t border-[#E7E5E0] dark:border-stone-800 space-y-3">
      <div className="flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-[#C86D3B] dark:text-amber-400" />
        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300">
          {title} ({comments.length})
        </h3>
      </div>

      {/* Add Comment Input */}
      <form onSubmit={handleAddSubmit} className="space-y-2">
        <textarea
          rows={2}
          value={newCommentText}
          onChange={(e) => setNewCommentText(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F4] dark:bg-stone-800/60 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 focus:border-[#C86D3B] resize-none transition"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!newCommentText.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] disabled:opacity-50 transition"
          >
            <Send className="w-3 h-3" />
            Post Comment
          </button>
        </div>
      </form>

      {/* Comments List */}
      <div className="space-y-3 pt-2">
        {comments.length > 0 ? (
          comments.map((comment) => (
            <div
              key={comment.id}
              className="group p-3.5 rounded-2xl bg-slate-50/70 dark:bg-stone-800/40 border border-[#E7E5E0] dark:border-stone-800/80 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-[10px] font-bold text-white flex items-center justify-center">
                    {(comment.author || 'U').charAt(0)}
                  </div>
                  <span className="text-xs font-bold text-stone-800 dark:text-stone-200">
                    {comment.author}
                  </span>
                  <span className="text-[10px] text-stone-400">
                    {comment.createdAt
                      ? new Date(comment.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Just now'}
                  </span>
                  {comment.updatedAt && (
                    <span className="text-[9px] text-stone-400 italic">(edited)</span>
                  )}
                </div>
                {editingCommentId !== comment.id && (
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
                    {onUpdateComment && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCommentId(comment.id);
                          setEditingCommentText(comment.text);
                        }}
                        className="p-1 text-stone-300 hover:text-indigo-500 transition"
                        title="Edit comment"
                        aria-label="Edit comment"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {onDeleteComment && (
                      <button
                        type="button"
                        onClick={() => onDeleteComment(comment.id)}
                        className="p-1 text-stone-300 hover:text-rose-500 transition"
                        title="Delete comment"
                        aria-label="Delete comment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {editingCommentId === comment.id ? (
                <form
                  onSubmit={(e) => handleUpdateSubmit(e, comment.id)}
                  className="space-y-2 pl-8"
                >
                  <textarea
                    rows={2}
                    value={editingCommentText}
                    onChange={(e) => setEditingCommentText(e.target.value)}
                    className="w-full resize-none rounded-lg border border-[#E7E5E0] bg-[#FFFDF9] px-3 py-2 text-xs text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                    aria-label="Edit comment text"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-stone-500 hover:bg-[#EFECE6] dark:hover:bg-stone-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!editingCommentText.trim()}
                      className="rounded-lg bg-[#C86D3B] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#B45D2E] disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </form>
              ) : (
                <p className="pl-8 text-xs leading-relaxed text-stone-600 dark:text-stone-300 break-words">
                  {comment.text}
                </p>
              )}
            </div>
          ))
        ) : (
          <p className="text-xs text-stone-400 dark:text-stone-500 text-center py-3">
            {emptyMessage}
          </p>
        )}
      </div>
    </div>
  );
}
