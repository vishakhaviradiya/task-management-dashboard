import React, { useRef, useState } from 'react';
import { MessageSquare, Send, Edit3, Trash2, Paperclip, FileText, ExternalLink, X, AlertCircle } from 'lucide-react';
import { uploadTaskAttachment, deleteStorageAttachment, formatFileSize } from '../utils/storage';

const isImageFile = (att) => {
  const mime = String(att?.type || '').toLowerCase();
  const name = String(att?.name || '').toLowerCase();
  return mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(name);
};

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const extractMentionedMembers = (text, members = []) => {
  if (!text || !Array.isArray(members) || members.length === 0) return [];
  const lowerText = text.toLowerCase();
  return members.filter((m) => {
    const name = String(m?.name || '').trim();
    if (!name) return false;
    const token = `@${name.toLowerCase()}`;
    return lowerText.includes(token);
  });
};

const renderCommentTextWithMentions = (text, members = []) => {
  if (!text) return null;
  const names = (members || [])
    .map((m) => String(m?.name || '').trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  const pattern =
    names.length > 0
      ? new RegExp(`(@(?:${names.map(escapeRegex).join('|')}|[a-zA-Z0-9._-]+))`, 'gi')
      : /(@[a-zA-Z0-9._-]+)/g;

  const parts = String(text).split(pattern);
  return parts.map((part, idx) => {
    if (part.startsWith('@') && part.length > 1) {
      return (
        <span
          key={idx}
          className="font-semibold text-[#C86D3B] bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300 px-1 rounded"
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

/**
 * Reusable CommentsSection component used by both TaskDetails and SubtaskDetails.
 */
export default function CommentsSection({
  comments = [],
  teamMembers = [],
  currentUserName = '',
  taskId = '',
  subtaskId = null,
  onAddComment,
  onUpdateComment,
  onDeleteComment,
  onMentionUsers,
  title = 'Activity & Comments',
  placeholder = 'Write a comment or note...',
  emptyMessage = 'No comments yet. Start a discussion or leave a note above!',
}) {
  const [newCommentText, setNewCommentText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [mentionState, setMentionState] = useState({ isOpen: false, query: '', startIndex: -1, activeIndex: 0 });
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);

  const mentionCandidates = mentionState.isOpen
    ? (teamMembers || []).filter((m) =>
        String(m?.name || '').toLowerCase().includes(mentionState.query.toLowerCase())
      )
    : [];

  const updateMentionFromCursor = (value, cursorPos) => {
    const beforeCursor = value.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|\s)@([a-zA-Z0-9._-]*)$/);
    if (match && (teamMembers || []).length > 0) {
      const atIndex = beforeCursor.lastIndexOf('@');
      setMentionState({
        isOpen: true,
        query: match[1] || '',
        startIndex: atIndex,
        activeIndex: 0,
      });
    } else if (mentionState.isOpen) {
      setMentionState({ isOpen: false, query: '', startIndex: -1, activeIndex: 0 });
    }
  };

  const insertMention = (member) => {
    if (!member?.name || mentionState.startIndex < 0) return;
    const cursorPos = textareaRef.current?.selectionStart ?? newCommentText.length;
    const before = newCommentText.slice(0, mentionState.startIndex);
    const after = newCommentText.slice(cursorPos);
    const inserted = `@${member.name} `;
    const nextValue = `${before}${inserted}${after}`;
    setNewCommentText(nextValue);
    setMentionState({ isOpen: false, query: '', startIndex: -1, activeIndex: 0 });
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const nextPos = before.length + inserted.length;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const uploadCommentFiles = async (files) => {
    if (!files.length || !taskId) return;
    setAttachmentError('');
    setIsUploadingAttachment(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const meta = await uploadTaskAttachment(file, {
          taskId,
          subtaskId: subtaskId ? `${subtaskId}/comments` : 'comments',
          uploadedBy: currentUserName || 'User',
        });
        uploaded.push(meta);
      }
      setPendingAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setAttachmentError(err?.message || 'Could not upload file.');
    } finally {
      setIsUploadingAttachment(false);
    }
  };

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    await uploadCommentFiles(files);
  };

  const handlePaste = async (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageFiles = items
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter(Boolean);
    if (imageFiles.length > 0) {
      await uploadCommentFiles(imageFiles);
    }
  };

  const handleRemovePending = async (att) => {
    setPendingAttachments((prev) => prev.filter((item) => item.id !== att.id));
    await deleteStorageAttachment(att.path);
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    const trimmed = newCommentText.trim();
    if ((!trimmed && pendingAttachments.length === 0) || !onAddComment) return;
    const mentioned = extractMentionedMembers(trimmed, teamMembers);
    onAddComment(trimmed, pendingAttachments);
    if (mentioned.length > 0 && onMentionUsers) {
      onMentionUsers(mentioned, trimmed);
    }
    setNewCommentText('');
    setPendingAttachments([]);
    setAttachmentError('');
    setMentionState({ isOpen: false, query: '', startIndex: -1, activeIndex: 0 });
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
        <div className="relative">
          <textarea
            ref={textareaRef}
            rows={2}
            value={newCommentText}
            onChange={(e) => {
              setNewCommentText(e.target.value);
              updateMentionFromCursor(e.target.value, e.target.selectionStart ?? e.target.value.length);
            }}
            onKeyDown={(e) => {
              if (!mentionState.isOpen || mentionCandidates.length === 0) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setMentionState((prev) => ({
                  ...prev,
                  activeIndex: (prev.activeIndex + 1) % mentionCandidates.length,
                }));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setMentionState((prev) => ({
                  ...prev,
                  activeIndex:
                    (prev.activeIndex - 1 + mentionCandidates.length) % mentionCandidates.length,
                }));
              } else if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                const chosen = mentionCandidates[mentionState.activeIndex] || mentionCandidates[0];
                if (chosen) insertMention(chosen);
              } else if (e.key === 'Escape') {
                setMentionState({ isOpen: false, query: '', startIndex: -1, activeIndex: 0 });
              }
            }}
            onPaste={handlePaste}
            placeholder={`${placeholder} (Type @ to mention)`}
            className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-[#FAF8F4] dark:bg-stone-800/60 border border-[#E7E5E0] dark:border-stone-700 text-stone-800 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C86D3B]/20 focus:border-[#C86D3B] resize-none transition"
          />

          {mentionState.isOpen && mentionCandidates.length > 0 && (
            <div className="absolute left-0 right-0 bottom-full mb-1.5 z-30 max-h-44 overflow-y-auto rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] p-1 shadow-lg dark:border-stone-700 dark:bg-stone-900">
              {mentionCandidates.map((member, idx) => {
                const isActive = idx === mentionState.activeIndex;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertMention(member);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      isActive
                        ? 'bg-[#EFECE6] text-stone-900 dark:bg-stone-800 dark:text-stone-100'
                        : 'text-stone-700 hover:bg-[#FAF8F4] dark:text-stone-300 dark:hover:bg-stone-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {member.avatarUrl ? (
                        <img
                          src={member.avatarUrl}
                          alt={member.name}
                          className="h-5 w-5 shrink-0 rounded-full object-cover border border-[#E7E5E0] dark:border-stone-700"
                        />
                      ) : (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#C86D3B] text-[10px] font-bold text-white">
                          {String(member.name || 'U').charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="truncate font-semibold">{member.name}</span>
                    </div>
                    {member.role && (
                      <span className="shrink-0 text-[10px] text-stone-400">{member.role}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {attachmentError && (
          <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{attachmentError}</span>
          </div>
        )}

        {pendingAttachments.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {pendingAttachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-[#FAF8F4] px-2.5 py-1 text-[11px] text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
              >
                <Paperclip className="w-3 h-3 text-[#C86D3B] shrink-0" />
                <span className="max-w-[160px] truncate font-medium">{att.name}</span>
                <span className="text-[10px] text-stone-400">({formatFileSize(att.size)})</span>
                <button
                  type="button"
                  onClick={() => handleRemovePending(att)}
                  className="ml-0.5 text-stone-400 hover:text-rose-500 transition"
                  title="Remove attachment"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          {taskId ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp,.zip"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingAttachment}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-600 bg-[#EFECE6] hover:bg-[#E5E0D7] dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700 disabled:opacity-60 transition"
                title="Attach file or paste an image (Ctrl+V)"
              >
                <Paperclip className="w-3.5 h-3.5 text-[#C86D3B]" />
                <span>{isUploadingAttachment ? 'Uploading...' : 'Attach'}</span>
              </button>
            </div>
          ) : (
            <div />
          )}

          <button
            type="submit"
            disabled={(!newCommentText.trim() && pendingAttachments.length === 0) || isUploadingAttachment}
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
          comments.map((comment) => {
            const authorMember = teamMembers.find(
              (m) =>
                m.name?.trim().toLowerCase() === String(comment.author || '').trim().toLowerCase()
            );
            const isOwnComment =
              Boolean(currentUserName) &&
              String(comment.author || '').trim().toLowerCase() ===
                String(currentUserName).trim().toLowerCase();

            return (
              <div
                key={comment.id}
                className="group p-3.5 rounded-2xl bg-slate-50/70 dark:bg-stone-800/40 border border-[#E7E5E0] dark:border-stone-800/80 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {authorMember?.avatarUrl ? (
                      <img
                        src={authorMember.avatarUrl}
                        alt={comment.author || 'User'}
                        className="w-6 h-6 rounded-full object-cover border border-[#E7E5E0] dark:border-stone-700"
                      />
                    ) : (
                      <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 text-[10px] font-bold text-white flex items-center justify-center">
                        {(comment.author || 'U').charAt(0)}
                      </div>
                    )}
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
                {isOwnComment && editingCommentId !== comment.id && (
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
                        onClick={async () => {
                          if (Array.isArray(comment.attachments)) {
                            await Promise.all(
                              comment.attachments.map((att) => deleteStorageAttachment(att.path))
                            );
                          }
                          onDeleteComment(comment.id);
                        }}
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
                <div className="pl-8 space-y-2">
                  {comment.text && (
                    <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300 break-words">
                      {renderCommentTextWithMentions(comment.text, teamMembers)}
                    </p>
                  )}
                  {Array.isArray(comment.attachments) && comment.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {comment.attachments.map((att) =>
                        isImageFile(att) && att.url ? (
                          <a
                            key={att.id}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group/img relative block overflow-hidden rounded-xl border border-[#E7E5E0] dark:border-stone-700"
                            title={att.name}
                          >
                            <img
                              src={att.url}
                              alt={att.name}
                              className="h-24 max-w-[180px] object-cover transition group-hover/img:scale-105"
                            />
                          </a>
                        ) : (
                          <a
                            key={att.id}
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E5E0] bg-[#FFFDF9] px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 hover:border-[#C86D3B]/50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 transition"
                            title={`Open ${att.name}`}
                          >
                            <FileText className="w-3.5 h-3.5 text-[#C86D3B] shrink-0" />
                            <span className="max-w-[160px] truncate">{att.name}</span>
                            <ExternalLink className="w-3 h-3 text-stone-400 shrink-0" />
                          </a>
                        )
                      )}
                    </div>
                  )}
                </div>
              )}
              </div>
            );
          })
        ) : (
          <p className="text-xs text-stone-400 dark:text-stone-500 text-center py-3">
            {emptyMessage}
          </p>
        )}
      </div>
    </div>
  );
}
