'use client';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useRouter } from 'next/navigation';
import { http, ApiError } from '@/lib/api/client';
import { useNotifications } from '@/components/providers/notification-provider';
import { BotFrame } from './bot-frame';
import { BotPreview } from './bot-preview';
import { StudioWidgetFields } from './studio-widget-fields';
import { Icon } from '@/components/ui/icon';
import type { Workspace } from '@/lib/workspaces/types';
import type { BotSettings, Chatbot, ChatModel } from '@/lib/chatbots/types';

export function BotSettingsEditor({ workspace, bot, models }: { workspace: Workspace; bot: Chatbot; models: ChatModel[] }) {
    const router = useRouter();
    const notify = useNotifications();
    const [editorSection, setEditorSection] = useState<'appearance' | 'answers' | 'advanced'>('appearance');
    const [name, setName] = useState(bot.name);
    const [modelKey, setModelKey] = useState(bot.modelKey);
    const [settings, setSettings] = useState<BotSettings>(bot.settings);
    const [status, setStatus] = useState(bot.status);
    const [saved, setSaved] = useState(bot);
    const [busy, setBusy] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [conflict, setConflict] = useState(false);
    const [deleteName, setDeleteName] = useState('');
    const [confirmation, setConfirmation] = useState<{ kind: 'navigate'; href: string } | { kind: 'reload' } | null>(null);
    const allowLeave = useRef(false);
    const editable = workspace.role !== 'viewer';
    const dirty = name !== saved.name || modelKey !== saved.modelKey || status !== saved.status || JSON.stringify(settings) !== JSON.stringify(saved.settings);
    useEffect(() => {
        if (!dirty) return;
        const unload = (event: BeforeUnloadEvent) => {
            if (!allowLeave.current) {
                event.preventDefault();
                event.returnValue = '';
            }
        };
        const navigate = (event: MouseEvent) => {
            if (allowLeave.current || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
            const link = event.target instanceof Element ? event.target.closest('a') : null;
            if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
            const destination = new URL(link.href, location.href);
            if (!['http:', 'https:'].includes(destination.protocol)) return;
            if (destination.origin !== location.origin || destination.pathname !== location.pathname || destination.search !== location.search) {
                event.preventDefault();
                event.stopPropagation();
                setConfirmation({ kind: 'navigate', href: destination.href });
            }
        };
        window.addEventListener('beforeunload', unload);
        document.addEventListener('click', navigate, true);
        return () => {
            window.removeEventListener('beforeunload', unload);
            document.removeEventListener('click', navigate, true);
        };
    }, [dirty]);
    function discardChanges() {
        if (!confirmation) return;
        allowLeave.current = true;
        if (confirmation.kind === 'reload') {
            window.location.reload();
            return;
        }
        const destination = new URL(confirmation.href);
        setConfirmation(null);
        if (destination.origin === location.origin) router.push(destination.pathname + destination.search + destination.hash);
        else window.location.assign(destination.href);
    }
    function field<K extends keyof BotSettings>(key: K, value: BotSettings[K]) {
        setSettings((current) => ({ ...current, [key]: value }));
    }
    async function save(event: React.FormEvent) {
        event.preventDefault();
        if (busy || !editable || uploading) return;
        const questions = settings.widget.suggestedQuestions.map((question) => question.message.trim());
        if (questions.some((question) => !question) || new Set(questions).size !== questions.length) {
            setError('Suggested questions must be non-empty and unique.');
            return;
        }
        setBusy(true);
        setError('');
        setConflict(false);
        try {
            const response = await http.patch<{ data: Chatbot }>('/api/workspaces/' + workspace.id + '/bots/' + bot.id, {
                name: name.trim(),
                modelKey,
                settings: { ...settings, instructions: settings.instructions.trim(), greeting: settings.greeting.trim(), fallback: settings.fallback.trim() },
                ...(status === 'live' ? {} : { status }),
                expectedUpdatedAt: saved.updatedAt,
            });
            setSaved(response.data);
            setName(response.data.name);
            setSettings(response.data.settings);
            setStatus(response.data.status);
            notify('Chatbot settings saved.');
            router.refresh();
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not save settings.');
            setConflict(reason instanceof ApiError && reason.status === 409);
        } finally {
            setBusy(false);
        }
    }
    return (
        <BotFrame
            workspace={workspace}
            bot={saved}
            active="settings"
            actions={
                <>
                    {editable && (
                        <>
                            <span className="bot-save-state">{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
                            <button className="btn btn-primary" form="bot-settings-form" disabled={!dirty || busy || uploading}>
                                {busy ? 'Saving…' : 'Save changes'}
                            </button>
                        </>
                    )}
                </>
            }
        >
            {confirmation && (
                <ConfirmDialog
                    title="Discard unsaved changes?"
                    description="Your chatbot has changes that haven’t been saved."
                    onCancel={() => setConfirmation(null)}
                    onConfirm={discardChanges}
                    cancelLabel="Keep editing"
                    confirmLabel={confirmation.kind === 'reload' ? 'Discard & reload' : 'Discard changes'}
                    destructive
                >
                    <p>
                        {confirmation.kind === 'reload'
                            ? 'Reloading will replace your edits with the latest saved settings.'
                            : 'If you leave now, your unsaved changes will be lost. Keep editing to review and save them.'}
                    </p>
                </ConfirmDialog>
            )}
            {error && (
                <div className="login-error bot-error" role="alert">
                    {error}
                    {conflict && (
                        <button
                            type="button"
                            onClick={() => {
                                setConfirmation({ kind: 'reload' });
                            }}
                        >
                            Reload latest settings
                        </button>
                    )}
                </div>
            )}
            {!editable && <p className="bot-readonly">You have read-only access. An owner or editor can change these settings.</p>}
            <div className="assistant-editor-header">
                <div>
                    <h2>Make it feel like you.</h2>
                    <p>A familiar look, a helpful voice. Preview your changes as you go.</p>
                </div>
                <div className="assistant-segmented" role="group" aria-label="Customization sections">
                    {(['appearance', 'answers', 'advanced'] as const).map((section) => (
                        <button key={section} type="button" aria-pressed={editorSection === section} disabled={busy || uploading} onClick={() => setEditorSection(section)}>
                            {section === 'appearance' ? 'Appearance' : section === 'answers' ? 'Answers' : 'Advanced'}
                        </button>
                    ))}
                </div>
            </div>
            <div className="bot-editor-layout">
                <div>
                    <form id="bot-settings-form" onSubmit={(event) => void save(event)}>
                        <fieldset disabled={!editable || busy || uploading} className="bot-settings-fields">
                            {editorSection === 'answers' && (
                                <>
                                    {' '}
                                    <section className="panel bot-section">
                                        <h2>Identity & conversation</h2>
                                        <p>Choose how your assistant introduces itself and responds.</p>
                                        <label className="form-label" htmlFor="bot-name">
                                            Chatbot name
                                        </label>
                                        <input className="form-input" id="bot-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} required />
                                        <label className="form-label" htmlFor="bot-greeting">
                                            Welcome message
                                        </label>
                                        <textarea
                                            className="form-input"
                                            id="bot-greeting"
                                            value={settings.greeting}
                                            onChange={(event) => field('greeting', event.target.value)}
                                            maxLength={300}
                                            rows={2}
                                            required
                                        />
                                        <p className="bot-field-hint">The first message visitors see when they open your chatbot.</p>
                                        <label className="form-label" htmlFor="bot-language">
                                            Response language
                                        </label>
                                        <select
                                            className="form-input"
                                            id="bot-language"
                                            value={settings.language}
                                            onChange={(event) => field('language', event.target.value as BotSettings['language'])}
                                        >
                                            <option value="auto">Automatic — match the visitor</option>
                                            <option value="en">English</option>
                                            <option value="ur">Urdu</option>
                                        </select>
                                        <label className="form-label" htmlFor="bot-fallback">
                                            When an answer is unavailable
                                        </label>
                                        <textarea
                                            className="form-input"
                                            id="bot-fallback"
                                            value={settings.fallback}
                                            onChange={(event) => field('fallback', event.target.value)}
                                            maxLength={500}
                                            rows={2}
                                            required
                                        />
                                    </section>
                                    <section className="panel bot-section">
                                        <h2>Instructions</h2>
                                        <p>Describe its role, tone and the boundaries it should follow.</p>
                                        <div className="instruction-guide">
                                            <span>
                                                <Icon name="bot" className="size-4" />
                                                Define its role
                                            </span>
                                            <span>
                                                <Icon name="chat" className="size-4" />
                                                Set the tone
                                            </span>
                                            <span>
                                                <Icon name="book" className="size-4" />
                                                Explain its limits
                                            </span>
                                        </div>
                                        <label className="sr-only" htmlFor="bot-instructions">
                                            Chatbot instructions
                                        </label>
                                        <textarea
                                            className="form-input bot-instructions"
                                            id="bot-instructions"
                                            value={settings.instructions}
                                            onChange={(event) => field('instructions', event.target.value)}
                                            maxLength={6000}
                                            rows={7}
                                            required
                                        />
                                        <div className="bot-field-hint bot-character-count">
                                            <span>Keep instructions clear. Store reference material in Knowledge.</span>
                                            <span>{settings.instructions.length}/6000</span>
                                        </div>
                                    </section>
                                </>
                            )}
                            {editorSection === 'appearance' && (
                                <>
                                    {' '}
                                    <section className="panel bot-section">
                                        <div className="assistant-appearance-heading">
                                            <h2>Your brand, in a conversation.</h2>
                                            <button
                                                type="button"
                                                className="btn btn-secondary"
                                                onClick={() => {
                                                    const root = document.documentElement;
                                                    const accent = getComputedStyle(root).getPropertyValue('--accent').trim();
                                                    field('appearance', {
                                                        ...settings.appearance,
                                                        theme: root.dataset.mode === 'dark' ? 'dark' : 'light',
                                                        ...(/^#[0-9a-f]{6}$/i.test(accent) ? { accent } : {}),
                                                    });
                                                }}
                                            >
                                                Match workspace theme
                                            </button>
                                        </div>
                                        <p>A familiar look for your brand.</p>
                                        <div className="bot-settings-row">
                                            <div>
                                                <label className="form-label" htmlFor="bot-theme">
                                                    Theme
                                                </label>
                                                <select
                                                    className="form-input"
                                                    id="bot-theme"
                                                    value={settings.appearance.theme}
                                                    onChange={(event) => field('appearance', { ...settings.appearance, theme: event.target.value as BotSettings['appearance']['theme'] })}
                                                >
                                                    <option value="system">Follow system</option>
                                                    <option value="light">Light</option>
                                                    <option value="dark">Dark</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="form-label" htmlFor="bot-accent">
                                                    Accent color
                                                </label>
                                                <div className="bot-color-input">
                                                    <input
                                                        type="color"
                                                        id="bot-accent"
                                                        value={settings.appearance.accent}
                                                        onChange={(event) => field('appearance', { ...settings.appearance, accent: event.target.value })}
                                                    />
                                                    <span>{settings.appearance.accent.toUpperCase()}</span>
                                                </div>
                                                <div className="studio-color-presets" role="group" aria-label="Accent color presets">
                                                    {[
                                                        { name: 'Teal', color: '#0f766e' },
                                                        { name: 'Blue', color: '#2563eb' },
                                                        { name: 'Violet', color: '#7c3aed' },
                                                        { name: 'Rose', color: '#be185d' },
                                                        { name: 'Slate', color: '#475569' },
                                                    ].map((preset) => (
                                                        <button
                                                            key={preset.color}
                                                            type="button"
                                                            aria-label={preset.name + ' accent'}
                                                            aria-pressed={settings.appearance.accent.toLowerCase() === preset.color}
                                                            style={{ backgroundColor: preset.color }}
                                                            onClick={() => field('appearance', { ...settings.appearance, accent: preset.color })}
                                                        >
                                                            {settings.appearance.accent.toLowerCase() === preset.color && <Icon name="check" className="size-4" />}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    </section>
                                    <StudioWidgetFields
                                        settings={settings}
                                        onChange={setSettings}
                                        workspaceId={workspace.id}
                                        botId={bot.id}
                                        disabled={!editable || busy}
                                        onUploadState={setUploading}
                                    />
                                </>
                            )}
                            {editorSection === 'advanced' && (
                                <>
                                    {' '}
                                    <section className="panel bot-section">
                                        <details className="bot-advanced" open>
                                            <summary>Advanced settings</summary>
                                            <p>Use the supported controls for your selected model.</p>
                                            <label className="form-label" htmlFor="bot-model">
                                                AI model
                                            </label>
                                            <select
                                                className="form-input"
                                                id="bot-model"
                                                value={modelKey}
                                                onChange={(event) => {
                                                    const selected = models.find((model) => model.key === event.target.value);
                                                    setModelKey(event.target.value);
                                                    if (selected)
                                                        setSettings((current) => ({
                                                            ...current,
                                                            maximumOutputTokens: Math.min(current.maximumOutputTokens, selected.maximumOutputTokens, 4096),
                                                            behavior: {
                                                                ...current.behavior,
                                                                temperature: selected.supportsTemperature
                                                                    ? current.behavior.temperature === null
                                                                        ? null
                                                                        : Math.min(current.behavior.temperature, selected.maximumTemperature)
                                                                    : null,
                                                            },
                                                        }));
                                                }}
                                            >
                                                {!models.some((model) => model.key === modelKey) && <option value={modelKey}>Current model — unavailable for new chatbots</option>}
                                                {models.map((model) => (
                                                    <option key={model.key} value={model.key}>
                                                        {model.label} · {model.provider} · {model.costTier}
                                                    </option>
                                                ))}
                                            </select>
                                            <p className="bot-field-hint">
                                                {models.find((model) => model.key === modelKey)?.configured
                                                    ? 'AI connection is configured. These settings will be used when your chatbot is published.'
                                                    : 'AI connection needs setup. You can continue customizing your draft.'}
                                            </p>
                                            <label className="form-label" htmlFor="studio-tone">
                                                Response style
                                            </label>
                                            <select
                                                className="form-input"
                                                id="studio-tone"
                                                value={settings.behavior.tone}
                                                onChange={(event) => field('behavior', { ...settings.behavior, tone: event.target.value as BotSettings['behavior']['tone'] })}
                                            >
                                                <option value="friendly">Friendly</option>
                                                <option value="professional">Professional</option>
                                                <option value="concise">Concise</option>
                                            </select>
                                            <label className="studio-checkbox">
                                                <input
                                                    type="checkbox"
                                                    checked={settings.behavior.showCitations}
                                                    onChange={(event) => field('behavior', { ...settings.behavior, showCitations: event.target.checked })}
                                                />{' '}
                                                Show source references with answers
                                            </label>
                                            {models.find((model) => model.key === modelKey)?.supportsTemperature && (
                                                <>
                                                    <label className="form-label" htmlFor="studio-temperature">
                                                        Temperature (optional)
                                                    </label>
                                                    <input
                                                        id="studio-temperature"
                                                        className="form-input"
                                                        type="number"
                                                        min={0}
                                                        max={models.find((model) => model.key === modelKey)?.maximumTemperature ?? 2}
                                                        step={0.1}
                                                        value={settings.behavior.temperature ?? ''}
                                                        placeholder="Provider default"
                                                        onChange={(event) => field('behavior', { ...settings.behavior, temperature: event.target.value === '' ? null : Number(event.target.value) })}
                                                    />
                                                </>
                                            )}
                                            <label className="form-label" htmlFor="bot-output">
                                                Maximum response tokens
                                            </label>
                                            <input
                                                className="form-input"
                                                id="bot-output"
                                                type="number"
                                                min={64}
                                                max={Math.min(4096, models.find((model) => model.key === modelKey)?.maximumOutputTokens ?? 4096)}
                                                step={1}
                                                value={settings.maximumOutputTokens}
                                                onChange={(event) => field('maximumOutputTokens', Number(event.target.value))}
                                                required
                                            />
                                            <p className="bot-field-hint">A shorter limit keeps replies concise. Range: 64–4096.</p>
                                            <label className="form-label" htmlFor="bot-availability">
                                                Availability
                                            </label>
                                            <select className="form-input" id="bot-availability" value={status} onChange={(event) => setStatus(event.target.value as Chatbot['status'])}>
                                                {status === 'live' && (
                                                    <option value="live" disabled>
                                                        Live
                                                    </option>
                                                )}
                                                <option value="draft">Draft — not published</option>
                                                <option value="paused">Paused</option>
                                            </select>
                                            <p className="bot-field-hint">Saving settings does not publish this chatbot.</p>
                                        </details>
                                    </section>
                                </>
                            )}
                        </fieldset>
                    </form>
                    {workspace.role === 'owner' && editorSection === 'advanced' && (
                        <section className="panel bot-section bot-delete">
                            <details>
                                <summary>Delete chatbot</summary>
                                <p>
                                    This permanently removes this chatbot. Type <strong>{saved.name}</strong> to confirm.
                                </p>
                                <label className="sr-only" htmlFor="bot-delete-name">
                                    Confirm chatbot name
                                </label>
                                <div className="workspace-create-row">
                                    <input id="bot-delete-name" className="form-input" value={deleteName} onChange={(event) => setDeleteName(event.target.value)} disabled={busy} />
                                    <button
                                        className="btn crm-danger"
                                        disabled={busy || deleteName !== saved.name}
                                        onClick={async () => {
                                            setBusy(true);
                                            setError('');
                                            try {
                                                await http.delete('/api/workspaces/' + workspace.id + '/bots/' + bot.id);
                                                notify('Chatbot deleted.');
                                                setSaved({ ...saved, name, modelKey, settings, status });
                                                router.replace('/w/' + workspace.id + '/bots');
                                                router.refresh();
                                            } catch (reason) {
                                                setError(reason instanceof Error ? reason.message : 'Could not delete chatbot.');
                                                setBusy(false);
                                            }
                                        }}
                                    >
                                        Delete chatbot
                                    </button>
                                </div>
                            </details>
                        </section>
                    )}
                </div>
                <BotPreview name={name} settings={settings} workspaceId={workspace.id} botId={bot.id} />
            </div>
        </BotFrame>
    );
}
