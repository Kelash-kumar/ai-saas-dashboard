'use client';
import type { ConversationMessage } from '@/lib/contracts/conversations.generated';
import type { Citation } from '@/lib/contracts/chat-v1.generated';
const states: Record<string, string> = {
    pending: 'Preparing',
    generating: 'Responding',
    cancelling: 'Stopping',
    completed: 'Complete',
    cancelled: 'Stopped',
    failed: 'Failed',
    interrupted: 'Interrupted',
};
export function ChatTranscript({
    messages,
    greeting,
    onCitation,
    publicView = false,
}: {
    messages: ConversationMessage[];
    greeting: string;
    onCitation: (citation: Citation) => void;
    publicView?: boolean;
}) {
    return (
        <div className="chat-transcript" aria-label="Conversation messages" aria-live="polite" aria-relevant="additions text">
            {!messages.length && (
                <article className="chat-message is-assistant">
                    <span className="chat-message-role">Assistant</span>
                    <div className="chat-message-copy">{greeting}</div>
                </article>
            )}
            {messages.map((message) => (
                <article className={'chat-message is-' + message.role} key={message.requestId + ':' + message.role}>
                    <div className="chat-message-meta">
                        <span className="chat-message-role">{message.role === 'user' ? 'User' : 'Assistant'}</span>
                        {message.role === 'assistant' && (
                            <span className={'chat-message-state ' + (message.state === 'failed' || message.state === 'interrupted' ? 'is-warning' : '')}>
                                {states[message.state] ?? message.state}
                            </span>
                        )}
                    </div>
                    <div className="chat-message-copy">{message.content || (['pending', 'generating', 'cancelling'].includes(message.state) ? 'Thinking…' : 'No response text was saved.')}</div>
                    {message.citations.length > 0 && (
                        <div className="chat-message-sources">
                            <span>Knowledge provided</span>
                            {message.citations.map((citation, index) => (
                                <button type="button" key={citation.citationId ?? index} onClick={() => onCitation(citation)} disabled={publicView ? !citation.url : !citation.citationId}>
                                    [{citation.reference ?? index + 1}] {citation.label}
                                    {citation.url ? ' · Webpage' : citation.page ? ' · p. ' + citation.page : ''}
                                </button>
                            ))}
                        </div>
                    )}
                    {message.role === 'assistant' && (message.state === 'cancelled' || message.state === 'interrupted' || message.state === 'failed') && (
                        <p className="chat-message-note">
                            {message.state === 'cancelled' ? 'This response was stopped.' : 'This response did not finish.'}
                            {!publicView && ' Check Usage & limits for any held credits before starting a new request.'}
                        </p>
                    )}
                </article>
            ))}
        </div>
    );
}
