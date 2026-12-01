import { expect, test } from '@playwright/test';

const origin = 'http://127.0.0.1:3101';
const id = '11111111-1111-4111-8111-111111111111';
test('serves the login page with browser security headers', async ({ request }) => {
    const response = await request.get('/login');
    expect(response.status()).toBe(200);
    expect(response.headers()['x-content-type-options']).toBe('nosniff');
    expect(response.headers()['referrer-policy']).toBe('no-referrer');
});

for (const [path, limit] of [
    ['/api/session/login', 4096],
    ['/api/session/login/verify', 128],
    ['/api/session/verify', 512],
    ['/api/session/register', 2048],
    ['/api/session/resend', 2048],
    [`/api/access/${id}`, 2048],
    ['/api/modules/users', 16384],
    ['/api/crm/companies', 16384],
    [`/api/public-chat/${id}/sessions`, 4096],
] as const) {
    test(`rejects oversized JSON before forwarding ${path}`, async ({ request }) => {
        const response = await request.post(path, { headers: { Origin: origin }, data: { padding: 'x'.repeat(limit) } });
        expect(response.status()).toBe(413);
        expect(response.headers()['cache-control']).toContain('no-store');
    });
}

test('sign-in rejects malformed JSON with a safe error', async ({ request }) => {
    const response = await request.post('/api/session/login', { headers: { Origin: origin, 'Content-Type': 'application/json' }, data: '{private-input' });
    expect(response.status()).toBe(400);
    expect(await response.text()).not.toContain('private-input');
});

test('sign-in enforces the origin check before accepting form data', async ({ request }) => {
    const response = await request.post('/api/session/login', { headers: { Origin: 'https://untrusted.example' }, data: { email: 'a@example.test', password: 'unused', portal: 'user' } });
    expect(response.status()).toBe(403);
});
