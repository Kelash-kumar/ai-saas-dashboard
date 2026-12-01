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
        description: 'Answer questions about your business.',
        instructions: 'You are a helpful customer support assistant. Answer from the supplied knowledge, explain clearly, and use the fallback response when evidence is missing.',
    },
    {
        id: 'sales',
        label: 'Product guide',
        description: 'Help people find the right product.',
        instructions:
            'You are a friendly product assistant. Explain products using the supplied knowledge. Do not invent prices, discounts or capabilities. Use the fallback response when evidence is missing.',
    },
    {
        id: 'internal',
        label: 'Team assistant',
        description: 'Make internal knowledge easy to find.',
        instructions: 'You help team members find information in the supplied knowledge. Give concise, source-grounded answers. Use the fallback response when evidence is missing.',
    },
] as const;

/** One creation flow for an existing workspace and first-time onboarding. */
export function CreateBot({ workspace, models = [] }: { workspace?: Workspace; models?: ChatModel[] }) {
    const router = useRouter();
    const [preset, setPreset] = useState('support');
    const [name, setName] = useState('');
    const [workspaceName, setWorkspaceName] = useState('My workspace');
    const [createdWorkspace, setCreatedWorkspace] = useState<Workspace | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const Heading = workspace ? 'h1' : 'h2';
    const defaultModel = models.find((model) => model.default) ?? models[0];
    async function create(event: React.FormEvent) {
        event.preventDefault();
        if (busy || !name.trim()) return;
        setBusy(true);
        setError('');
        try {
            let target = workspace ?? createdWorkspace;
            if (!target) {
                target = (await http.post<{ data: Workspace }>('/api/workspaces', { name: workspaceName.trim() || 'My workspace' })).data;
                setCreatedWorkspace(target);
            }
            const available = workspace ? models : (await http.get<{ data: ChatModel[] }>(`/api/workspaces/${target.id}/models`)).data;
            const model = available.find((item) => item.default) ?? available[0];
            if (!model) throw new Error('Your workspace is ready. An administrator needs to enable an AI model before you can create a chatbot.');
            const root = document.documentElement;
            const accent = getComputedStyle(root).getPropertyValue('--accent').trim();
            const result = await http.post<{ data: Chatbot }>(`/api/workspaces/${target.id}/bots`, {
                name: name.trim(),
                modelKey: model.key,
                settings: {
                    instructions: presets.find((item) => item.id === preset)!.instructions,
                    appearance: { theme: root.dataset.mode === 'dark' ? 'dark' : 'light', ...(/^#[0-9a-f]{6}$/i.test(accent) ? { accent } : {}) },
                },
            });
            router.push(`/w/${target.id}/bots/${result.data.id}/knowledge`);
            router.refresh();
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : 'Could not create chatbot.');
        } finally {
            setBusy(false);
        }
    }
    return (
        <div className="assistant-create-page">
            {workspace && (
                <Link className="workspace-back" href={`/w/${workspace.id}/bots`}>
                    <Icon name="back" className="size-4" />
                    All chatbots
                </Link>
            )}
            <div className="assistant-create-layout">
                <div className="assistant-create-copy">
                    <span className="assistant-kicker">
                        <Icon name="sparkles" className="size-4" /> Made simple
                    </span>
                    <Heading className="assistant-create-title">
                        {workspace ? 'Meet your next' : 'Your first chatbot,'}
                        <br />
                        <span>{workspace ? 'helpful assistant.' : 'without the complexity.'}</span>
                    </Heading>
                    <p>Give it a name. Add what it should know. Make it yours.</p>
                    <div className="assistant-create-example" aria-hidden="true">
                        <span className="assistant-demo-avatar">
                            <Icon name="bot" className="size-6" />
                        </span>
                        <div>
                            <strong>{name.trim() || 'Your assistant'}</strong>
                            <span>Here to lend a hand</span>
                        </div>
                        <p>Hi there! What can I help you with today?</p>
                        <div className="assistant-demo-question">What would you like to know?</div>
                    </div>
                    <p className="assistant-create-note">
                        <Icon name="check" className="size-4" />
                        Private until you choose to publish.
                    </p>
                </div>
                <form className="panel assistant-create-form" onSubmit={create}>
                    <span className="assistant-kicker">LET’S START WITH THE BASICS</span>
                    <h2>A name. That’s all you need.</h2>
                    <p>You can change everything later.</p>
                    <label className="form-label" htmlFor="bot-create-name">
                        Chatbot name
                    </label>
                    <input
                        id="bot-create-name"
                        name="name"
                        className="form-input"
                        placeholder="e.g. Acme Assistant"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required
                        maxLength={100}
                        autoFocus
                        disabled={busy}
                    />
                    <fieldset className="assistant-purpose" disabled={busy}>
                        <legend>What’s its main job?</legend>
                        {presets.map((item) => (
                            <label className={preset === item.id ? 'is-selected' : ''} key={item.id}>
                                <input type="radio" name="purpose" value={item.id} checked={preset === item.id} onChange={() => setPreset(item.id)} />
                                <span>
                                    <strong>{item.label}</strong>
                                    <small>{item.description}</small>
                                </span>
                            </label>
                        ))}
                    </fieldset>
                    {!workspace && (
                        <details className="assistant-optional">
                            <summary>
                                Workspace name <span>Optional</span>
                            </summary>
                            <label className="form-label" htmlFor="first-workspace-name">
                                Workspace name
                            </label>
                            <input
                                id="first-workspace-name"
                                className="form-input"
                                value={workspaceName}
                                onChange={(event) => setWorkspaceName(event.target.value)}
                                maxLength={100}
                                disabled={busy || !!createdWorkspace}
                            />
                            <p>A workspace keeps your chatbots and team together. We’ll create it for you.</p>
                        </details>
                    )}
                    {error && (
                        <p className="login-error" role="alert">
                            {error}
                        </p>
                    )}
                    {workspace && !defaultModel && (
                        <p className="login-error" role="alert">
                            An administrator needs to enable an AI model before you can create a chatbot.
                        </p>
                    )}
                    <button className="btn btn-primary assistant-create-submit" disabled={busy || !name.trim() || (!!workspace && !defaultModel)}>
                        <Icon name="plus" className="size-4" />
                        {busy ? 'Creating your chatbot…' : 'Create chatbot'}
                    </button>
                    {createdWorkspace && error && <Link href={`/w/${createdWorkspace.id}/bots`}>Continue to your workspace</Link>}
                    <div className="assistant-create-next">
                        <Icon name="book" className="size-4" />
                        <span>Next, add a website, document or a few answers.</span>
                    </div>
                </form>
            </div>
        </div>
    );
}
