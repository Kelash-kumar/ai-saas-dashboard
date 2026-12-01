import { redirect } from 'next/navigation';
import { currentSession } from '@/lib/auth/server';
import { SignupForm } from '@/components/auth/signup-form';
export default async function SignupPage() {
    if (await currentSession()) redirect('/workspaces');
    return <SignupForm />;
}
