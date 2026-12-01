import { PublicChat } from '@/components/chat/public-chat';
export const metadata = { title: 'Chat widget', robots: { index: false, follow: false } };
export default async function EmbedPage({ params, searchParams }: { params: Promise<{ botId: string }>; searchParams: Promise<{ parent?: string; nonce?: string }> }) {
    const { botId } = await params;
    const { parent, nonce } = await searchParams;
    return <PublicChat botId={botId} parentOrigin={parent ?? ''} nonce={nonce} />;
}
