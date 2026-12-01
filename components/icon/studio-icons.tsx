import type { ReactNode } from 'react';

function Glyph({ children, className }: { children: ReactNode; className?: string }) {
    return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
}
export function IconBot({ className }: { className?: string }) {
    return <Glyph className={className}><rect x="4" y="6" width="16" height="14" rx="5" /><path d="M12 3v3M2 11v4m20-4v4M9 16h6" /><circle cx="9" cy="11" r=".8" /><circle cx="15" cy="11" r=".8" /></Glyph>;
}
export function IconBook({ className }: { className?: string }) {
    return <Glyph className={className}><path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14" /></Glyph>;
}
export function IconChat({ className }: { className?: string }) {
    return <Glyph className={className}><path d="M20 11.5a8 8 0 0 1-8 8H5l-3 2V11.5a9 9 0 0 1 18 0Z" /><path d="M7 10h8m-8 4h5" /></Glyph>;
}
export function IconGlobe({ className }: { className?: string }) {
    return <Glyph className={className}><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></Glyph>;
}
export function IconSparkles({ className }: { className?: string }) {
    return <Glyph className={className}><path d="m12 3 2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3L12 3ZM20 2v4m-2-2h4" /></Glyph>;
}
