import type { ReactNode } from 'react';
import { WorkspaceLayout } from '@/components/workspace/workspace-route';

export default function Layout({ children }: { children: ReactNode }) {
  return <WorkspaceLayout ws="council">{children}</WorkspaceLayout>;
}
