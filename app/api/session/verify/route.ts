import { apiRequest, checkOrigin } from '@/lib/api/server';
import { authFailure, json, AuthError } from '@/lib/auth/server';
import { readJsonBody } from '@/lib/api/request-body';
export async function POST(request: Request) {
    try {
        checkOrigin(request);
        const value = await readJsonBody(request, 512, { tooLarge: 'Invalid verification token.', invalid: 'Invalid verification token.' });
        if (!value || typeof value !== 'object' || !('token' in value) || typeof value.token !== 'string' || !/^[-_a-zA-Z0-9]{43}$/.test(value.token))
            throw new AuthError(400, 'Invalid verification token.');
        const response = await apiRequest('auth/verify-email', { body: { token: value.token } });
        if (!response.ok) throw new AuthError(response.status >= 500 ? 503 : 400, 'Verification failed. The token may be expired or already used.');
        return json({ message: 'Email verified. You can now sign in.' });
    } catch (error) {
        return authFailure(error);
    }
}
