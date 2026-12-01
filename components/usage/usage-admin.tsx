'use client';
import { useRef, useState, useEffect } from 'react';
import { http } from '@/lib/api/client';
import type { UsageSnapshot } from '@/lib/contracts/usage-v1.generated';
import { UsageDashboard } from './usage-dashboard';
export function UsageAdmin({ workspaces }: { workspaces: Array<{ id: string; name: string }> }) {
    const [workspaceId, setWorkspaceId] = useState('');
    const [data, setData] = useState<UsageSnapshot | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const controller = useRef<AbortController | null>(null);
    useEffect(() => () => controller.current?.abort(), []);
    async function select(id: string) {
        controller.current?.abort();
        const request = new AbortController();
        controller.current = request;
        setWorkspaceId(id);
        setData(null);
        setError('');
        setLoading(!!id);
        if (!id) return;
        try {
            const result = await http.get<{ data: UsageSnapshot }>('/api/usage-admin/' + id, { loading: false, signal: request.signal });
            if (!request.signal.aborted) setData(result.data);
        } catch (cause) {
            if (!request.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load usage.');
        } finally {
            if (!request.signal.aborted) setLoading(false);
        }
    }
    const workspace = workspaces.find((w) => w.id === workspaceId);
    return (
        <div className="space-y-6">
            <section className="panel space-y-3 p-5">
                <h1 className="text-2xl font-semibold">Platform usage controls</h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">Manage allowances, request limits and uncertain provider receipts.</p>
                <div className="block max-w-xl">
                    <label className="form-label" htmlFor="usage-workspace">
                        Workspace
                    </label>
                    <select id="usage-workspace" className="form-input" value={workspaceId} onChange={(e) => void select(e.target.value)}>
                        <option value="">Select a workspace</option>
                        {workspaces.map((w) => (
                            <option value={w.id} key={w.id}>
                                {w.name} · {w.id.slice(0, 8)}
                            </option>
                        ))}
                    </select>
                </div>
                {!workspaces.length && <p>No active workspaces yet.</p>}
            </section>
            {error && (
                <p className="knowledge-error" role="alert">
                    {error}
                </p>
            )}
            {loading && <p role="status">Loading workspace usage…</p>}
            {data && workspace && <UsageDashboard key={workspace.id} initial={data} workspace={workspace} admin />}
        </div>
    );
}
