import type { BotSettings } from './types';
export interface PublicChatConfig {
    id: string;
    version: number;
    available: boolean;
    name: string;
    greeting: string;
    hasAvatar: boolean;
    widget: BotSettings['widget'];
    appearance: BotSettings['appearance'];
}
export interface Publication {
    enabled: boolean;
    version: number;
    origins: string[];
    publishedAt: string | null;
    sources: { id: string; name: string; revision: number; approved: boolean }[];
}
