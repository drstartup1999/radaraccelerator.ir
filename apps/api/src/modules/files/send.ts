import { StreamableFile } from '@nestjs/common';
import type { FileMeta } from '@radar/contracts';
import type { Response } from 'express';
import type { ByteRange } from './storage.js';

/**
 * Sends a stored file. Videos play inline and answer byte ranges with 206 so players can seek (6.2a, P-45);
 * everything else downloads as an attachment.
 */
export function sendStored(res: Response, f: { meta: FileMeta; mime: string; stream: NodeJS.ReadableStream; range?: ByteRange | null }): StreamableFile {
  const inline = f.meta.kind === 'video';
  res.setHeader('Content-Type', f.mime);
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.meta.name)}`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Accept-Ranges', 'bytes');
  if (f.range) {
    res.status(206);
    res.setHeader('Content-Range', `bytes ${f.range.start}-${f.range.end}/${f.meta.size}`);
    res.setHeader('Content-Length', String(f.range.end - f.range.start + 1));
  } else {
    res.setHeader('Content-Length', String(f.meta.size));
  }
  return new StreamableFile(f.stream as never);
}
