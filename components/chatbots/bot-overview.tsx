import Link from 'next/link';
import { BotFrame } from './bot-frame';
import { BotPreview } from './bot-preview';
import { Icon } from '@/components/ui/icon';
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
    const ready = sources.filter((s) => s.state === 'active' && s.activeRevision !== null).length;
    const processing = sources.filter((s) => s.state === 'active' && s.job && ['queued', 'running', 'retry', 'uploading', 'awaiting_upload'].includes(s.job.status)).length;
    const tested = conversations.some((c) => c.state === 'completed');
    const live = publication.enabled && bot.status === 'live';
    const next = !ready
        ? { href: '/knowledge', label: workspace.role === 'viewer' ? 'View knowledge' : 'Add knowledge' }
        : !tested
          ? { href: '/playground', label: 'Test your assistant' }
          : { href: '/publish', label: live ? 'Manage publishing' : workspace.role === 'owner' ? 'Publish your chatbot' : 'Review publishing' };
    const steps = [
        {
            title: 'Make it yours',
            description: 'Choose a logo, greeting, colours and the way your assistant responds.',
            href: '/settings',
            label: workspace.role === 'viewer' ? 'View settings' : 'Customize settings',
            state: 'Optional',
            done: false,
        },
        {
            title: 'Add your knowledge',
            description: ready
                ? `${ready} ready source${ready === 1 ? '' : 's'} available for answers.`
                : processing
                  ? 'Your sources are processing. You can continue when they are ready.'
                  : workspace.role === 'viewer'
                    ? 'Your team’s sources will appear here when an owner or editor adds them.'
                    : 'Add your website, a PDF, or a few answers in plain text.',
            href: '/knowledge',
            label: workspace.role === 'viewer' ? 'View knowledge' : ready ? 'Manage knowledge' : 'Add knowledge',
            state: ready ? 'Ready' : processing ? 'Processing' : 'Start here',
            done: ready > 0,
        },
        {
            title: 'Try a real question',
            description: 'Check answers and sources privately before sharing with customers.',
            href: '/playground',
            label: 'Open playground',
            state: tested ? 'Tested' : 'Try it',
            done: tested,
        },
        {
            title: 'Share your assistant',
            description: live ? 'Your public link and website widget are available.' : 'Review public knowledge, then copy a link or your website script.',
            href: '/publish',
            label: live ? 'Manage publishing' : workspace.role === 'owner' ? 'Review & publish' : 'View publishing',
            state: live ? 'Published' : bot.status === 'paused' ? 'Paused' : 'Not published',
            done: live,
        },
    ];
    return (
        <BotFrame workspace={workspace} bot={bot} active="overview">
            <section className="panel bot-welcome">
                <div>
                    <span className="eyebrow">YOUR ASSISTANT AT A GLANCE</span>
                    <h2>{live ? 'Your assistant is live.' : ready ? 'Your knowledge is ready. Let’s try it.' : 'Let’s set up your assistant.'}</h2>
                    <p>
                        {live
                            ? 'Keep answers useful by updating your knowledge and checking customer conversations.'
                            : 'A few simple steps take you from a private draft to an assistant on your website.'}
                    </p>
                </div>
                <Link className="btn btn-primary" href={base + next.href}>
                    {next.label}
                    <span aria-hidden="true">→</span>
                </Link>
            </section>
            <div className="bot-summary-grid" aria-label="Assistant readiness">
                <Link className="panel bot-summary-card" href={base + '/knowledge'}>
                    <span>Knowledge sources</span>
                    <strong>
                        {ready}
                        <small> ready</small>
                    </strong>
                    <p>{processing ? `${processing} processing` : 'PDFs, text and website pages'}</p>
                </Link>
                <Link className="panel bot-summary-card" href={base + '/playground'}>
                    <span>Private testing</span>
                    <strong>{tested ? 'Tested' : 'Ready to try'}</strong>
                    <p>Ask questions in the playground</p>
                </Link>
                <Link className="panel bot-summary-card" href={base + '/publish'}>
                    <span>Public access</span>
                    <strong>{live ? 'Published' : bot.status === 'paused' ? 'Paused' : 'Not published'}</strong>
                    <p>{live ? 'Link and widget available' : 'Publish when you are ready'}</p>
                </Link>
            </div>
            <div className="bot-editor-layout">
                <section className="panel bot-section bot-onboarding">
                    <div className="bot-section-title">
                        <h2>{live ? 'Manage your assistant' : 'Your setup guide'}</h2>
                        <p>Follow these steps at your own pace. You can change settings anytime.</p>
                    </div>
                    <ol className="bot-guide-list">
                        {steps.map((step, index) => (
                            <li key={step.href}>
                                <span className={'bot-guide-number ' + (step.done ? 'is-done' : '')}>{step.done ? <Icon name="check" className="size-4" /> : index + 1}</span>
                                <div>
                                    <div className="bot-guide-title">
                                        <h3>{step.title}</h3>
                                        <span className={'bot-guide-state ' + (step.done ? 'is-done' : '')}>{step.state}</span>
                                    </div>
                                    <p>{step.description}</p>
                                    <Link href={base + step.href}>
                                        {step.label} <span aria-hidden="true">→</span>
                                    </Link>
                                </div>
                            </li>
                        ))}
                    </ol>
                </section>
                <div className="bot-overview-preview">
                    <BotPreview name={bot.name} settings={bot.settings} workspaceId={workspace.id} botId={bot.id} />
                    <p className="bot-preview-caption">Appearance preview · Try real answers in Playground</p>
                </div>
            </div>
        </BotFrame>
    );
}
