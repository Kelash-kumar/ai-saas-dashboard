import { listWorkspaces } from '@/lib/api/workspace-server';
import { ApiError } from '@/lib/api/errors';
import { WorkspaceDirectory } from '@/components/workspaces/workspace-directory';
import type { Workspace } from '@/lib/workspaces/types';

export default async function WorkspacesPage() {
    let workspaces: Workspace[] = [];
    let verified = true;
    let failure: string | undefined;
    try {
        workspaces = await listWorkspaces();
    } catch (error) {
        if (error instanceof ApiError && error.status === 403) verified = false;
        else failure = error instanceof Error ? error.message : 'Unable to load workspaces.';
    }
    return <WorkspaceDirectory workspaces={workspaces} verified={verified} failure={failure} />;
}
