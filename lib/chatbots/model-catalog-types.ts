import type { AiProviderId } from '@/lib/contracts/ai-providers.generated';
export interface CatalogModel {
    creditRates: { input: number; output: number };
    key: string;
    provider: AiProviderId;
    providerModel: string;
    label: string;
    contextTokens: number;
    maximumOutputTokens: number;
    supportsTemperature: boolean;
    costTier: 'economy' | 'standard' | 'premium';
    enabled: boolean;
    isDefault: boolean;
    verifiedAt: string | null;
    createdAt: string;
    updatedAt: string;
}
