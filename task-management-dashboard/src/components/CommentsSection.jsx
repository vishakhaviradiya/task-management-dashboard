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
    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
      <div className="flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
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
          className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 resize-none transition"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!newCommentText.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition"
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
              className="group p-3.5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-[10px] font-bold text-white flex items-center justify-center">
                    {(comment.author || 'U').charAt(0)}
                  </div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {comment.author}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {comment.createdAt
                      ? new Date(comment.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'Just now'}
                  </span>
                  {comment.updatedAt && (
                    <span className="text-[9px] text-slate-400 italic">(edited)</span>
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
                        className="p-1 text-slate-300 hover:text-indigo-500 transition"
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
                        className="p-1 text-slate-300 hover:text-rose-500 transition"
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
                    className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    aria-label="Edit comment text"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!editingCommentText.trim()}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </form>
              ) : (
                <p className="pl-8 text-xs leading-relaxed text-slate-600 dark:text-slate-300 break-words">
                  {comment.text}
                </p>
              )}
            </div>
          ))
        ) : (
          <p className="text-xs text-slate-400 dark:text-slate-500 text-center py-3">
            {emptyMessage}
          </p>
        )}
      </div>
    </div>
  );
}
