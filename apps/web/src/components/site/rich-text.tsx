import { cn } from '@radar/ui';

type Block = { kind: 'p' | 'h'; text: string } | { kind: 'ul'; items: string[] };

/**
 * Light markup used by CMS text (articles, about sections): blank line = paragraph, "## " = heading,
 * lines starting with "- " = list. Rendered as React text nodes only, so stored text can never inject HTML.
 */
export function parseRichText(source: string): Block[] {
  return source
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk): Block => {
      if (chunk.startsWith('## ')) return { kind: 'h', text: chunk.slice(3).trim() };
      const lines = chunk.split('\n').map((l) => l.trim());
      if (lines.every((l) => l.startsWith('- '))) return { kind: 'ul', items: lines.map((l) => l.slice(2).trim()) };
      return { kind: 'p', text: chunk };
    });
}

export function RichText({ source, className, headingLevel = 2 }: { source: string; className?: string; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className={cn('space-y-5 text-[16.5px] leading-9', className)}>
      {parseRichText(source).map((b, i) =>
        b.kind === 'h' ? (
          <H key={i} className="pt-3 text-[21px] font-bold leading-snug text-text-strong">{b.text}</H>
        ) : b.kind === 'ul' ? (
          <ul key={i} className="space-y-2 ps-5 [&>li]:list-disc [&>li]:marker:text-primary">
            {b.items.map((it, j) => <li key={j}>{it}</li>)}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-line">{b.text}</p>
        ),
      )}
    </div>
  );
}
