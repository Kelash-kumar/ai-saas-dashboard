'use client';
import { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Icon } from '@/components/ui/icon';
import { ProviderConnections } from './provider-connections';
import { http } from '@/lib/api/client';
import type { CatalogModel } from '@/lib/chatbots/model-catalog-types';
import { aiProviders, type AiProviderId, type ProviderStatus } from '@/lib/contracts/ai-providers.generated';
type ModelForm = {
    creditRates: { input: number; output: number };
    provider: AiProviderId;
    providerModel: string;
    label: string;
    contextTokens: number;
    maximumOutputTokens: number;
    supportsTemperature: boolean;
    costTier: 'economy' | 'standard' | 'premium';
};
const blank: ModelForm = {
    creditRates: { input: 1000, output: 4000 },
    provider: 'openai',
    providerModel: '',
    label: '',
    contextTokens: 128000,
    maximumOutputTokens: 4096,
    supportsTemperature: false,
    costTier: 'standard',
};
export function ModelCatalog({
    initialModels,
    providers,
    canManage,
    canManageProviders,
}: {
    initialModels: CatalogModel[];
    providers: ProviderStatus[];
    canManage: boolean;
    canManageProviders: boolean;
}) {
    const [models, setModels] = useState(initialModels);
    const [connections, setConnections] = useState(providers);
    const [search, setSearch] = useState(''),
        [providerFilter, setProviderFilter] = useState(''),
        [statusFilter, setStatusFilter] = useState('');
    const filtered = models.filter(
        (m) =>
            (m.label + ' ' + m.providerModel).toLowerCase().includes(search.trim().toLowerCase()) &&
            (!providerFilter || m.provider === providerFilter) &&
            (!statusFilter || (statusFilter === 'enabled' ? m.enabled : !m.enabled)),
    );
    const defaultModel = models.find((m) => m.isDefault);
    const [editing, setEditing] = useState<CatalogModel | null>(null);
    const [form, setForm] = useState<ModelForm>(blank);
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    async function refresh() {
        const [catalog, statuses] = await Promise.all([
            http.get<{ data: CatalogModel[] }>('/api/ai-models', { loading: false }),
            http.get<{ data: ProviderStatus[] }>('/api/ai-models/providers', { loading: false }),
        ]);
        setModels(catalog.data);
        setConnections(statuses.data);
    }
    async function save(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError('');
        setNotice('');
        try {
            if (editing) {
                const { provider, providerModel, ...changes } = form;
                void provider;
                void providerModel;
                await http.patch('/api/ai-models/' + encodeURIComponent(editing.key), { ...changes, expectedUpdatedAt: editing.updatedAt }, { loading: false });
            } else await http.post('/api/ai-models', form, { loading: false });
            await refresh();
            setVisible(false);
            setEditing(null);
            setNotice(editing ? 'Model metadata updated.' : 'Model added as disabled. Verify provider access before enabling.');
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to save model.');
        } finally {
            setBusy(false);
        }
    }
    async function action(model: CatalogModel, operation: 'verify' | 'toggle' | 'default') {
        setBusy(true);
        setError('');
        setNotice('');
        try {
            const path = '/api/ai-models/' + encodeURIComponent(model.key);
            if (operation === 'verify') await http.post(path + '/verify', {}, { loading: false, timeoutMs: 15000 });
            else await http.patch(path, { expectedUpdatedAt: model.updatedAt, ...(operation === 'default' ? { isDefault: true } : { enabled: !model.enabled }) }, { loading: false });
            await refresh();
            setNotice(operation === 'verify' ? 'Provider access verified. Review the declared capabilities before enabling.' : 'Model catalog updated.');
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to update model.');
        } finally {
            setBusy(false);
        }
    }
    return (
        <div className="resource-directory ai-catalog">
            <header className="directory-header">
                <div>
                    <span className="eyebrow">PLATFORM CONFIGURATION</span>
                    <h1>AI model catalog</h1>
                    <p>Connect your providers, verify models, and choose what your customers can use.</p>
                </div>
                {canManage && (
                    <button
                        className="btn btn-primary"
                        disabled={busy}
                        onClick={() => {
                            setEditing(null);
                            setForm(blank);
                            setVisible(true);
                            setError('');
                        }}
                    >
                        Add model
                    </button>
                )}
            </header>
            <div className="catalog-summary">
                <div className="panel">
                    <span>Provider connections</span>
                    <strong>
                        {connections.filter((p) => p.configured).length}
                        <small> / {connections.length} configured</small>
                    </strong>
                </div>
                <div className="panel">
                    <span>Enabled models</span>
                    <strong>
                        {models.filter((m) => m.enabled).length}
                        <small> enabled in your catalog</small>
                    </strong>
                </div>
                <div className="panel">
                    <span>Default model</span>
                    <strong className="catalog-default-label">{defaultModel?.label ?? 'Not selected'}</strong>
                </div>
            </div>
            <ProviderConnections providers={connections} canManage={canManageProviders} onChanged={refresh} />
            {error && !visible && (
                <div className="knowledge-error" role="alert">
                    {error}
                </div>
            )}
            {notice && (
                <div className="studio-notice" role="status">
                    {notice}
                </div>
            )}
            {visible && (
                <Modal
                    title={editing ? 'Edit ' + editing.label : 'Add a model'}
                    description="Save a draft, verify provider access, then enable it for customers."
                    busy={busy}
                    onClose={() => {
                        setVisible(false);
                        setError('');
                    }}
                >
                    {error && (
                        <p className="knowledge-error" role="alert">
                            {error}
                        </p>
                    )}
                    <form onSubmit={(event) => void save(event)}>
                        <fieldset disabled={busy}>
                            <div className="bot-settings-row">
                                <div>
                                    <label className="form-label" htmlFor="model-provider">
                                        Provider
                                    </label>
                                    <select
                                        id="model-provider"
                                        className="form-input"
                                        disabled={!!editing}
                                        value={form.provider}
                                        onChange={(event) => setForm({ ...form, provider: event.target.value as AiProviderId, providerModel: '' })}
                                    >
                                        {aiProviders.map((provider) => (
                                            <option key={provider.id} value={provider.id}>
                                                {provider.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="form-label" htmlFor="model-provider-id">
                                        Provider model ID
                                    </label>
                                    <input
                                        id="model-provider-id"
                                        className="form-input"
                                        required
                                        maxLength={90}
                                        disabled={!!editing}
                                        value={form.providerModel}
                                        onChange={(event) => setForm({ ...form, providerModel: event.target.value })}
                                        placeholder="Exact API model ID (namespace/model is supported)"
                                    />
                                </div>
                            </div>
                            <label className="form-label" htmlFor="model-label">
                                Display label
                            </label>
                            <input id="model-label" className="form-input" required maxLength={100} value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} />
                            <div className="bot-settings-row">
                                <div>
                                    <label className="form-label" htmlFor="model-context">
                                        Context window (tokens)
                                    </label>
                                    <input
                                        id="model-context"
                                        className="form-input"
                                        type="number"
                                        min={128}
                                        max={4000000}
                                        required
                                        value={form.contextTokens}
                                        onChange={(event) => setForm({ ...form, contextTokens: Number(event.target.value) })}
                                    />
                                </div>
                                <div>
                                    <label className="form-label" htmlFor="model-output">
                                        Model output ceiling (tokens)
                                    </label>
                                    <input
                                        id="model-output"
                                        className="form-input"
                                        type="number"
                                        min={64}
                                        max={1000000}
                                        required
                                        value={form.maximumOutputTokens}
                                        onChange={(event) => setForm({ ...form, maximumOutputTokens: Number(event.target.value) })}
                                    />
                                </div>
                            </div>
                            <div className="bot-settings-row">
                                {(['input', 'output'] as const).map((direction) => (
                                    <label key={direction}>
                                        <span className="form-label">{direction === 'input' ? 'Input' : 'Output'} credit units / 1,000 tokens</span>
                                        <input
                                            className="form-input"
                                            type="number"
                                            min={0}
                                            max={1000000000}
                                            required
                                            value={form.creditRates[direction]}
                                            onChange={(event) => setForm({ ...form, creditRates: { ...form.creditRates, [direction]: Number(event.target.value) } })}
                                        />
                                    </label>
                                ))}
                            </div>
                            <p className="bot-field-hint">
                                1,000 units = 1 internal credit. These rates are separate from provider currency prices. Each request keeps the pricing version it started with.
                            </p>
                            <label className="form-label" htmlFor="model-cost">
                                Relative cost category
                            </label>
                            <select id="model-cost" className="form-input" value={form.costTier} onChange={(event) => setForm({ ...form, costTier: event.target.value as ModelForm['costTier'] })}>
                                <option value="economy">Economy</option>
                                <option value="standard">Standard</option>
                                <option value="premium">Premium</option>
                            </select>
                            <p className="bot-field-hint">A display category. Billing rates and plan allowances are managed in the usage module.</p>
                            <label className="studio-checkbox">
                                <input type="checkbox" checked={form.supportsTemperature} onChange={(event) => setForm({ ...form, supportsTemperature: event.target.checked })} /> Supports temperature
                                configuration
                            </label>
                            <div className="knowledge-dialog-actions">
                                <button type="button" className="btn btn-secondary" onClick={() => setVisible(false)}>
                                    Cancel
                                </button>
                                <button className="btn btn-primary" disabled={busy}>
                                    {busy ? 'Saving…' : 'Save model'}
                                </button>
                            </div>
                        </fieldset>
                    </form>
                </Modal>
            )}
            <div className="catalog-section-heading">
                <div>
                    <span className="eyebrow">02 · MODEL CATALOG</span>
                    <h2>Models</h2>
                    <p>Verify access before enabling a model. The default is used for new chatbots.</p>
                </div>
                <span className="workspace-role">{models.length} total</span>
            </div>
            <div className="panel directory-toolbar catalog-toolbar">
                <div className="directory-search">
                    <Icon name="search" className="size-4" />
                    <input className="form-input" aria-label="Search models" placeholder="Search by name or model ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <select className="form-input" aria-label="Filter model provider" value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)}>
                    <option value="">All providers</option>
                    {aiProviders.map((p) => (
                        <option key={p.id} value={p.id}>
                            {p.label}
                        </option>
                    ))}
                </select>
                <select className="form-input" aria-label="Filter model status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">All statuses</option>
                    <option value="enabled">Enabled</option>
                    <option value="disabled">Disabled</option>
                </select>
                <span className="directory-result-count" role="status">
                    {filtered.length} result{filtered.length === 1 ? '' : 's'}
                </span>
            </div>
            {!filtered.length && (
                <section className="panel directory-empty">
                    <Icon name="search" className="size-6" />
                    <h2>{models.length ? 'No matching models' : 'Your model catalog is empty'}</h2>
                    <p>{models.length ? 'Try a different search or filter.' : 'Connect a provider above, then add your first model.'}</p>
                    {models.length > 0 && (
                        <button
                            className="btn btn-secondary"
                            onClick={() => {
                                setSearch('');
                                setProviderFilter('');
                                setStatusFilter('');
                            }}
                        >
                            Clear filters
                        </button>
                    )}
                </section>
            )}
            <section className="studio-model-list" aria-label="Model catalog">
                {filtered.map((model) => (
                    <article className="panel studio-model-card" key={model.key}>
                        <header>
                            <div>
                                <h2>{model.label}</h2>
                                <p>
                                    {aiProviders.find((provider) => provider.id === model.provider)?.label} · {model.providerModel}
                                </p>
                            </div>
                            <span className={'knowledge-status ' + (model.enabled ? 'is-success' : '')}>{model.isDefault ? 'Default' : model.enabled ? 'Enabled' : 'Disabled'}</span>
                        </header>
                        {!connections.find((p) => p.id === model.provider)?.configured && <p className="catalog-provider-note">Configure this provider above to verify access and generate answers.</p>}
                        <dl>
                            <div>
                                <dt>Context</dt>
                                <dd>{model.contextTokens.toLocaleString()} tokens</dd>
                            </div>
                            <div>
                                <dt>Output ceiling</dt>
                                <dd>{model.maximumOutputTokens.toLocaleString()} tokens</dd>
                            </div>
                            <div>
                                <dt>Relative cost</dt>
                                <dd>{model.costTier}</dd>
                            </div>
                            <div>
                                <dt>Provider access</dt>
                                <dd>{model.verifiedAt ? 'Verified' : 'Not verified'}</dd>
                            </div>
                        </dl>
                        {canManage && (
                            <footer>
                                <button
                                    className="btn btn-secondary"
                                    disabled={busy}
                                    onClick={() => {
                                        setEditing(model);
                                        setForm({
                                            provider: model.provider,
                                            providerModel: model.providerModel,
                                            label: model.label,
                                            contextTokens: model.contextTokens,
                                            maximumOutputTokens: model.maximumOutputTokens,
                                            supportsTemperature: model.supportsTemperature,
                                            costTier: model.costTier,
                                            creditRates: model.creditRates,
                                        });
                                        setVisible(true);
                                        setError('');
                                    }}
                                >
                                    Edit
                                </button>
                                <button
                                    className={'btn ' + (model.verifiedAt ? 'btn-secondary' : 'btn-primary')}
                                    disabled={busy || !connections.find((p) => p.id === model.provider)?.configured}
                                    onClick={() => void action(model, 'verify')}
                                >
                                    Verify access
                                </button>
                                {!model.isDefault && (
                                    <>
                                        <button
                                            className="btn btn-secondary"
                                            disabled={busy || (!model.enabled && (!model.verifiedAt || !connections.find((p) => p.id === model.provider)?.configured))}
                                            onClick={() => void action(model, 'toggle')}
                                        >
                                            {model.enabled ? 'Disable' : 'Enable'}
                                        </button>
                                        {model.enabled && (
                                            <button className="btn btn-secondary" disabled={busy} onClick={() => void action(model, 'default')}>
                                                Make default
                                            </button>
                                        )}
                                    </>
                                )}
                            </footer>
                        )}
                    </article>
                ))}
            </section>
        </div>
    );
}
