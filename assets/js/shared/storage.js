// assets/js/shared/storage.js  -  validated uploads/removals for Supabase Storage
import { supabase } from '/config/supabase.js';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const RULES = {
  'profile-images': { types: IMAGE_TYPES, maxMB: 2, label: 'JPG, PNG or WebP up to 2 MB' },
  'project-images': { types: IMAGE_TYPES, maxMB: 5, label: 'JPG, PNG or WebP up to 5 MB' },
  certificates: { types: IMAGE_TYPES, maxMB: 5, label: 'JPG, PNG or WebP up to 5 MB' },
  documents: { types: ['application/pdf'], maxMB: 10, label: 'PDF up to 10 MB' },
};

/** Returns an error message, or null when the file is fine. */
export function validateFile(bucket, file) {
  const rule = RULES[bucket];
  if (!file) return 'No file selected.';
  if (!rule.types.includes(file.type)) return `"${file.name}" is not allowed. Use ${rule.label}.`;
  if (file.size > rule.maxMB * 1024 * 1024) return `"${file.name}" is too large. Use ${rule.label}.`;
  return null;
}

export async function uploadFile(bucket, file, folder) {
  const problem = validateFile(bucket, file);
  if (problem) throw new Error(problem);
  const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '31536000', upsert: false, contentType: file.type,
  });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, url: data.publicUrl };
}

export async function removeFiles(bucket, paths) {
  const list = (paths || []).filter(Boolean);
  if (!list.length) return;
  const { error } = await supabase.storage.from(bucket).remove(list);
  if (error) console.warn('Could not remove files from', bucket, error.message);
}
