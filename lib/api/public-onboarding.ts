import 'server-only';
import { apiRequest, backendFailure, checkOrigin } from './server';
import { authFailure, AuthError, json } from '@/lib/auth/server';
import { readJsonBody } from './request-body';

export async function publicOnboarding(request: Request, kind: 'register' | 'verification/request') {
    try {
        checkOrigin(request);
        const input = await readJsonBody(request, 2048, { tooLarge: 'Form data is too large.', invalid: 'Invalid form data.' });
        if (!input || typeof input !== 'object' || !('email' in input) || typeof input.email !== 'string') throw new AuthError(400, 'Enter a valid email.');
        const body: { email: string; password?: string } = { email: input.email };
        if (kind === 'register') {
            if (!('password' in input) || typeof input.password !== 'string') throw new AuthError(400, 'Enter a password.');
            body.password = input.password;
        }
        const response = await apiRequest('auth/' + kind, { body });
        if (!response.ok) await backendFailure(response);
        return json({ message: 'If this email can be used, verification instructions have been queued.' }, 202);
    } catch (error) {
        return authFailure(error);
    }
}
