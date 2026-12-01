'use client';
import { createContext, useContext } from 'react';
import type { Workspace } from '@/lib/workspaces/types';

const Context = createContext<Workspace[]>([]);
export function WorkspaceProvider({ workspaces, children }: { workspaces: Workspace[]; children: React.ReactNode }) {
    return <Context.Provider value={workspaces}>{children}</Context.Provider>;
}
export const useWorkspaces = () => useContext(Context);
