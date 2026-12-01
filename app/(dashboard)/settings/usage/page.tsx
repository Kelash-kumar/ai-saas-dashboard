import { usageAdminRequest } from '@/lib/api/usage-server';
import { UsageAdmin } from '@/components/usage/usage-admin';
export default async function UsageAdminPage() {
    const { data } = (await (await usageAdminRequest()).json()) as { data: Array<{ id: string; name: string }> };
    return <UsageAdmin workspaces={data} />;
}
