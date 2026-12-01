import { workspaceForBotPage } from '@/lib/api/bot-page-data';
import { workspaceMembers } from '@/lib/api/workspace-server';
import { WorkspaceSettings } from '@/components/workspaces/workspace-settings';

export default async function WorkspaceSettingsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
    const { workspaceId } = await params;
    const workspace = await workspaceForBotPage(workspaceId);
    const members = await workspaceMembers(workspaceId);
    return <WorkspaceSettings workspace={workspace} members={members} />;
}
