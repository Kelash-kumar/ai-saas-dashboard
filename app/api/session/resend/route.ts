import { publicOnboarding } from '@/lib/api/public-onboarding';
export const POST = (request: Request) => publicOnboarding(request, 'verification/request');
