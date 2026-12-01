'use client';
import Link from 'next/link';
import { useState } from 'react';
import { http } from '@/lib/api/client';
import { Icon } from '@/components/ui/icon';
import { formatCredits, type UsageSnapshot, type UsageControls } from '@/lib/contracts/usage-v1.generated';

function parseCredits(raw: string): number | null {
    if (!raw.trim()) return null;
    if (!/^\d{1,10}(\.\d{1,3})?$/.test(raw.trim())) throw new Error('Enter a positive credit amount with up to three decimal places.');
    const [whole, fraction = ''] = raw.trim().split('.');
    const units = Number(whole) * 1000 + Number(fraction.padEnd(3, '0'));
    if (!Number.isSafeInteger(units) || units > 1_000_000_000_000) throw new Error('Credit amount exceeds the supported limit.');
    return units;
}
function CapForm({ label, cap, disabled, onSave }: { label: string; cap: number | null; disabled: boolean; onSave: (cap: number | null) => Promise<void> }) {
    const [value, setValue] = useState(cap === null ? '' : String(cap / 1000));
    const [error, setError] = useState('');
    return (
        <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(event) => {
                event.preventDefault();
                setError('');
                try {
                    void onSave(parseCredits(value)).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to save cap.'));
                } catch (cause) {
                    setError(cause instanceof Error ? cause.message : 'Invalid cap.');
                }
            }}
        >
            <label className="min-w-40 flex-1">
                <span className="form-label">{label}</span>
                <input
                    className="form-input"
                    value={value}
                    disabled={disabled}
                    inputMode="decimal"
                    pattern="[0-9]+([.][0-9]{1,3})?"
                    placeholder="Use workspace allowance"
                    onChange={(e) => setValue(e.target.value)}
                />
            </label>
            <button className="btn btn-secondary" disabled={disabled}>
                Save cap
            </button>
            {error && (
                <p className="w-full text-danger" role="alert">
                    {error}
                </p>
            )}
        </form>
    );
}
export function UsageDashboard({ initial, workspace, admin = false }: { initial: UsageSnapshot; workspace: { id: string; name: string; role?: string }; admin?: boolean }) {
    const [data, setData] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [selected, setSelected] = useState('');
    const owner = workspace.role === 'owner';
    const path = '/api/workspaces/' + workspace.id;
    const adminPath = '/api/usage-admin/' + workspace.id;
    async function refresh() {
        setData((await http.get<{ data: UsageSnapshot }>(admin ? adminPath : path + '/usage', { loading: false })).data);
    }
    async function perform(work: () => Promise<unknown>, message: string) {
        setBusy(true);
        setError('');
        setNotice('');
        try {
            await work();
            await refresh();
            setNotice(message);
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to update usage.');
        } finally {
            setBusy(false);
        }
    }
    const stats = [
        ['Available', data.totals.remaining],
        ['Used', data.totals.spent],
        ['Held across all months', data.totals.outstandingHeld],
        ['Monthly limit', data.totals.limit],
    ] as const;
    const controlLabels: Record<keyof UsageControls, string> = {
        workspaceRpm: 'Workspace requests / minute',
        botRpm: 'Chatbot requests / minute',
        visitorRpm: 'Visitor requests / minute',
        workspaceConcurrency: 'Workspace concurrent requests',
        botConcurrency: 'Chatbot concurrent requests',
        visitorConcurrency: 'Visitor concurrent requests',
    };
    const percent = data.totals.limit ? Math.min(100, ((data.totals.spent + data.totals.held) / data.totals.limit) * 100) : 0;
    const operation = data.operations.find((op) => op.id === selected && op.state === 'uncertain');
    return (
        <div className="space-y-6">
            {!admin && (
                <Link className="workspace-back" href={'/w/' + workspace.id + '/bots'}>
                    ← {workspace.name} / Chatbots
                </Link>
            )}
            <header className="page-heading">
                <div>
                    <span className="eyebrow">{workspace.name}</span>
                    <h1>Usage &amp; limits</h1>
                    <p>Your AI credits, spending controls and request history in one place.</p>
                </div>
                <button className="btn btn-secondary" disabled={busy} onClick={() => void perform(() => Promise.resolve(), 'Usage refreshed.')}>
                    <Icon name="refresh" className="size-4" />
                    Refresh
                </button>
            </header>
            {error && (
                <p className="knowledge-error" role="alert">
                    {error}
                </p>
            )}
            {notice && (
                <p className="studio-notice" role="status">
                    {notice}
                </p>
            )}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Credit balance">
                {stats.map(([label, value]) => (
                    <article className="panel space-y-2 p-5" key={label}>
                        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
                        <p className="text-3xl font-semibold tabular-nums">{formatCredits(value)}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">credits</p>
                    </article>
                ))}
            </section>
            <section className="panel space-y-4 p-5">
                <div className="flex flex-wrap justify-between gap-2">
                    <h2 className="text-lg font-semibold">Monthly credit allowance</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Resets {new Date(data.resetsAt).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}, 00:00 UTC
                    </p>
                </div>
                <div
                    className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
                    role="progressbar"
                    aria-label="Credits used or held"
                    aria-valuenow={Math.round(percent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                >
                    <div className="h-full rounded-full bg-primary" style={{ width: percent + '%' }} />
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                    Pilot allowance: {formatCredits(data.policy.allowance)} credits. Internal credits are separate from provider currency charges. Embeddings use 1 credit per 1,000 input tokens.
                </p>
                {owner && (
                    <>
                        <CapForm
                            key={data.policy.version}
                            label="Workspace spending cap (credits)"
                            cap={data.policy.cap}
                            disabled={busy}
                            onSave={async (cap) => {
                                await perform(() => http.patch(path + '/usage', { cap, expectedVersion: data.policy.version }, { loading: false }), 'Workspace cap saved.');
                            }}
                        />
                        <p className="text-sm text-gray-500 dark:text-gray-400">Leave blank to use the allowance. Set 0 to stop new paid requests. Existing requests may still finish.</p>
                    </>
                )}
            </section>
            {data.totals.outstandingHeld > 0 && (
                <section className="panel space-y-3 p-5">
                    <h2 className="text-lg font-semibold">Why are credits held?</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        We reserve the maximum request cost before contacting a provider, then charge actual usage. A timeout can leave the outcome uncertain. Those credits stay held until a saved
                        receipt or administrator resolves the request, including after a monthly reset.
                    </p>
                    {owner && (
                        <button
                            disabled={busy}
                            className="btn btn-secondary"
                            onClick={() =>
                                void perform(async () => {
                                    const result = await http.post<{ data: { recovered: number; pending: number } }>(path + '/usage/recover', {}, { loading: false, timeoutMs: 30000 });
                                    return result.data;
                                }, 'Saved receipts checked. Requests without a receipt remain held for administrator review.')
                            }
                        >
                            Recover saved receipts
                        </button>
                    )}
                </section>
            )}
            {admin && (
                <section className="panel space-y-4 p-5">
                    <h2 className="text-lg font-semibold">Platform allowance &amp; request controls</h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Only platform usage managers can change these limits. Workspace and chatbot caps can reduce this allowance.</p>
                    <form
                        key={data.policy.version}
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const values = new FormData(event.currentTarget);
                            void perform(async () => {
                                const allowance = parseCredits(String(values.get('allowance')));
                                if (allowance === null) throw new Error('Enter an allowance.');
                                const controls = Object.fromEntries(Object.keys(controlLabels).map((key) => [key, Number(values.get(key))]));
                                return http.patch(adminPath, { allowance, controls, expectedVersion: data.policy.version }, { loading: false });
                            }, 'Platform usage policy saved.');
                        }}
                    >
                        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
                            <label>
                                <span className="form-label">Monthly allowance (credits)</span>
                                <input className="form-input" name="allowance" required inputMode="decimal" defaultValue={data.policy.allowance / 1000} />
                            </label>
                            {Object.entries(controlLabels).map(([key, label]) => (
                                <label key={key}>
                                    <span className="form-label">{label}</span>
                                    <input
                                        className="form-input"
                                        type="number"
                                        name={key}
                                        min={1}
                                        max={key.endsWith('Rpm') ? 10000 : 100}
                                        required
                                        defaultValue={data.policy.controls[key as keyof UsageControls]}
                                    />
                                </label>
                            ))}
                        </fieldset>
                        <button className="btn btn-primary" disabled={busy}>
                            Save platform limits
                        </button>
                    </form>
                </section>
            )}
            <section className="panel space-y-4 p-5">
                <h2 className="text-lg font-semibold">Chatbot spending</h2>
                {!data.bots.length && <p className="text-sm text-gray-500 dark:text-gray-400">Create a chatbot to manage its spending here.</p>}
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                    {data.bots.map((bot) => (
                        <article className="space-y-3 py-4" key={bot.id}>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                {admin ? (
                                    <strong>{bot.name}</strong>
                                ) : (
                                    <Link className="font-semibold text-primary" href={'/w/' + workspace.id + '/bots/' + bot.id}>
                                        {bot.name}
                                    </Link>
                                )}
                                <p className="text-sm tabular-nums">
                                    {formatCredits(bot.spent)} used · {formatCredits(bot.held)} held · {bot.cap === null ? 'Workspace limit' : formatCredits(bot.cap) + ' credit cap'}
                                </p>
                            </div>
                            {owner && (
                                <CapForm
                                    key={bot.version}
                                    label={'Monthly cap for ' + bot.name}
                                    cap={bot.cap}
                                    disabled={busy}
                                    onSave={async (cap) => {
                                        await perform(() => http.patch(path + '/bots/' + bot.id + '/limits', { cap, expectedVersion: bot.version }, { loading: false }), 'Chatbot cap saved.');
                                    }}
                                />
                            )}
                        </article>
                    ))}
                </div>
            </section>
            <section className="panel space-y-4 p-5">
                <h2 className="text-lg font-semibold">Recent AI requests</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                    Latest 50 requests and up to 50 unresolved requests across all months. Retries reuse a completed result. Released requests incurred no charge.
                </p>
                {!data.operations.length ? (
                    <div className="py-8 text-center text-gray-500 dark:text-gray-400">No AI usage yet. Index knowledge or try semantic search to see activity here.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-gray-200 dark:border-gray-800">
                                    {['Request', 'Status', 'Credits', 'Time (UTC)', ...(admin ? ['Review'] : [])].map((h) => (
                                        <th className="whitespace-nowrap px-3 py-3 font-semibold" key={h}>
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {data.operations.map((op) => (
                                    <tr className="border-b border-gray-100 dark:border-gray-800" key={op.id}>
                                        <td className="max-w-72 px-3 py-4">
                                            <strong className="block">{op.kind.replaceAll('_', ' ')}</strong>
                                            <span className="block truncate text-xs text-gray-500 dark:text-gray-400" title={op.modelKey}>
                                                {op.modelKey}
                                            </span>
                                        </td>
                                        <td className="px-3 py-4">
                                            <span className={'knowledge-status ' + (op.state === 'settled' ? 'is-success' : '')}>{op.state}</span>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 tabular-nums">
                                            {op.charged !== null ? formatCredits(op.charged) + ' used' : op.state === 'released' ? '0' : formatCredits(op.reserved) + ' held'}
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-4 text-gray-500 dark:text-gray-400">
                                            {new Date(op.createdAt).toLocaleString('en', { timeZone: 'UTC', dateStyle: 'medium', timeStyle: 'short' })}
                                        </td>
                                        {admin && (
                                            <td className="px-3 py-4">
                                                {op.state === 'uncertain' && (
                                                    <button className="text-primary underline" disabled={busy} onClick={() => setSelected(op.id)}>
                                                        Review receipt
                                                    </button>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
            {admin && operation && (
                <section className="panel space-y-4 p-5">
                    <h2 className="text-lg font-semibold">Reconcile uncertain request</h2>
                    <p className="break-all text-sm">{operation.id}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        Check the provider receipt first. Release only when no billable work occurred. Your identity, reason and outcome are recorded.
                    </p>
                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            const values = new FormData(event.currentTarget);
                            void perform(
                                () =>
                                    http.post(
                                        adminPath + '/operations/' + operation.id + '/reconcile',
                                        {
                                            outcome: values.get('outcome'),
                                            reason: values.get('reason'),
                                            inputTokens: Number(values.get('inputTokens')),
                                            outputTokens: Number(values.get('outputTokens')),
                                        },
                                        { loading: false },
                                    ),
                                'Request reconciled.',
                            );
                        }}
                    >
                        <fieldset className="space-y-4" disabled={busy}>
                            <label className="block">
                                <span className="form-label">Outcome</span>
                                <select className="form-input" name="outcome">
                                    <option value="settled">Charge actual usage from provider receipt</option>
                                    <option value="unused">No billable work — release reservation</option>
                                </select>
                            </label>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <label>
                                    <span className="form-label">Input tokens</span>
                                    <input className="form-input" name="inputTokens" type="number" min={0} required defaultValue={0} />
                                </label>
                                <label>
                                    <span className="form-label">Output tokens</span>
                                    <input className="form-input" name="outputTokens" type="number" min={0} required defaultValue={0} />
                                </label>
                            </div>
                            <label className="block">
                                <span className="form-label">Receipt reference and reason</span>
                                <textarea className="form-input" name="reason" minLength={10} maxLength={500} required />
                            </label>
                        </fieldset>
                        <div className="flex gap-3">
                            <button className="btn btn-primary" disabled={busy}>
                                Confirm reconciliation
                            </button>
                            <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => setSelected('')}>
                                Cancel
                            </button>
                        </div>
                    </form>
                </section>
            )}
        </div>
    );
}
