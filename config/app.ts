import type { IconName } from '@/components/ui/icon';
import { hasPermissions } from '@/lib/auth/permissions';
import { modules } from './modules';
export const appConfig = { brand: 'AI SaaS', title: 'AI SaaS Dashboard', description: 'Manage your AI SaaS workspace, users, companies, and access.' } as const;
interface NavigationItem {
    label: string;
    key: string;
    href: string;
    icon: IconName;
    required?: readonly string[];
}
const navigation: { key: string; items: NavigationItem[] }[] = [
    {
        key: 'nav.workspace',
        items: [
            { label: 'Overview', key: 'nav.overview', href: '/', icon: 'dashboard' },
            { label: 'Workspaces', key: 'nav.workspaces', href: '/workspaces', icon: 'company' },
        ],
    },
    {
        key: 'nav.management',
        items: [
            { label: 'Admins', key: 'nav.admins', href: '/admins', icon: 'admin', required: modules.admins.read },
            { label: 'Roles', key: 'nav.roles', href: '/roles', icon: 'roles', required: modules.roles.read },
            { label: 'Users', key: 'nav.users', href: '/users', icon: 'users', required: modules.users.read },
            { label: 'Companies', key: 'nav.companies', href: '/companies', icon: 'company', required: modules.companies.read },
        ],
    },
    {
        key: 'nav.configuration',
        items: [
            { label: 'Appearance', key: 'nav.appearance', href: '/settings/appearance', icon: 'palette' },
            { label: 'AI models', key: 'nav.models', href: '/settings/models', icon: 'roles', required: ['ai_models.read'] },
            { label: 'Usage controls', key: 'nav.usage', href: '/settings/usage', icon: 'dashboard', required: ['usage.manage'] },
            { label: 'UI foundations', key: 'nav.ui', href: '/ui-kit', icon: 'grid' },
        ],
    },
];
export function visibleNavigation(permissions: readonly string[]) {
    return navigation.map((group) => ({ ...group, items: group.items.filter((item) => hasPermissions(permissions, item.required)) })).filter((group) => group.items.length);
}
