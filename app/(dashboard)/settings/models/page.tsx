import { notFound } from 'next/navigation';
import { requireSession } from '@/lib/auth/server';
import { modelCatalogRequest } from '@/lib/api/model-catalog-server';
import type { CatalogModel } from '@/lib/chatbots/model-catalog-types';
import { ModelCatalog } from '@/components/chatbots/model-catalog';
import type { ProviderStatus } from '@/lib/contracts/ai-providers.generated';
export default async function ModelsPage() {
    const session = await requireSession();
    if (!session.permissions.includes('ai_models.read')) notFound();
    const [modelResponse, providerResponse] = await Promise.all([modelCatalogRequest(), modelCatalogRequest('providers')]);
    const result = (await modelResponse.json()) as { data: CatalogModel[] };
    const providers = (await providerResponse.json()) as { data: ProviderStatus[] };
    return (
        <ModelCatalog
            initialModels={result.data}
            providers={providers.data}
            canManage={session.permissions.includes('ai_models.manage')}
            canManageProviders={session.permissions.includes('ai_providers.manage')}
        />
    );
}
