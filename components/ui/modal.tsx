'use client';
import { useEffect, useId, useRef } from 'react';
import { Icon } from './icon';
export function Modal({
    title,
    description,
    children,
    onClose,
    busy = false,
    compact = false,
}: {
    title: string;
    description?: string;
    children: React.ReactNode;
    onClose: () => void;
    busy?: boolean;
    compact?: boolean;
}) {
    const ref = useRef<HTMLDialogElement>(null),
        id = useId();
    useEffect(() => {
        const dialog = ref.current;
        const overflow = document.body.style.overflow;
        dialog?.showModal();
        dialog?.querySelector<HTMLElement>('[data-modal-autofocus]')?.focus();
        document.body.style.overflow = 'hidden';
        return () => {
            dialog?.close();
            document.body.style.overflow = overflow;
        };
    }, []);
    return (
        <dialog
            ref={ref}
            className={'app-modal' + (compact ? ' app-modal-compact' : '')}
            aria-labelledby={id}
            aria-describedby={description ? id + '-description' : undefined}
            onCancel={(e) => {
                e.preventDefault();
                if (!busy) onClose();
            }}
        >
            <header className="app-modal-header">
                <div>
                    <h2 id={id}>{title}</h2>
                    {description && <p id={id + '-description'}>{description}</p>}
                </div>
                <button type="button" className="btn btn-secondary" aria-label="Close dialog" disabled={busy} onClick={onClose}>
                    <Icon name="close" className="size-4" />
                </button>
            </header>
            <div className="app-modal-body">{children}</div>
        </dialog>
    );
}
