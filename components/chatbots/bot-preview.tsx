'use client';
import { useState } from 'react';
import { ChatWidget } from '@/components/widget/chat-widget';
import type { BotSettings } from '@/lib/chatbots/types';
export function BotPreview({ name, settings, workspaceId, botId, compact = false }: { name: string; settings: BotSettings; workspaceId?: string; botId?: string; compact?: boolean }) {
    const [state, setState] = useState<'greeting' | 'offline' | 'error'>('greeting');
    const [mobile, setMobile] = useState(false);
    const avatarUrl = settings.identity.avatarId && workspaceId && botId ? `/api/bot-avatars/${workspaceId}/${botId}?id=${settings.identity.avatarId}` : undefined;
    return (
        <aside className={'bot-preview-panel studio-preview' + (compact ? ' is-compact-preview' : '')}>
            {!compact && (
                <>
                    <div className="bot-preview-label">
                        <span>LIVE DESIGN PREVIEW</span>
                        <div className="studio-device-switch">
                            <button type="button" aria-pressed={!mobile} onClick={() => setMobile(false)}>
                                Desktop
                            </button>
                            <button type="button" aria-pressed={mobile} onClick={() => setMobile(true)}>
                                Mobile
                            </button>
                        </div>
                    </div>
                    <label className="studio-preview-state" htmlFor="widget-preview-state">
                        Preview state
                    </label>
                    <select id="widget-preview-state" className="form-input" value={state} onChange={(event) => setState(event.target.value as typeof state)}>
                        <option value="greeting">Greeting</option>
                        <option value="offline">Unavailable</option>
                        <option value="error">Error</option>
                    </select>
                </>
            )}
            <div
                className="widget-preview-canvas"
                data-mobile={mobile}
                style={{
                    paddingBottom: settings.widget.offsetY,
                    paddingLeft: settings.widget.position === 'left' ? settings.widget.offsetX : 8,
                    paddingRight: settings.widget.position === 'right' ? settings.widget.offsetX : 8,
                }}
            >
                <ChatWidget name={name} settings={settings} avatarUrl={avatarUrl} state={state} />
            </div>
            {!compact && <p>Suggested questions fill the message field. Save changes to update your chatbot.</p>}
        </aside>
    );
}
