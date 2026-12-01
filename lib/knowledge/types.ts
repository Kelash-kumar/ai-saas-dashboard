export interface KnowledgeSource {
    id: string;
    name: string;
    kind: 'pdf' | 'text' | 'website';
    state: 'active' | 'deleting';
    createdAt: string;
    activeRevision: number | null;
    revision: number;
    job: { status: 'awaiting_upload' | 'uploading' | 'queued' | 'running' | 'retry' | 'completed' | 'failed' | 'cancelled'; attempts: number; error: string | null; canRetry: boolean } | null;
}
export interface KnowledgeDetail {
    id: string;
    name: string;
    kind: 'pdf' | 'text';
    revision: number;
    activeRevision: number | null;
    content: string | null;
    textTooLarge: boolean;
    chunkCount: number;
    chunks: { ordinal: number; page: number; content: string }[];
    job: { status: string; error: string | null } | null;
}
