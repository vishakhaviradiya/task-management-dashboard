import { supabase } from './supabaseClient';

export const ATTACHMENTS_BUCKET = 'task-attachments';
export const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const formatFileSize = (bytes) => {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
};

const sanitizeFileName = (name) =>
  String(name || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_');

/**
 * Upload a task or subtask attachment to Supabase Storage (`task-attachments` bucket).
 */
export async function uploadTaskAttachment(file, { taskId, subtaskId = null, uploadedBy = 'User' }) {
  if (!file) {
    throw new Error('No file selected.');
  }
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 10 MB limit.`);
  }

  const safeName = sanitizeFileName(file.name);
  const folder = subtaskId ? `${taskId}/${subtaskId}` : `${taskId}`;
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(ATTACHMENTS_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Failed to upload file to Supabase Storage.');
  }

  const { data: publicUrlData } = supabase.storage
    .from(ATTACHMENTS_BUCKET)
    .getPublicUrl(path);

  return {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    size: file.size,
    type: file.type || 'application/octet-stream',
    path,
    url: publicUrlData?.publicUrl || '',
    uploadedBy,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * Remove a file from Supabase Storage (`task-attachments` bucket).
 */
export async function deleteStorageAttachment(path) {
  if (!path) return;
  const { error } = await supabase.storage.from(ATTACHMENTS_BUCKET).remove([path]);
  if (error) {
    console.warn('Supabase storage remove skipped:', error.message);
  }
}
