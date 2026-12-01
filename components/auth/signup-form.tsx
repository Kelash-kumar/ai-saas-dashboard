'use client';
import { useState } from 'react';
import Link from 'next/link';
import { http } from '@/lib/api/client';

export function SignupForm() {
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState('');
    const [email, setEmail] = useState('');
    return (
        <main className="signup-page">
            <section className="panel signup-card">
                <Link href="/login?as=user" className="workspace-back">
                    ← Back to sign in
                </Link>
                <span className="eyebrow">AI SAAS</span>
                <h1>{done ? 'Check your inbox.' : 'Your workspace starts here.'}</h1>
                <p>
                    {done
                        ? 'If this address can be registered, verification instructions have been queued. Confirm your email, then sign in to create your workspace.'
                        : 'Create your account, verify your email and bring your team together.'}
                </p>
                {done ? (
                    <>
                        <p className="signup-email">{email}</p>
                        <Link href="/login?as=user" className="btn btn-primary">
                            Continue to sign in
                        </Link>
                        <button
                            className="btn btn-secondary"
                            disabled={busy}
                            onClick={async () => {
                                setBusy(true);
                                setError('');
                                try {
                                    await http.post('/api/session/resend', { email }, { renew: false });
                                } catch (reason) {
                                    setError(reason instanceof Error ? reason.message : 'Please try again.');
                                } finally {
                                    setBusy(false);
                                }
                            }}
                        >
                            Resend verification
                        </button>
                    </>
                ) : (
                    <form
                        className="signup-form"
                        onSubmit={async (event) => {
                            event.preventDefault();
                            if (busy) return;
                            const data = new FormData(event.currentTarget);
                            const password = String(data.get('password') ?? '');
                            setError('');
                            if (password !== data.get('confirmPassword')) {
                                setError('Passwords do not match.');
                                return;
                            }
                            setBusy(true);
                            try {
                                await http.post('/api/session/register', { email, password }, { renew: false });
                                setDone(true);
                            } catch (reason) {
                                setError(reason instanceof Error ? reason.message : 'Could not create account.');
                            } finally {
                                setBusy(false);
                            }
                        }}
                    >
                        <label className="form-label" htmlFor="signup-email">
                            Email address
                        </label>
                        <input
                            className="form-input"
                            id="signup-email"
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            maxLength={320}
                            required
                            disabled={busy}
                        />
                        <label className="form-label" htmlFor="signup-password">
                            Password
                        </label>
                        <input className="form-input" id="signup-password" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={busy} />
                        <small className="muted">Use at least 12 characters.</small>
                        <label className="form-label" htmlFor="signup-confirm">
                            Confirm password
                        </label>
                        <input className="form-input" id="signup-confirm" name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required disabled={busy} />
                        <button className="btn btn-primary" disabled={busy}>
                            {busy ? 'Creating account…' : 'Create account'}
                        </button>
                    </form>
                )}
                {error && (
                    <p className="login-error" role="alert">
                        {error}
                    </p>
                )}
            </section>
        </main>
    );
}
