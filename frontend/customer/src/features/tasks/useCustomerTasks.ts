
import {
    useCallback,
    useEffect,
    useState,
} from 'react';

import {
    customerCustomDeliveryApi,
    type CustomerCustomDelivery,
    type CustomerCustomDeliveryRating,
} from '../custom-delivery/customerCustomDeliveryApi';

export type CustomerTaskItem = CustomerCustomDelivery;

export type CustomerTaskDetailItem = CustomerCustomDelivery & {
    rating: CustomerCustomDeliveryRating | null;
};

type CustomerTasksState = {
    tasks: CustomerTaskItem[];
    total: number;
    activeTotal: number;
    currentPage: number;
    lastPage: number;
    loading: boolean;
    error: string;
    selectedTask: CustomerTaskDetailItem | null;
    selectedTaskId: string | null;
    detailLoading: boolean;
    detailError: string;
};

type CustomerTasksActions = {
    setCurrentPage: (page: number) => void;
    refresh: () => void;
    refreshSelectedTask: () => void;
    openTask: (item: CustomerTaskItem) => void;
    openTaskById: (customDeliveryId: string) => void;
    closeTask: () => void;
};

export type CustomerTasks = CustomerTasksState & CustomerTasksActions;

type UseCustomerTasksOptions = {
    enabled: boolean;
};

const ACTIVE_STATUSES = [
    'OPEN',
    'AWARDED',
    'ASSIGNED',
    'TO_PICKUP',
    'ARRIVED_PICKUP',
    'TO_DROP',
    'ARRIVED_DROP',
];

export function useCustomerTasks({
    enabled,
}: UseCustomerTasksOptions): CustomerTasks {
    const [tasks, setTasks] = useState<CustomerTaskItem[]>([]);
    const [total, setTotal] = useState(0);
    const [activeTotal, setActiveTotal] = useState(0);
    const [currentPage, setCurrentPageState] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    const [detailRefreshKey, setDetailRefreshKey] = useState(0);

    const [selectedTask, setSelectedTask] =
        useState<CustomerTaskDetailItem | null>(null);

    const [selectedTaskId, setSelectedTaskId] =
        useState<string | null>(null);

    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');

    useEffect(() => {
        if (!enabled) return;

        let mounted = true;

        setLoading(true);
        setError('');

        customerCustomDeliveryApi.list(currentPage)
            .then((result) => {
                if (!mounted) return;

                setTasks(result.custom_deliveries);
                setTotal(result.pagination.total);
                setActiveTotal(
                    result.custom_deliveries.filter((item) =>
                        ACTIVE_STATUSES.includes(item.status),
                    ).length,
                );
                setLastPage(result.pagination.last_page);
            })
            .catch(() => {
                if (!mounted) return;

                setTasks([]);
                setTotal(0);
                setActiveTotal(0);
                setError('Tidak berjaya memuatkan senarai Custom Delivery.');
            })
            .finally(() => {
                if (mounted) setLoading(false);
            });

        return () => {
            mounted = false;
        };
    }, [enabled, currentPage, refreshKey]);

    useEffect(() => {
        if (!selectedTaskId) return;

        let mounted = true;

        setSelectedTask(null);
        setDetailError('');
        setDetailLoading(true);

        customerCustomDeliveryApi.get(selectedTaskId)
            .then((result) => {
                if (!mounted) return;

                setSelectedTask({
                    ...result.custom_delivery,
                    rating: result.custom_delivery.rating ?? null,
                });
            })
            .catch(() => {
                if (!mounted) return;

                setDetailError(
                    'Tidak berjaya memuatkan butiran Custom Delivery. Sila cuba semula.',
                );
            })
            .finally(() => {
                if (mounted) setDetailLoading(false);
            });

        return () => {
            mounted = false;
        };
    }, [selectedTaskId, detailRefreshKey]);

    const setCurrentPage = useCallback((page: number) => {
        setCurrentPageState(Math.max(1, page));
    }, []);

    const refresh = useCallback(() => {
        setRefreshKey((current) => current + 1);
    }, []);

    const refreshSelectedTask = useCallback(() => {
        if (selectedTaskId) {
            setDetailRefreshKey((current) => current + 1);
        }
    }, [selectedTaskId]);

    const openTaskById = useCallback((customDeliveryId: string) => {
        const normalizedId = customDeliveryId.trim();

        if (!normalizedId) return;

        setSelectedTask(null);
        setDetailError('');
        setSelectedTaskId(normalizedId);
    }, []);

    const openTask = useCallback((item: CustomerTaskItem) => {
        openTaskById(item.custom_delivery_id);
    }, [openTaskById]);

    const closeTask = useCallback(() => {
        setSelectedTaskId(null);
        setSelectedTask(null);
        setDetailError('');
        setDetailLoading(false);
    }, []);

    return {
        tasks,
        total,
        activeTotal,
        currentPage,
        lastPage,
        loading,
        error,
        selectedTask,
        selectedTaskId,
        detailLoading,
        detailError,
        setCurrentPage,
        refresh,
        refreshSelectedTask,
        openTask,
        openTaskById,
        closeTask,
    };
}
