
import {
    useEffect,
    useRef,
    useState,
} from 'react';

import type {
    RunnerAccount,
    RunnerNotification,
} from '../api';

import AppShell, {
    type RunnerDashboardTab,
} from './AppShell';

import RunnerProfileSettings from './RunnerProfileSettings';

import TasksPage from '../pages/TasksPage';
import HistoryPage from '../pages/HistoryPage';
import RequestsPage from '../pages/RequestsPage';
import NotificationsPage from '../pages/NotificationsPage';

import { useRunnerTasks } from '../features/tasks/useRunnerTasks';
import { useRunnerNotifications } from '../features/notifications/useRunnerNotifications';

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

    const tasksModule = useRunnerTasks();
    const notificationsModule = useRunnerNotifications();

    const loadHistoryRef = useRef(tasksModule.loadHistory);
    const loadNotificationsRef = useRef(
        notificationsModule.loadNotifications,
    );

    useEffect(() => {
        loadHistoryRef.current = tasksModule.loadHistory;
    }, [tasksModule.loadHistory]);

    useEffect(() => {
        loadNotificationsRef.current =
            notificationsModule.loadNotifications;
    }, [notificationsModule.loadNotifications]);

    useEffect(() => {
        if (activeTab === 'HISTORY') {
            void loadHistoryRef.current();
        }

        if (activeTab === 'NOTIFICATIONS') {
            void loadNotificationsRef.current();
        }
    }, [activeTab]);

    function handleOpenCustomDelivery(
        notification: RunnerNotification,
    ) {
        if (!notification.read_at) {
            void notificationsModule.markNotificationRead(
                notification,
            );
        }

        setActiveTab('REQUESTS');
    }

    const activeTaskCount = tasksModule.tasksLoading
        ? null
        : tasksModule.activeTasks.length;

    const completedTaskCount = tasksModule.historyLoading
        ? null
        : tasksModule.completedTaskCount;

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

            {tasksModule.actionError && (
                <p className="runner-dashboard__alert" role="alert">
                    {tasksModule.actionError}
                </p>
            )}

            {tasksModule.actionSuccess && (
                <p className="runner-dashboard__success" role="status">
                    {tasksModule.actionSuccess}
                </p>
            )}

            {activeTab === 'TASKS' && (
                <TasksPage
                    tasks={tasksModule.tasks}
                    pagination={tasksModule.tasksPagination}
                    loading={tasksModule.tasksLoading}
                    error={tasksModule.tasksError}
                    actionLoading={tasksModule.actionLoading}
                    onRefresh={() => tasksModule.loadTasks()}
                    onPageChange={tasksModule.loadTasks}
                    onStart={tasksModule.startTask}
                    onArrive={tasksModule.arriveTask}
                    onComplete={tasksModule.completeTask}
                />
            )}

            {activeTab === 'HISTORY' && (
                <HistoryPage
                    history={tasksModule.history}
                    pagination={tasksModule.historyPagination}
                    loading={tasksModule.historyLoading}
                    error={tasksModule.historyError}
                    actionLoading={tasksModule.actionLoading}
                    onRefresh={() => tasksModule.loadHistory()}
                    onPageChange={tasksModule.loadHistory}
                />
            )}

            {activeTab === 'REQUESTS' && (
                <RequestsPage />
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
                    onOpenRequest={handleOpenCustomDelivery}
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
