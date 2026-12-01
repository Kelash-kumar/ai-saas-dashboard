'use client';
import { useEffect, useRef } from 'react';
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
                <h2 id="knowledge-dialog-title">{title}</h2>
                <button className="btn btn-secondary" aria-label="Close source panel" onClick={onClose}>
                    ×
                </button>
            </header>
            {children}
        </dialog>
    );
}
