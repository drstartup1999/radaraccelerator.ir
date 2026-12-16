import { WorkspacePage } from '@/components/workspace/workspace-route';

export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  return <WorkspacePage ws="council" slug={slug} />;
}
