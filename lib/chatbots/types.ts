export type { ChatbotSettings as BotSettings } from '@/lib/contracts/chatbot-settings.generated';
import type { ChatbotSettings as BotSettings } from '@/lib/contracts/chatbot-settings.generated';
import type { AiProviderId } from '@/lib/contracts/ai-providers.generated';
export interface Chatbot {
    id: string;
    workspaceId: string;
    name: string;
    modelKey: string;
    settings: BotSettings;
    status: 'draft' | 'live' | 'paused' | 'deleting';
    createdAt: string;
    updatedAt: string;
}
export interface BotPage {
    data: Chatbot[];
    meta: { total: number; page: number; limit: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean };
}
export interface ChatModel {
    key: string;
    label: string;
    provider: AiProviderId;
    maximumOutputTokens: number;
    supportsTemperature: boolean;
    maximumTemperature: number;
    default: boolean;
    configured: boolean;
    costTier: 'economy' | 'standard' | 'premium';
}
