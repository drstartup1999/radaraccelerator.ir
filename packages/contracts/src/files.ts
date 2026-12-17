/**
 * Files (global spec: Files, Documents & Learning Resources). One storage abstraction for the whole
 * platform; what a file *is* comes from its bytes, never from its name (P-35).
 */

export const FILE_KINDS = ['pdf', 'image', 'word', 'excel', 'powerpoint'] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export const FILE_KIND_LABELS: Record<FileKind, string> = {
  pdf: 'PDF',
  image: 'تصویر (JPG، PNG، WebP)',
  word: 'Word (docx)',
  excel: 'Excel (xlsx)',
  powerpoint: 'PowerPoint (pptx)',
};

/** Accepted MIME types per kind, as detected from the file's content. */
export const FILE_KIND_MIMES: Record<FileKind, readonly string[]> = {
  pdf: ['application/pdf'],
  image: ['image/jpeg', 'image/png', 'image/webp'],
  word: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  excel: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  powerpoint: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
};

/** File-name extensions offered by the browser's picker (a hint only; the server checks the content). */
export const FILE_KIND_EXTENSIONS: Record<FileKind, readonly string[]> = {
  pdf: ['.pdf'],
  image: ['.jpg', '.jpeg', '.png', '.webp'],
  word: ['.docx'],
  excel: ['.xlsx'],
  powerpoint: ['.pptx'],
};

export function kindOfMime(mime: string): FileKind | null {
  return FILE_KINDS.find((k) => FILE_KIND_MIMES[k].includes(mime)) ?? null;
}

/** Hard ceiling for any single upload; a question can set a lower one. */
export const MAX_UPLOAD_MB = 25;
export const DEFAULT_UPLOAD_MB = 10;

export interface FileMeta {
  id: string;
  name: string;
  kind: FileKind;
  size: number;
  createdAt: string;
}

/** Keeps a safe display name: no path, no control characters, at most 160 characters. */
export function cleanFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const clean = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').replace(/\s+/g, ' ').trim();
  if (!clean) return 'file';
  if (clean.length <= 160) return clean;
  const dot = clean.lastIndexOf('.');
  const ext = dot > 0 && clean.length - dot <= 8 ? clean.slice(dot) : '';
  return clean.slice(0, 160 - ext.length) + ext;
}
