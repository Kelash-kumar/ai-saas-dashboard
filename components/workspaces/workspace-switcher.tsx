'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useWorkspaces } from './workspace-provider';

export function WorkspaceSwitcher() {
    const workspaces = useWorkspaces();
    const router = useRouter();
    const pathname = usePathname();
    const current = /^\/w\/([^/]+)/.exec(pathname)?.[1] ?? '';
    if (!workspaces.length)
        return (
            <Link href="/workspaces" className="workspace-switcher workspace-switcher-empty">
                Create your chatbot <span>＋</span>
            </Link>
        );
    if (workspaces.length === 1)
        return (
            <Link className="workspace-switcher" href={'/w/' + workspaces[0]!.id + '/bots'}>
                <small>WORKSPACE</small>
                <strong>{workspaces[0]!.name}</strong>
            </Link>
        );
    return (
        <div className="workspace-switcher">
            <label htmlFor="workspace-switcher">Workspace</label>
            <select id="workspace-switcher" value={current} onChange={(event) => router.push('/w/' + event.target.value + '/bots')}>
                <option value="" disabled>
                    Choose workspace
                </option>
                {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                        {workspace.name}
                    </option>
                ))}
            </select>
        </div>
    );
}
