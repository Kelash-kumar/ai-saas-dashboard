import { NextResponse, type NextRequest } from 'next/server';
import { serverConfig } from '@/config/server';
export async function proxy(request: NextRequest) {
    const embedded = request.nextUrl.pathname.startsWith('/embed/');
    const bid = request.nextUrl.pathname.split('/')[2];
    let policy = "frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
    if (embedded) {
        try {
            const origin = request.nextUrl.searchParams.get('parent');
            if (!origin || !/^[0-9a-f-]{36}$/i.test(bid ?? '')) throw new Error();
            const url = new URL(`public-chat/${bid}/config`, serverConfig.baseUrl.href.replace(/\/?$/, '/'));
            url.searchParams.set('origin', origin);
            const response = await fetch(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000) });
            if (!response.ok) throw new Error();
            const supplied = response.headers.get('content-security-policy');
            if (!supplied?.startsWith('frame-ancestors ')) throw new Error();
            policy = supplied;
        } catch {
            return new NextResponse('This chatbot cannot be embedded on this website.', { status: 403, headers: { 'Content-Security-Policy': policy, 'Cache-Control': 'no-store' } });
        }
    }
    const response = NextResponse.next();
    response.headers.set('Content-Security-Policy', policy);
    response.headers.set('Cache-Control', 'no-store');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
}
export const config = { matcher: ['/embed/:path*', '/chat/:path*'] };
