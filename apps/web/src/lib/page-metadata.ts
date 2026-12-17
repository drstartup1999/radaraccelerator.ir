import type { Metadata } from 'next';
import { siteUrl } from './site-url';

/** Title, description, canonical and Open Graph for a public page, in one place. */
export function pageMetadata({ title, description, path, type = 'website', absoluteTitle = false }: { title: string; description: string; path: string; type?: 'website' | 'article'; absoluteTitle?: boolean }): Metadata {
  const url = siteUrl();
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(url ? { metadataBase: url, alternates: { canonical: path } } : {}),
    openGraph: { type, locale: 'fa_IR', title, description, ...(url ? { url: path } : {}) },
    twitter: { card: 'summary', title, description },
  };
}

/** Serialises JSON-LD safely inside a <script> tag. */
export function jsonLd(data: object): { __html: string } {
  return { __html: JSON.stringify(data).replace(/</g, '\\u003c') };
}
