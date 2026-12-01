import { redirect } from 'next/navigation';
import { workspaceForBotPage } from '@/lib/api/bot-page-data';

export default async function WorkspacePage({ params }: { params: Promise<{ workspaceId: string }> }) {
    const { workspaceId } = await params;
    await workspaceForBotPage(workspaceId);
    redirect('/w/' + workspaceId + '/bots');
}
