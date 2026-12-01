export interface SearchPassage {
    reference: string;
    citationId: string;
    sourceId: string;
    revision: number;
    ordinal: number;
    page: number;
    label: string;
    kind: 'pdf' | 'text' | 'website';
    url?: string | null;
    content: string;
    match: 'keyword' | 'semantic' | 'both';
}
export interface KnowledgeSearchResult {
    version: string;
    query: string;
    requestedMode: 'keyword' | 'hybrid';
    mode: 'keyword' | 'hybrid';
    warning: string | null;
    indexedSources: number;
    contextBytes: number;
    emptyReason: 'no_indexed_sources' | 'no_matches' | null;
    passages: SearchPassage[];
}
