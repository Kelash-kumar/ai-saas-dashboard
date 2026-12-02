'use client';
import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/icon';
export function KnowledgeDialog({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
    const ref = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const dialog = ref.current;
        dialog?.showModal();
        return () => dialog?.close();
    }, []);
    return (
        <dialog
            ref={ref}
            className="knowledge-dialog"
            aria-labelledby="knowledge-dialog-title"
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
        >
            <header>
                <div className="knowledge-dialog-heading">
                    <span className="knowledge-dialog-mark">
                        <Icon name="book" className="size-5" />
                    </span>
                    <div>
                        <span className="assistant-kicker">YOUR KNOWLEDGE</span>
                        <h2 id="knowledge-dialog-title">{title}</h2>
                    </div>
                </div>
                <button type="button" className="icon-button" aria-label="Close source panel" onClick={onClose}>
                    <Icon name="close" className="size-5" />
                </button>
            </header>
            {children}
        </dialog>
    );
}
