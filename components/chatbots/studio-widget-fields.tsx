'use client';
import { useState } from 'react';
import { ApiError } from '@/lib/api/client';
import { Icon } from '@/components/ui/icon';
import type { BotSettings } from '@/lib/chatbots/types';
export function StudioWidgetFields({
    settings,
    onChange,
    workspaceId,
    botId,
    disabled,
    onUploadState,
}: {
    settings: BotSettings;
    onChange: (settings: BotSettings) => void;
    workspaceId: string;
    botId: string;
    disabled: boolean;
    onUploadState: (busy: boolean) => void;
}) {
    const [error, setError] = useState('');
    const [uploading, setUploading] = useState(false);
    const [tab, setTab] = useState<'brand' | 'copy' | 'layout' | 'questions'>('brand');
    const widget = settings.widget;
    function field<K extends keyof BotSettings['widget']>(key: K, value: BotSettings['widget'][K]) {
        onChange({ ...settings, widget: { ...widget, [key]: value } });
    }
    async function upload(file: File) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2097152) {
            setError('Choose a PNG, JPEG or WebP image up to 2 MB.');
            return;
        }
        setUploading(true);
        onUploadState(true);
        setError('');
        try {
            const response = await fetch(`/api/bot-avatars/${workspaceId}/${botId}`, {
                method: 'POST',
                headers: { 'Content-Type': file.type },
                body: file,
                credentials: 'same-origin',
                signal: AbortSignal.timeout(15000),
            });
            const result = await response.json();
            if (!response.ok) throw new ApiError(response.status, typeof result.message === 'string' ? result.message : 'Logo upload failed.');
            onChange({ ...settings, identity: { ...settings.identity, avatarId: result.data.id as string } });
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Logo upload failed.');
        } finally {
            setUploading(false);
            onUploadState(false);
        }
    }
    return (
        <section className="panel bot-section studio-widget-editor">
            <h2>Widget studio</h2>
            <p>Customize your visitor experience and see changes in the preview.</p>
            <div className="studio-editor-tabs" role="group" aria-label="Widget settings">
                {(
                    [
                        { key: 'brand', label: 'Brand identity', description: 'Name & logo', icon: 'bot' },
                        { key: 'copy', label: 'Wording', description: 'Labels & messages', icon: 'chat' },
                        { key: 'layout', label: 'Layout', description: 'Position & shape', icon: 'grid' },
                        { key: 'questions', label: 'Suggested questions', description: 'Conversation starters', icon: 'sparkles' },
                    ] as const
                ).map((item) => (
                    <button key={item.key} type="button" aria-label={item.label} aria-pressed={tab === item.key} onClick={() => setTab(item.key)}>
                        <Icon name={item.icon} className="size-5" />
                        <span>
                            <strong>{item.label}</strong>
                            <small>{item.description}</small>
                        </span>
                    </button>
                ))}
            </div>
            <div className="studio-section-caption">
                <strong>
                    {tab === 'brand'
                        ? 'A familiar face for your brand'
                        : tab === 'copy'
                          ? 'Make every message sound like you'
                          : tab === 'layout'
                            ? 'A comfortable fit for your website'
                            : 'Help visitors start the conversation'}
                </strong>
                <p>
                    {tab === 'brand'
                        ? 'Your display name and logo appear in the chat header.'
                        : tab === 'copy'
                          ? 'Edit the words visitors see before, during and after a conversation.'
                          : tab === 'layout'
                            ? 'Adjust the chat bubble and check the result in the live preview.'
                            : 'Add the questions visitors ask most. These appear as quick prompts in your chat.'}
                </p>
            </div>
            {tab === 'brand' && (
                <div>
                    <label className="form-label" htmlFor="studio-display-name">
                        Widget title / display name
                    </label>
                    <input
                        id="studio-display-name"
                        className="form-input"
                        value={settings.identity.displayName}
                        placeholder="Use chatbot name"
                        maxLength={100}
                        onChange={(event) => onChange({ ...settings, identity: { ...settings.identity, displayName: event.target.value } })}
                    />
                    <label className="form-label" htmlFor="studio-avatar">
                        Logo or avatar
                    </label>
                    <input
                        id="studio-avatar"
                        className="form-input"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={disabled || uploading}
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) void upload(file);
                            event.target.value = '';
                        }}
                    />
                    <p className="bot-field-hint">PNG, JPEG or WebP up to 2 MB. Save changes to apply your logo.</p>
                    {uploading && <p role="status">Uploading logo…</p>}
                    {settings.identity.avatarId && (
                        <button type="button" className="btn btn-secondary" onClick={() => onChange({ ...settings, identity: { ...settings.identity, avatarId: null } })}>
                            Remove logo
                        </button>
                    )}
                </div>
            )}
            {tab === 'copy' && (
                <div>
                    {(
                        [
                            { key: 'subtitle', label: 'Status subtitle', max: 120 },
                            { key: 'launcherLabel', label: 'Launcher label', max: 40 },
                            { key: 'inputPlaceholder', label: 'Message placeholder', max: 100 },
                            { key: 'offlineMessage', label: 'Unavailable message', max: 300 },
                            { key: 'errorMessage', label: 'Error message', max: 300 },
                            { key: 'disclosure', label: 'AI disclosure', max: 200 },
                        ] as const
                    ).map((item) => (
                        <div key={item.key}>
                            <label className="form-label" htmlFor={'studio-' + item.key}>
                                {item.label}
                            </label>
                            <input
                                className="form-input"
                                id={'studio-' + item.key}
                                value={widget[item.key]}
                                maxLength={item.max}
                                required={!['subtitle', 'launcherLabel'].includes(item.key)}
                                onChange={(event) => field(item.key, event.target.value)}
                            />
                        </div>
                    ))}
                    <label className="form-label" htmlFor="studio-locale">
                        Widget language
                    </label>
                    <select id="studio-locale" className="form-input" value={widget.locale} onChange={(event) => field('locale', event.target.value as 'en' | 'ur')}>
                        <option value="en">English</option>
                        <option value="ur">Urdu — right to left</option>
                    </select>
                    <p className="bot-field-hint">Controls direction and built-in labels. Write your custom messages above in the matching language.</p>
                </div>
            )}
            {tab === 'layout' && (
                <div>
                    <div className="bot-settings-row">
                        <div>
                            <label className="form-label" htmlFor="studio-position">
                                Position
                            </label>
                            <select id="studio-position" className="form-input" value={widget.position} onChange={(event) => field('position', event.target.value as 'left' | 'right')}>
                                <option value="right">Bottom right</option>
                                <option value="left">Bottom left</option>
                            </select>
                        </div>
                        <div>
                            <label className="form-label" htmlFor="studio-size">
                                Size
                            </label>
                            <select id="studio-size" className="form-input" value={widget.size} onChange={(event) => field('size', event.target.value as typeof widget.size)}>
                                <option value="comfortable">Comfortable</option>
                                <option value="compact">Compact</option>
                            </select>
                        </div>
                    </div>
                    <div className="bot-settings-row">
                        {(['offsetX', 'offsetY'] as const).map((key) => (
                            <div key={key}>
                                <label className="form-label" htmlFor={'studio-' + key}>
                                    {key === 'offsetX' ? 'Side spacing (px)' : 'Bottom spacing (px)'}
                                </label>
                                <input
                                    id={'studio-' + key}
                                    className="form-input"
                                    type="number"
                                    min={8}
                                    max={64}
                                    required
                                    value={widget[key]}
                                    onChange={(event) => field(key, Number(event.target.value))}
                                />
                            </div>
                        ))}
                    </div>
                    <label className="form-label" htmlFor="studio-radius">
                        Corners
                    </label>
                    <select id="studio-radius" className="form-input" value={widget.radius} onChange={(event) => field('radius', event.target.value as typeof widget.radius)}>
                        <option value="rounded">Rounded</option>
                        <option value="soft">Soft</option>
                        <option value="square">Square</option>
                    </select>
                </div>
            )}
            {tab === 'questions' && (
                <div>
                    <p className="bot-field-hint">{widget.suggestedQuestions.length} of 6 questions · Reference answers belong in Knowledge.</p>
                    {!widget.suggestedQuestions.length && (
                        <div className="studio-questions-empty">
                            <Icon name="chat" className="size-6" />
                            <strong>A little nudge goes a long way.</strong>
                            <p>Add a question such as “What services do you offer?” to help visitors get started.</p>
                        </div>
                    )}
                    <div className="studio-suggestions-editor">
                        {widget.suggestedQuestions.map((question, index) => (
                            <div className="studio-suggestion-row" key={index}>
                                <div>
                                    <label className="form-label" htmlFor={'suggestion-label-' + index}>
                                        Button label {index + 1} (optional)
                                    </label>
                                    <input
                                        id={'suggestion-label-' + index}
                                        className="form-input"
                                        maxLength={60}
                                        value={question.label}
                                        placeholder="Use the question text"
                                        onChange={(event) =>
                                            field(
                                                'suggestedQuestions',
                                                widget.suggestedQuestions.map((q, i) => (i === index ? { ...q, label: event.target.value } : q)),
                                            )
                                        }
                                    />
                                    <label className="form-label" htmlFor={'suggestion-message-' + index}>
                                        Question {index + 1}
                                    </label>
                                    <textarea
                                        id={'suggestion-message-' + index}
                                        className="form-input"
                                        rows={2}
                                        maxLength={300}
                                        required
                                        value={question.message}
                                        onChange={(event) =>
                                            field(
                                                'suggestedQuestions',
                                                widget.suggestedQuestions.map((q, i) => (i === index ? { ...q, message: event.target.value } : q)),
                                            )
                                        }
                                    />
                                </div>
                                <div className="studio-suggestion-actions">
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        disabled={index === 0}
                                        aria-label={`Move question ${index + 1} up`}
                                        onClick={() => {
                                            const next = [...widget.suggestedQuestions];
                                            [next[index - 1], next[index]] = [next[index]!, next[index - 1]!];
                                            field('suggestedQuestions', next);
                                        }}
                                    >
                                        Earlier
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        disabled={index === widget.suggestedQuestions.length - 1}
                                        aria-label={`Move question ${index + 1} down`}
                                        onClick={() => {
                                            const next = [...widget.suggestedQuestions];
                                            [next[index + 1], next[index]] = [next[index]!, next[index + 1]!];
                                            field('suggestedQuestions', next);
                                        }}
                                    >
                                        Later
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        aria-label={`Remove question ${index + 1}`}
                                        onClick={() =>
                                            field(
                                                'suggestedQuestions',
                                                widget.suggestedQuestions.filter((_, i) => i !== index),
                                            )
                                        }
                                    >
                                        Remove
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={widget.suggestedQuestions.length >= 6}
                        onClick={() => field('suggestedQuestions', [...widget.suggestedQuestions, { label: '', message: '' }])}
                    >
                        Add suggested question
                    </button>
                </div>
            )}
            {error && (
                <p className="knowledge-error" role="alert">
                    {error}
                </p>
            )}
        </section>
    );
}
