
export type CustomerPage =
    | 'dashboard'
    | 'requests'
    | 'create'
    | 'tasks'
    | 'profile';

export type CustomerNavigationItem = {
    id: CustomerPage;
    label: string;
    icon: string;
    description: string;
    primary?: boolean;
};

export const CUSTOMER_NAVIGATION: CustomerNavigationItem[] = [
    {
        id: 'dashboard',
        label: 'Utama',
        icon: 'home',
        description: 'Halaman utama pelanggan',
    },
    {
        id: 'requests',
        label: 'Pesanan Saya',
        icon: 'clipboard-list',
        description: 'Senarai Custom Delivery anda',
    },
    {
        id: 'create',
        label: 'Custom Delivery',
        icon: 'plus-circle',
        description: 'Cipta Custom Delivery baharu',
        primary: true,
    },
    {
        id: 'tasks',
        label: 'Tugasan Saya',
        icon: 'package',
        description: 'Butiran tugasan penghantaran anda',
    },
    {
        id: 'profile',
        label: 'Akaun Saya',
        icon: 'user-round',
        description: 'Profil dan tetapan akaun',
    },
];

export const CUSTOMER_PAGE_LABELS: Record<CustomerPage, string> = {
    dashboard: 'Utama',
    requests: 'Pesanan Saya',
    create: 'Custom Delivery',
    tasks: 'Tugasan Saya',
    profile: 'Akaun Saya',
};

export function isCustomerPage(
    value: string,
): value is CustomerPage {
    return CUSTOMER_NAVIGATION.some(
        (item) => item.id === value,
    );
}
