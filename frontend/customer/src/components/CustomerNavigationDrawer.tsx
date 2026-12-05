
import { useEffect } from 'react';

import type { CustomerPage } from '../app/navigation';

type CustomerNavigationDrawerProps = {
    activePage: CustomerPage;
    onNavigate: (page: CustomerPage) => void;
    onClose: () => void;
};

const MENU_ITEMS: Array<{
    id: CustomerPage;
    label: string;
    description: string;
    icon: string;
}> = [
    {
        id: 'dashboard',
        label: 'Utama',
        description: 'Halaman utama pelanggan',
        icon: '⌂',
    },
    {
        id: 'requests',
        label: 'Pesanan Saya',
        description: 'Senarai Custom Delivery anda',
        icon: '▤',
    },
    {
        id: 'profile',
        label: 'Akaun Saya',
        description: 'Profil dan tetapan akaun',
        icon: '○',
    },
];

export default function CustomerNavigationDrawer({
    activePage,
    onNavigate,
    onClose,
}: CustomerNavigationDrawerProps) {
    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape') {
                onClose();
            }
        }

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [onClose]);

    return (
        <div className="sr-customer-drawer-layer">
            <button
                type="button"
                className="sr-customer-drawer-backdrop"
                aria-label="Tutup menu melalui latar"
                onClick={onClose}
            />

            <aside
                id="customer-navigation-drawer"
                className="sr-customer-drawer"
                role="dialog"
                aria-modal="true"
                aria-label="Menu pelanggan"
            >
                <div className="sr-customer-drawer__header">
                    <div className="sr-customer-drawer__brand">
                        <div className="sr-customer-drawer__logo">
                            SR
                        </div>

                        <div>
                            <strong>Super Runner</strong>
                            <span>Menu Pelanggan</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="sr-customer-drawer__close"
                        aria-label="Tutup menu"
                        onClick={onClose}
                    >
                        ×
                    </button>
                </div>

                <nav
                    className="sr-customer-drawer__navigation"
                    aria-label="Menu pelanggan"
                >
                    {MENU_ITEMS.map((item) => {
                        const active = activePage === item.id;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                className={[
                                    'sr-customer-drawer__item',
                                    active ? 'is-active' : '',
                                ]
                                    .filter(Boolean)
                                    .join(' ')}
                                aria-current={
                                    active ? 'page' : undefined
                                }
                                onClick={() => onNavigate(item.id)}
                            >
                                <span
                                    className="sr-customer-drawer__icon"
                                    aria-hidden="true"
                                >
                                    {item.icon}
                                </span>

                                <span className="sr-customer-drawer__item-text">
                                    <strong>{item.label}</strong>
                                    <small>{item.description}</small>
                                </span>
                            </button>
                        );
                    })}
                </nav>
            </aside>
        </div>
    );
}
