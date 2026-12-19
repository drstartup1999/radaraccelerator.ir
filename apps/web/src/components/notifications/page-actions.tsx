'use client';

import type { WorkspaceKey } from '@radar/contracts';
import { Button } from '@radar/ui';
import { CheckCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { api } from '@/lib/client-api';
import { audienceOf } from './paths';

export function MarkAllRead({ ws }: { ws: WorkspaceKey }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError('');
          try {
            await api(`/me/notifications/read-all?audience=${audienceOf(ws)}`, { method: 'POST' });
            router.refresh();
          } catch (e) {
            setError((e as { message?: string }).message ?? 'انجام نشد.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <CheckCheck className="size-4" aria-hidden />
        همه خوانده شد
      </Button>
      {error ? <span role="alert" className="text-[13px] text-danger">{error}</span> : null}
    </div>
  );
}

/** Opens the record and marks the notification read on the way. */
export function MarkReadLink({ id, read, href, className, children }: { id: string; read: boolean; href: string; className?: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <a
      href={href}
      className={className}
      onClick={async (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        if (!read) await api(`/me/notifications/${id}/read`, { method: 'POST' }).catch(() => undefined);
        router.push(href);
      }}
    >
      {children}
    </a>
  );
}
