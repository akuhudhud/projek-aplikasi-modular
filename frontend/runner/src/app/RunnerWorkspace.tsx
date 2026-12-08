
import {
    useEffect,
    useRef,
    useState,
} from 'react';

import type {
    RunnerAccount,
} from '../api';

import AppShell, {
    type RunnerDashboardTab,
} from './AppShell';

import RunnerProfileSettings from './RunnerProfileSettings';

import HistoryPage from '../pages/HistoryPage';
import RequestsPage from '../pages/RequestsPage';
import NotificationsPage from '../pages/NotificationsPage';
import CreditPage from '../pages/CreditPage';

import {
    useRunnerCustomDeliveries,
} from '../features/custom-delivery/useRunnerCustomDeliveries';

import {
    useRunnerNotifications,
} from '../features/notifications/useRunnerNotifications';

interface RunnerWorkspaceProps {
    account: RunnerAccount;
    onLogout: () => void;
    logoutLoading: boolean;
    logoutError: string;
}

export default function RunnerWorkspace({
    account,
    onLogout,
    logoutLoading,
    logoutError,
}: RunnerWorkspaceProps) {
    const [activeTab, setActiveTab] =
        useState<RunnerDashboardTab>('TASKS');

    const customDeliveriesModule = useRunnerCustomDeliveries();
    const notificationsModule = useRunnerNotifications();

    const loadAssignedRef = useRef(
        customDeliveriesModule.loadAssigned,
    );

    const loadHistoryRef = useRef(
        customDeliveriesModule.loadHistory,
    );

    const loadNotificationsRef = useRef(
        notificationsModule.loadNotifications,
    );

    useEffect(() => {
        loadAssignedRef.current =
            customDeliveriesModule.loadAssigned;
    }, [customDeliveriesModule.loadAssigned]);

    useEffect(() => {
        loadHistoryRef.current =
            customDeliveriesModule.loadHistory;
    }, [customDeliveriesModule.loadHistory]);

    useEffect(() => {
        loadNotificationsRef.current =
            notificationsModule.loadNotifications;
    }, [notificationsModule.loadNotifications]);

    useEffect(() => {
        void loadAssignedRef.current(1);
        void loadHistoryRef.current(1);
    }, []);

    useEffect(() => {
        if (activeTab === 'HISTORY') {
            void loadHistoryRef.current();
        }

        if (activeTab === 'NOTIFICATIONS') {
            void loadNotificationsRef.current();
        }
    }, [activeTab]);

    const activeTaskCount = customDeliveriesModule.assignedLoading
        ? null
        : customDeliveriesModule.assignedDeliveries.length;

    const completedTaskCount = customDeliveriesModule.historyLoading
        ? null
        : customDeliveriesModule.historyDeliveries.filter(
            (delivery) => delivery.status === 'COMPLETED',
        ).length;

    return (
        <AppShell
            profileName={account.profile_name}
            activeTab={activeTab}
            unreadTotal={notificationsModule.unreadTotal}
            activeTaskCount={activeTaskCount}
            completedTaskCount={completedTaskCount}
            onTabChange={setActiveTab}
            onLogout={onLogout}
            logoutLoading={logoutLoading}
        >
            {logoutError && (
                <p className="runner-dashboard__alert" role="alert">
                    {logoutError}
                </p>
            )}

            {activeTab === 'TASKS' && (
                <RequestsPage
                    initialView="ASSIGNED"
                    showViewTabs={false}
                />
            )}

            {activeTab === 'HISTORY' && (
                <HistoryPage
                    history={customDeliveriesModule.historyDeliveries}
                    pagination={customDeliveriesModule.historyPagination}
                    loading={customDeliveriesModule.historyLoading}
                    error={customDeliveriesModule.error}
                    onRefresh={() =>
                        customDeliveriesModule.loadHistory()
                    }
                    onPageChange={customDeliveriesModule.loadHistory}
                />
            )}

            {activeTab === 'REQUESTS' && (
                <RequestsPage />
            )}

            {activeTab === 'CREDIT' && (
                <CreditPage />
            )}

            {activeTab === 'NOTIFICATIONS' && (
                <NotificationsPage
                    notifications={notificationsModule.notifications}
                    pagination={notificationsModule.notificationsPagination}
                    loading={notificationsModule.notificationsLoading}
                    error={notificationsModule.notificationsError}
                    onRefresh={() =>
                        notificationsModule.loadNotifications()
                    }
                    onPageChange={notificationsModule.loadNotifications}
                    onMarkRead={notificationsModule.markNotificationRead}
                />
            )}

            {activeTab === 'PROFILE' && (
                <RunnerProfileSettings
                    account={account}
                    onLogout={onLogout}
                    logoutLoading={logoutLoading}
                />
            )}
        </AppShell>
    );
}
