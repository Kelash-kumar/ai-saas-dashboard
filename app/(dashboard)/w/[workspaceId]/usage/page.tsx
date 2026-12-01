import { workspaceForBotPage } from '@/lib/api/bot-page-data';
import { workspaceRequest } from '@/lib/api/workspace-server';
import { UsageDashboard } from '@/components/usage/usage-dashboard';
import type { UsageSnapshot } from '@/lib/contracts/usage-v1.generated';
export default async function UsagePage({ params }: { params: Promise<{ workspaceId: string }> }) {
    const { workspaceId } = await params;
    const workspace = await workspaceForBotPage(workspaceId);
    const { data } = (await (await workspaceRequest(workspaceId + '/usage')).json()) as { data: UsageSnapshot };
    return <UsageDashboard initial={data} workspace={workspace} />;
}
