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
        id: 'tasks',
        label: 'Pesanan Saya',
        icon: 'clipboard-list',
        description: 'Semua Custom Delivery anda',
    },
    {
        id: 'create',
        label: 'Custom Delivery',
        icon: 'plus-circle',
        description: 'Cipta Custom Delivery baharu',
        primary: true,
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
    tasks: 'Pesanan Saya',
    profile: 'Akaun Saya',
};

export function isCustomerPage(
    value: string,
): value is CustomerPage {
    return (
        value === 'requests' ||
        CUSTOMER_NAVIGATION.some((item) => item.id === value)
    );
}
