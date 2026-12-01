import { PublicChat } from '@/components/chat/public-chat';
export const metadata = { title: 'Chat', robots: { index: false, follow: false } };
export default async function ChatPage({ params }: { params: Promise<{ botId: string }> }) {
    const { botId } = await params;
    return <PublicChat botId={botId} />;
}
