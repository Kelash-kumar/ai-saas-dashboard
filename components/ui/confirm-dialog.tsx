'use client';
import { Modal } from './modal';

export function ConfirmDialog({
    title,
    description,
    children,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    destructive = false,
    busy = false,
    onConfirm,
    onCancel,
}: {
    title: string;
    description?: string;
    children?: React.ReactNode;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
    busy?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    return (
        <Modal title={title} description={description} onClose={onCancel} busy={busy} compact>
            {children && <div className="confirm-copy">{children}</div>}
            <div className="confirm-actions">
                <button type="button" className="btn btn-secondary" data-modal-autofocus disabled={busy} onClick={onCancel}>
                    {cancelLabel}
                </button>
                <button type="button" className={'btn ' + (destructive ? 'btn-danger' : 'btn-primary')} disabled={busy} onClick={onConfirm}>
                    {busy ? 'Processing…' : confirmLabel}
                </button>
            </div>
        </Modal>
    );
}
