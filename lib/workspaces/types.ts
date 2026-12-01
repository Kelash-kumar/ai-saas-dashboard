export type WorkspaceRole = 'owner' | 'editor' | 'viewer';
export interface Workspace {
    id: string;
    name: string;
    ownerId: string;
    role: WorkspaceRole;
    createdAt: string;
    updatedAt: string;
}
export interface WorkspaceMember {
    userId: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    role: WorkspaceRole;
}
