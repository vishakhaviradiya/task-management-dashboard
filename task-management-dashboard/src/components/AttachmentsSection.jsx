import React, { useRef, useState } from 'react';
import { Paperclip, Upload, FileText, Image as ImageIcon, ExternalLink, Trash2, AlertCircle } from 'lucide-react';
import { uploadTaskAttachment, deleteStorageAttachment, formatFileSize } from '../utils/storage';

const isImageAttachment = (att) => {
  const mime = String(att?.type || '').toLowerCase();
  const name = String(att?.name || '').toLowerCase();
  return mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/.test(name);
};

/**
 * Reusable AttachmentsSection component used by both TaskDetails and SubtaskDetails.
 */
export default function AttachmentsSection({
  attachments = [],
  taskId,
  subtaskId = null,
  currentUserName = 'User',
  isLocked = false,
  onAddAttachment,
  onDeleteAttachment,
}) {
  const fileInputRef = useRef(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFilesSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0 || isLocked || !onAddAttachment) return;

    setErrorMsg('');
    setIsUploading(true);
    try {
      for (const file of files) {
        const attachment = await uploadTaskAttachment(file, {
          taskId,
          subtaskId,
          uploadedBy: currentUserName,
        });
        onAddAttachment(attachment);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Could not upload attachment.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = async (attachment) => {
    if (isLocked || !onDeleteAttachment) return;
    setErrorMsg('');
    await deleteStorageAttachment(attachment.path);
    onDeleteAttachment(attachment.id);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-[#C86D3B]" />
          <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
            Attachments ({attachments.length})
          </h3>
        </div>

        {!isLocked && onAddAttachment && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg,.webp,.zip"
              onChange={handleFilesSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#C86D3B] hover:bg-[#B45D2E] disabled:opacity-60 transition shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" />
              {isUploading ? 'Uploading...' : 'Attach File'}
            </button>
          </>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {attachments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E7E5E0] dark:border-stone-800 py-8 px-4 text-center">
          <Paperclip className="w-7 h-7 mx-auto mb-2 text-stone-300 dark:text-stone-600" />
          <p className="text-xs font-semibold text-stone-600 dark:text-stone-300">
            No attachments yet
          </p>
          <p className="text-[11px] text-stone-400 dark:text-stone-500 mt-1">
            Attach PDFs, Word/Excel docs, or images (max 10 MB per file).
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {attachments.map((att) => {
            const isImage = isImageAttachment(att);
            const dateLabel = att.uploadedAt
              ? new Date(att.uploadedAt).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })
              : '';

            return (
              <div
                key={att.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E7E5E0] bg-[#FAF8F4] px-3.5 py-2.5 dark:border-stone-800 dark:bg-stone-800/40"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {isImage && att.url ? (
                    <img
                      src={att.url}
                      alt={att.name}
                      className="h-9 w-9 shrink-0 rounded-lg object-cover border border-[#E7E5E0] dark:border-stone-700"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EFECE6] text-[#C86D3B] dark:bg-stone-800 dark:text-amber-400">
                      {isImage ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-stone-800 dark:text-stone-100" title={att.name}>
                      {att.name}
                    </p>
                    <p className="text-[11px] text-stone-400 dark:text-stone-500">
                      {formatFileSize(att.size)}
                      {att.uploadedBy ? ` · ${att.uploadedBy}` : ''}
                      {dateLabel ? ` · ${dateLabel}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {att.url && (
                    <a
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 bg-[#EFECE6] hover:bg-[#E5E0D7] dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700 transition"
                      title="Open attachment"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Open</span>
                    </a>
                  )}
                  {!isLocked && onDeleteAttachment && (
                    <button
                      type="button"
                      onClick={() => handleRemove(att)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition"
                      title="Remove attachment"
                      aria-label="Remove attachment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
