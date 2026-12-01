'use client';
import { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { http } from '@/lib/api/client';
import type { ProviderStatus } from '@/lib/contracts/ai-providers.generated';
export function ProviderConnections({ providers, canManage, onChanged }: { providers: ProviderStatus[]; canManage: boolean; onChanged: () => Promise<void> }) {
    const [editing, setEditing] = useState<ProviderStatus | null>(null),
        [key, setKey] = useState(''),
        [busy, setBusy] = useState(false),
        [error, setError] = useState(''),
        [notice, setNotice] = useState('');
    async function perform(provider: ProviderStatus, operation: 'save' | 'toggle' | 'test') {
        setBusy(true);
        setError('');
        setNotice('');
        try {
            const path = '/api/ai-models/providers/' + provider.id;
            const result =
                operation === 'test'
                    ? await http.post<{ data: { message: string } }>(path + '/test', {}, { loading: false, timeoutMs: 15000 })
                    : await http.patch<{ data: { message: string } }>(
                          path,
                          { expectedVersion: provider.version, ...(operation === 'save' ? { apiKey: key, enabled: provider.enabled } : { enabled: !provider.enabled }) },
                          { loading: false },
                      );
            setKey('');
            await onChanged();
            setEditing(null);
            setNotice(result.data.message);
        } catch (e) {
            setKey('');
            setError(e instanceof Error ? e.message : 'Unable to update provider.');
        } finally {
            setBusy(false);
        }
    }
    return (
        <section className="panel bot-section global-provider-settings">
            <span className="eyebrow">01 · PROVIDER CONNECTIONS</span>
            <h2>Global AI providers</h2>
            <p>Configure each provider once. All its models, chatbots and background workers share this connection. Disabling a provider affects every workspace.</p>
            <div className="global-provider-grid">
                {providers.map((provider) => (
                    <article key={provider.id}>
                        <header>
                            <div className="provider-identity">
                                <span className="provider-monogram" aria-hidden="true">
                                    {provider.label
                                        .split(' ')
                                        .map((w) => w[0])
                                        .slice(0, 2)
                                        .join('')}
                                </span>
                                <strong>{provider.label}</strong>
                            </div>
                            <span className={'knowledge-status ' + (provider.configured ? 'is-success' : '')}>
                                {!provider.enabled ? 'Disabled' : provider.configured ? 'Configured' : 'Needs setup'}
                            </span>
                        </header>
                        <small>
                            {provider.source === 'database' ? 'Encrypted platform credential' : provider.source === 'environment' ? 'Server environment credential' : 'No credential configured'}
                        </small>
                        {canManage && (
                            <div className="provider-actions">
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    disabled={busy || !provider.managementAvailable}
                                    onClick={() => {
                                        setEditing(provider);
                                        setKey('');
                                        setError('');
                                        setNotice('');
                                    }}
                                >
                                    {provider.source === 'database' ? 'Replace key' : 'Add key'}
                                </button>
                                <button type="button" className="btn btn-secondary" disabled={busy || !provider.configured} onClick={() => void perform(provider, 'test')}>
                                    Test connection
                                </button>
                                {(provider.configured || !provider.enabled) && (
                                    <button type="button" className={'btn ' + (provider.enabled ? 'btn-danger' : 'btn-secondary')} disabled={busy} onClick={() => void perform(provider, 'toggle')}>
                                        {provider.enabled ? 'Disable' : 'Enable'}
                                    </button>
                                )}
                            </div>
                        )}
                        {!provider.managementAvailable && canManage && <small>Server encryption setup is required before saving keys.</small>}
                    </article>
                ))}
            </div>
            {editing && (
                <Modal
                    title={(editing.source === 'database' ? 'Replace' : 'Add') + ' ' + editing.label + ' API key'}
                    description="This credential is shared by all models using this provider."
                    busy={busy}
                    onClose={() => {
                        setEditing(null);
                        setKey('');
                        setError('');
                    }}
                >
                    <form
                        className="provider-key-form"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void perform(editing, 'save');
                        }}
                    >
                        <label className="form-label" htmlFor="provider-secret">
                            API key
                        </label>
                        <input
                            id="provider-secret"
                            className="form-input"
                            type="password"
                            autoComplete="new-password"
                            spellCheck={false}
                            autoCapitalize="none"
                            value={key}
                            onChange={(e) => setKey(e.target.value)}
                            maxLength={512}
                            required
                            disabled={busy}
                            data-modal-autofocus
                        />
                        <p className="bot-field-hint">Saved keys cannot be displayed again. Replacing a key updates all API and worker instances; verify model access afterwards.</p>
                        {error && (
                            <p role="alert" className="knowledge-error">
                                {error}
                            </p>
                        )}
                        <div className="provider-actions">
                            <button className="btn btn-primary" disabled={busy || !key.trim()}>
                                {busy ? 'Saving…' : 'Save credential'}
                            </button>
                            <button
                                type="button"
                                className="btn btn-secondary"
                                disabled={busy}
                                onClick={() => {
                                    setEditing(null);
                                    setKey('');
                                }}
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                </Modal>
            )}
            {error && !editing && (
                <p role="alert" className="knowledge-error">
                    {error}
                </p>
            )}
            {notice && (
                <p role="status" className="studio-notice">
                    {notice}
                </p>
            )}
            <p className="bot-field-hint">
                Knowledge indexing uses the OpenAI embedding connection independently of your selected chat model. Connection testing checks account access; model verification checks the specific
                model.
            </p>
        </section>
    );
}
