
import {
    useCallback,
    useState,
} from 'react';

import type { ReactNode } from 'react';

import type {
    CustomerNotification,
} from '../api';

import type { CustomerPage } from './navigation';

import TopAppBar from '../components/TopAppBar';
import CustomerNavigationDrawer from '../components/CustomerNavigationDrawer';
import CustomerNotifications from '../features/notifications/CustomerNotifications';
import ConnectionStatus from '../features/connectivity/ConnectionStatus';

import type {
    CustomerNotifications as CustomerNotificationsState,
} from '../features/notifications/useCustomerNotifications';

type AppShellProps = {
    activePage: CustomerPage;
    accountName: string;
    onNavigate: (page: CustomerPage) => void;
    onLogout: () => void;
    onOpenNotification: (notification: CustomerNotification) => void;
    loading?: boolean;
    notifications: CustomerNotificationsState;
    children: ReactNode;
};

export default function AppShell({
    activePage,
    accountName,
    onNavigate,
    onLogout,
    onOpenNotification,
    loading = false,
    notifications,
    children,
}: AppShellProps) {
    const [showNotifications, setShowNotifications] = useState(false);
    const [showDrawer, setShowDrawer] = useState(false);

    const closeDrawer = useCallback(() => {
        setShowDrawer(false);
    }, []);

    const handleOpenMenu = useCallback(() => {
        setShowNotifications(false);
        setShowDrawer((current) => !current);
    }, []);

    const handleOpenNotifications = useCallback(() => {
        setShowDrawer(false);
        setShowNotifications((current) => !current);
        notifications.refresh();
    }, [notifications]);

    const handleNavigate = useCallback(
        (page: CustomerPage) => {
            setShowDrawer(false);
            setShowNotifications(false);
            onNavigate(page);
        },
        [onNavigate],
    );

    return (
        <div className="sr-app-shell">
            <ConnectionStatus />

            <TopAppBar
                activePage={activePage}
                accountName={accountName}
                onLogout={onLogout}
                onOpenMenu={handleOpenMenu}
                drawerOpen={showDrawer}
                loading={loading}
                unreadNotificationTotal={notifications.unreadTotal}
                onOpenNotifications={handleOpenNotifications}
            />

            {showDrawer && (
                <CustomerNavigationDrawer
                    activePage={activePage}
                    onNavigate={handleNavigate}
                    onClose={closeDrawer}
                />
            )}

            <main className="sr-app-shell__content">
                {showNotifications ? (
                    <CustomerNotifications
                        state={notifications}
                        onOpenNotification={(notification) => {
                            setShowNotifications(false);
                            onOpenNotification(notification);
                        }}
                    />
                ) : (
                    children
                )}
            </main>
        </div>
    );
}
