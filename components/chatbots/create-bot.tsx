'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { http } from '@/lib/api/client';
import { Icon } from '@/components/ui/icon';
import type { Workspace } from '@/lib/workspaces/types';
import type { Chatbot, ChatModel } from '@/lib/chatbots/types';

const presets = [
    {
        id: 'support',
        label: 'Customer support',
        description: 'Help customers find clear answers.',
        instructions: 'You are a helpful customer support assistant. Answer from the supplied knowledge, explain clearly, and use the fallback response when evidence is missing.',
    },
    {
        id: 'sales',
        label: 'Product assistant',
        description: 'Guide people to the right product.',
        instructions:
            'You are a friendly product assistant. Explain products using the supplied knowledge. Do not invent prices, discounts or capabilities. Use the fallback response when evidence is missing.',
    },
    {
        id: 'internal',
        label: 'Team assistant',
        description: 'Make team knowledge easier to find.',
        instructions: 'You help team members find information in the supplied knowledge. Give concise, source-grounded answers. Use the fallback response when evidence is missing.',
    },
] as const;
export function CreateBot({ workspace, models }: { workspace: Workspace; models: ChatModel[] }) {
    const router = useRouter();
    const [preset, setPreset] = useState('support');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const defaultModel = models.find((model) => model.default) ?? models[0];
    return (
        <>
            <Link className="workspace-back" href={'/w/' + workspace.id + '/bots'}>
                ← Chatbots
            </Link>
            <header className="page-heading">
                <div>
                    <span className="eyebrow">A NEW CONVERSATION STARTS HERE</span>
                    <h1>Create your chatbot</h1>
                    <p>Start with a name and a purpose. Fine-tune the details whenever you need.</p>
                </div>
            </header>
            <form
                className="panel bot-create"
                onSubmit={async (event) => {
                    event.preventDefault();
                    if (busy || !defaultModel) return;
                    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
                    setBusy(true);
                    setError('');
                    try {
                        const result = await http.post<{ data: Chatbot }>('/api/workspaces/' + workspace.id + '/bots', {
                            name,
                            modelKey: defaultModel.key,
                            settings: { instructions: presets.find((item) => item.id === preset)!.instructions },
                        });
                        router.push('/w/' + workspace.id + '/bots/' + result.data.id);
                        router.refresh();
                    } catch (reason) {
                        setError(reason instanceof Error ? reason.message : 'Could not create chatbot.');
                    } finally {
                        setBusy(false);
                    }
                }}
            >
                <label className="form-label" htmlFor="bot-create-name">
                    Chatbot name
                </label>
                <input id="bot-create-name" name="name" className="form-input" placeholder="e.g. Acme Assistant" required maxLength={100} autoFocus disabled={busy} />
                <p className="bot-field-hint">A name your customers or team will recognize.</p>
                <fieldset className="bot-purpose">
                    <legend>What will it help with?</legend>
                    {presets.map((item) => (
                        <label className={'bot-purpose-option ' + (preset === item.id ? 'is-selected' : '')} key={item.id}>
                            <input type="radio" name="purpose" value={item.id} checked={preset === item.id} onChange={() => setPreset(item.id)} disabled={busy} />
                            <span>
                                <strong>{item.label}</strong>
                                <small>{item.description}</small>
                            </span>
                            <Icon name="check" className="size-5" />
                        </label>
                    ))}
                </fieldset>
                {error && (
                    <p className="login-error" role="alert">
                        {error}
                    </p>
                )}
                <div className="bot-create-footer">
                    <span>
                        <Icon name="roles" className="size-4" />
                        Starts as a private draft
                    </span>
                    <button className="btn btn-primary" disabled={busy || !defaultModel}>
                        <Icon name="plus" className="size-4" />
                        {busy ? 'Creating…' : 'Create chatbot'}
                    </button>
                </div>
            </form>
        </>
    );
}
