import { requireSession } from '@/lib/auth/server';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { WorkspaceProvider } from '@/components/workspaces/workspace-provider';
import { listWorkspaces } from '@/lib/api/workspace-server';
export const dynamic = 'force-dynamic';
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
    const session = await requireSession();
    const workspaces = await listWorkspaces().catch(() => []);
    return (
        <WorkspaceProvider workspaces={workspaces}>
            <DashboardShell session={session}>{children}</DashboardShell>
        </WorkspaceProvider>
    );
}
