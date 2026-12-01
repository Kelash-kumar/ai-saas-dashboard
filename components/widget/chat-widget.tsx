'use client';
import Image from 'next/image';
import { useState, type CSSProperties } from 'react';
import { Icon } from '@/components/ui/icon';
import type { BotSettings } from '@/lib/chatbots/types';
export type WidgetConfiguration = Pick<BotSettings, 'greeting' | 'identity' | 'widget' | 'appearance'>;
export function readableColor(hex: string) {
    const values = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    const luminance = (values[0] ?? 0) * 0.2126 + (values[1] ?? 0) * 0.7152 + (values[2] ?? 0) * 0.0722;
    return (luminance + 0.05) / 0.05 > 1.05 / (luminance + 0.05) ? '#000000' : '#ffffff';
}
export function ChatWidget({
    name,
    settings,
    avatarUrl,
    state = 'greeting',
    onSend,
}: {
    name: string;
    settings: WidgetConfiguration;
    avatarUrl?: string;
    state?: 'greeting' | 'offline' | 'error';
    onSend?: (message: string) => void;
}) {
    const [open, setOpen] = useState(true);
    const [message, setMessage] = useState('');
    const widget = settings.widget;
    const displayName = settings.identity.displayName.trim() || name.trim() || 'Your assistant';
    return (
        <div
            className="chat-widget-shell"
            data-position={widget.position}
            style={
                {
                    '--widget-accent': settings.appearance.accent,
                    '--widget-on-accent': readableColor(settings.appearance.accent),
                    '--widget-radius': widget.radius === 'square' ? '4px' : widget.radius === 'soft' ? '12px' : '22px',
                } as CSSProperties
            }
        >
            {open && (
                <section className="chat-widget" data-theme={settings.appearance.theme} data-size={widget.size} dir={widget.locale === 'ur' ? 'rtl' : 'ltr'} aria-label={displayName}>
                    <header className="chat-widget-header">
                        <span className="chat-widget-avatar">{avatarUrl ? <Image src={avatarUrl} width={38} height={38} unoptimized alt="" /> : <Icon name="roles" className="size-5" />}</span>
                        <div>
                            <strong>{displayName}</strong>
                            <small>{widget.subtitle}</small>
                        </div>
                        <button type="button" aria-label={widget.locale === 'ur' ? 'چیٹ بند کریں' : 'Close chat'} onClick={() => setOpen(false)}>
                            ×
                        </button>
                    </header>
                    <div className="chat-widget-body">
                        <span className="chat-widget-day">{widget.locale === 'ur' ? 'آج' : 'Today'}</span>
                        <div className="chat-widget-bubble" dir="auto">
                            {state === 'offline' ? widget.offlineMessage : state === 'error' ? widget.errorMessage : settings.greeting}
                        </div>
                        <small className="chat-widget-sender">{displayName}</small>
                        {state === 'greeting' && !!widget.suggestedQuestions.length && (
                            <div className="chat-widget-suggestions">
                                {widget.suggestedQuestions.map((question, index) => (
                                    <button type="button" dir="auto" key={index} onClick={() => setMessage(question.message)}>
                                        {question.label.trim() || question.message}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <form
                        className="chat-widget-composer"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (onSend && message.trim() && state === 'greeting') {
                                onSend(message.trim());
                                setMessage('');
                            }
                        }}
                    >
                        <input
                            dir="auto"
                            aria-label={widget.inputPlaceholder}
                            placeholder={widget.inputPlaceholder}
                            value={message}
                            onChange={(event) => setMessage(event.target.value)}
                            maxLength={500}
                            disabled={state !== 'greeting'}
                        />
                        <button type="submit" disabled={!onSend || !message.trim() || state !== 'greeting'} aria-label={widget.locale === 'ur' ? 'پیغام بھیجیں' : 'Send message'}>
                            ↑
                        </button>
                    </form>
                    <footer className="chat-widget-disclosure">{widget.disclosure}</footer>
                </section>
            )}
            <button
                className="chat-widget-launcher"
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                aria-label={widget.launcherLabel || (widget.locale === 'ur' ? 'چیٹ کھولیں' : 'Open chat')}
            >
                <Icon name="roles" className="size-5" />
                {widget.launcherLabel && <span>{widget.launcherLabel}</span>}
            </button>
        </div>
    );
}
