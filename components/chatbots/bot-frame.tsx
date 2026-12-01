import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import type { IconName } from '@/components/ui/icon';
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
    const base = `/w/${workspace.id}/bots/${bot.id}`;
    const tabs: { id: string; label: string; href: string; icon: IconName }[] = [
        { id: 'overview', label: 'Home', href: base, icon: 'home' },
        { id: 'knowledge', label: 'Knowledge', href: base + '/knowledge', icon: 'book' },
        { id: 'playground', label: 'Test chat', href: base + '/playground', icon: 'chat' },
        { id: 'settings', label: 'Customize', href: base + '/settings', icon: 'palette' },
        { id: 'publish', label: 'Publish', href: base + '/publish', icon: 'globe' },
    ];
    return (
        <div className="bot-workspace assistant-workspace">
            <div className="assistant-breadcrumb">
                <Link href={`/w/${workspace.id}/bots`}>
                    <Icon name="back" className="size-4" /> All chatbots
                </Link>
                <span>/</span>
                <span>{bot.name}</span>
                {workspace.role === 'viewer' && <span className="assistant-readonly">View only</span>}
            </div>
            <header className="bot-heading">
                <div className="bot-heading-main">
                    <span className="bot-mark">
                        <Icon name="bot" className="size-6" />
                    </span>
                    <div>
                        <h1>{bot.name}</h1>
                        <p>Your knowledge. Your voice. One helpful assistant.</p>
                    </div>
                    <span className={'bot-status bot-status-' + bot.status}>{bot.status === 'draft' ? 'Draft' : bot.status}</span>
                </div>
                <div className="bot-heading-actions">{actions}</div>
            </header>
            <div className="assistant-navigation">
                <nav className="bot-tabs" aria-label="Chatbot navigation">
                    {tabs.map((tab) => (
                        <Link key={tab.id} href={tab.href} aria-current={active === tab.id ? 'page' : undefined}>
                            <Icon name={tab.icon} className="size-4" />
                            {tab.label}
                        </Link>
                    ))}
                </nav>
                <details className="assistant-more" key={active}>
                    <summary aria-label="More chatbot tools">
                        <Icon name="dots" className="size-5" />
                        <span>More</span>
                    </summary>
                    <div>
                        <Link href={base + '/search'} aria-current={active === 'search' ? 'page' : undefined}>
                            <Icon name="search" className="size-4" />
                            Search knowledge
                        </Link>
                        <Link href={`/w/${workspace.id}/usage`}>
                            <Icon name="dashboard" className="size-4" />
                            Usage &amp; limits
                        </Link>
                    </div>
                </details>
            </div>
            {children}
        </div>
    );
}
