import Link from 'next/link';
import { BotFrame } from './bot-frame';
import { BotPreview } from './bot-preview';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon';
import type { Workspace } from '@/lib/workspaces/types';
import type { Chatbot } from '@/lib/chatbots/types';
import type { KnowledgeSource } from '@/lib/knowledge/types';
import type { Publication } from '@/lib/chatbots/public-types';
import type { ConversationSummary } from '@/lib/contracts/conversations.generated';

export function BotOverview({
    workspace,
    bot,
    sources,
    publication,
    conversations,
}: {
    workspace: Workspace;
    bot: Chatbot;
    sources: KnowledgeSource[];
    publication: Publication;
    conversations: ConversationSummary[];
}) {
    const base = `/w/${workspace.id}/bots/${bot.id}`;
    const ready = sources.filter((source) => source.state === 'active' && source.activeRevision !== null).length;
    const processing = sources.filter((source) => source.state === 'active' && source.job && ['queued', 'running', 'retry', 'uploading', 'awaiting_upload'].includes(source.job.status)).length;
    const tested = conversations.some((conversation) => conversation.state === 'completed');
    const live = publication.enabled && bot.status === 'live';
    const editable = workspace.role !== 'viewer';
    const steps: { title: string; description: string; href: string; done: boolean; icon: IconName; action: string }[] = [
        {
            title: 'Give it something to know',
            description: ready ? `${ready} source${ready === 1 ? '' : 's'} ready for answers.` : processing ? 'Your knowledge is being prepared.' : 'Add your website, a document, or a few answers.',
            href: '/knowledge',
            done: ready > 0,
            icon: 'book',
            action: ready ? 'Manage knowledge' : editable ? 'Add knowledge' : 'View knowledge',
        },
        {
            title: 'Have a little conversation',
            description: tested ? 'You’ve tried your assistant. Keep improving its answers.' : 'Ask a real question and see how it responds.',
            href: '/playground',
            done: tested,
            icon: 'chat',
            action: 'Test chat',
        },
        {
            title: 'Let the conversations begin',
            description: live ? 'Your chatbot is published and ready to help.' : 'Share a link or add a chat bubble to your website.',
            href: '/publish',
            done: live,
            icon: 'globe',
            action: live ? 'Manage publishing' : workspace.role === 'owner' ? 'Review & publish' : 'View publishing',
        },
    ];
    const next = steps.find((step) => !step.done) ?? steps[1]!;
    const complete = steps.filter((step) => step.done).length;
    return (
        <BotFrame workspace={workspace} bot={bot} active="overview">
            <div className="assistant-home-grid">
                <div className="assistant-home-main">
                    <section className="assistant-welcome">
                        <span className="assistant-kicker">
                            <Icon name="sparkles" className="size-4" /> {live ? 'OUT IN THE WORLD' : 'LET’S BRING IT TO LIFE'}
                        </span>
                        <h2>
                            {live ? 'A helping hand,' : 'A little knowledge,'}
                            <br />
                            <span>{live ? 'always on hand.' : 'a lot of possibility.'}</span>
                        </h2>
                        <p>
                            {live
                                ? 'Your assistant is live. Keep its knowledge fresh and take a look at the conversations.'
                                : 'Your chatbot is created. Now teach it what matters, try a conversation, and share it when you’re ready.'}
                        </p>
                        <Link className="btn btn-primary" href={base + next.href}>
                            <Icon name={next.icon} className="size-4" />
                            {next.action}
                        </Link>
                        <Link className="assistant-quiet-link" href={base + '/settings'}>
                            Make it look like you
                        </Link>
                    </section>
                    <section className="panel assistant-setup-guide" aria-label="Chatbot setup">
                        <div className="assistant-guide-heading">
                            <div>
                                <h3>Your launch checklist</h3>
                                <p>Three small steps. A helpful new teammate.</p>
                            </div>
                            <span>{complete} of 3 ready</span>
                        </div>
                        <div className="assistant-progress" role="progressbar" aria-label="Launch checklist progress" aria-valuemin={0} aria-valuemax={3} aria-valuenow={complete}>
                            <span style={{ width: `${(complete / 3) * 100}%` }} />
                        </div>
                        <ol>
                            {steps.map((step) => (
                                <li key={step.href} className={step.done ? 'is-done' : ''}>
                                    <span className="assistant-step-icon">
                                        <Icon name={step.done ? 'check' : step.icon} className="size-5" />
                                    </span>
                                    <div>
                                        <h4>{step.title}</h4>
                                        <p>{step.description}</p>
                                    </div>
                                    <Link href={base + step.href}>{step.action}</Link>
                                </li>
                            ))}
                        </ol>
                    </section>
                    <div className="assistant-small-stats" aria-label="Assistant readiness">
                        <span>
                            <Icon name="book" className="size-4" />
                            <strong>{ready}</strong> ready sources
                        </span>
                        <span>
                            <Icon name="chat" className="size-4" />
                            <strong>{conversations.length}</strong> recent conversations
                        </span>
                        <span>
                            <Icon name="globe" className="size-4" />
                            {live ? 'Published' : 'Private draft'}
                        </span>
                    </div>
                </div>
                <div className="bot-overview-preview assistant-home-preview">
                    <div className="assistant-preview-heading">
                        <span>Your chatbot, at a glance</span>
                        <Link href={base + '/settings'}>Customize</Link>
                    </div>
                    <BotPreview compact name={bot.name} settings={bot.settings} workspaceId={workspace.id} botId={bot.id} />
                    <div className="assistant-preview-footnote">
                        <Icon name="view" className="size-4" />
                        Appearance preview. Try real answers in Test chat.
                    </div>
                </div>
            </div>
        </BotFrame>
    );
}
