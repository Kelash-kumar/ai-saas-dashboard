import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import type { Chatbot } from '@/lib/chatbots/types';
import type { Workspace } from '@/lib/workspaces/types';

export function BotFrame({
    workspace,
    bot,
    active,
    actions,
    children,
}: {
    workspace: Workspace;
    bot: Chatbot;
    active: 'overview' | 'settings' | 'knowledge' | 'search' | 'playground' | 'publish';
    actions?: React.ReactNode;
    children: React.ReactNode;
}) {
    const base = '/w/' + workspace.id + '/bots/' + bot.id;
    return (
        <div className="bot-workspace">
            <Link href={'/w/' + workspace.id + '/bots'} className="workspace-back">
                ← {workspace.name} / Chatbots
            </Link>
            <header className="bot-heading">
                <div className="bot-heading-main">
                    <span className="bot-mark">
                        <Icon name="roles" className="size-6" />
                    </span>
                    <div>
                        <h1>{bot.name}</h1>
                        <p>
                            {workspace.name} <span>·</span> <span className="capitalize">{workspace.role} access</span>
                        </p>
                    </div>
                    <span className={'bot-status bot-status-' + bot.status}>{bot.status}</span>
                </div>
                <div className="bot-heading-actions">{actions}</div>
            </header>
            <nav className="bot-tabs" aria-label="Chatbot navigation">
                <Link href={base} aria-current={active === 'overview' ? 'page' : undefined}>
                    Overview
                </Link>
                <Link href={base + '/settings'} aria-current={active === 'settings' ? 'page' : undefined}>
                    Settings
                </Link>
                <Link href={base + '/knowledge'} aria-current={active === 'knowledge' ? 'page' : undefined}>
                    Knowledge
                </Link>
                <Link href={base + '/playground'} aria-current={active === 'playground' ? 'page' : undefined}>
                    Playground
                </Link>
                <Link href={base + '/publish'} aria-current={active === 'publish' ? 'page' : undefined}>
                    Publish
                </Link>
                <Link href={base + '/search'} aria-current={active === 'search' ? 'page' : undefined}>
                    Search preview
                </Link>
                <Link href={'/w/' + workspace.id + '/usage'}>Usage &amp; limits</Link>
            </nav>
            {children}
        </div>
    );
}
