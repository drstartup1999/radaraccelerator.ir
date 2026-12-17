'use client';

import { useState } from 'react';
import { api, type ClientApiError } from '@/lib/client-api';

/** Moves an item one place up or down and saves the whole order; on failure the old order comes back. */
export function useReorder<T extends { id: string }>(items: T[], setItems: (x: T[]) => void, url: string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function move(i: number, d: -1 | 1) {
    const before = items;
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d]!, next[i]!];
    setItems(next);
    setBusy(true);
    setError(null);
    try {
      setItems(await api<T[]>(url, { method: 'PUT', body: { ids: next.map((x) => x.id) } }));
    } catch (e) {
      setItems(before);
      setError((e as ClientApiError).message);
    } finally {
      setBusy(false);
    }
  }
  return { move, busy, error };
}
