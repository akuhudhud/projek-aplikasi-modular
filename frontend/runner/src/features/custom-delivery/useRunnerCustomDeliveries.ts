
import {
    useCallback,
    useState,
} from 'react';

import {
    runnerApi,
    type RunnerPagination,
    type RunnerCustomDelivery,
    type RunnerCustomDeliveryDetailResult,
    type RunnerCustomDeliveryCoordinates,
} from '../../api';

const EMPTY_PAGINATION: RunnerPagination = {
    current_page: 1,
    per_page: 25,
    total: 0,
    last_page: 1,
};

const ALLOWED_PROOF_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
];

interface UseRunnerCustomDeliveriesResult {
    availableDeliveries: RunnerCustomDelivery[];
    availablePagination: RunnerPagination;
    availableLoading: boolean;

    assignedDeliveries: RunnerCustomDelivery[];
    assignedPagination: RunnerPagination;
    assignedLoading: boolean;
    activeTaskTotal: number | null;

    historyDeliveries: RunnerCustomDelivery[];
    historyPagination: RunnerPagination;
    historyLoading: boolean;
    completedTaskTotal: number | null;

    selectedDelivery: RunnerCustomDeliveryDetailResult | null;
    detailLoading: boolean;
    actionLoading: boolean;
    error: string;

    loadAvailable: (page?: number) => Promise<void>;
    loadAssigned: (page?: number) => Promise<void>;
    loadHistory: (page?: number) => Promise<void>;

    loadDetail: (deliveryId: string) => Promise<void>;
    clearDetail: () => void;

    submitQuotation: (
        deliveryId: string,
        amount: string,
        message?: string,
    ) => Promise<boolean>;

    withdrawQuotation: (
        deliveryId: string,
        quotationId: string,
    ) => Promise<boolean>;

    startDelivery: (deliveryId: string) => Promise<boolean>;

    arrivePickup: (
        deliveryId: string,
        coordinates: RunnerCustomDeliveryCoordinates,
    ) => Promise<boolean>;

    confirmPickup: (deliveryId: string) => Promise<boolean>;

    arriveDrop: (
        deliveryId: string,
        coordinates: RunnerCustomDeliveryCoordinates,
    ) => Promise<boolean>;

    completeDelivery: (
        deliveryId: string,
        proof: File,
    ) => Promise<boolean>;

    refresh: () => Promise<void>;
}

export function useRunnerCustomDeliveries(): UseRunnerCustomDeliveriesResult {
    const [availableDeliveries, setAvailableDeliveries] =
        useState<RunnerCustomDelivery[]>([]);

    const [availablePagination, setAvailablePagination] =
        useState<RunnerPagination>(EMPTY_PAGINATION);

    const [availableLoading, setAvailableLoading] =
        useState(false);

    const [assignedDeliveries, setAssignedDeliveries] =
        useState<RunnerCustomDelivery[]>([]);

    const [assignedPagination, setAssignedPagination] =
        useState<RunnerPagination>(EMPTY_PAGINATION);

    const [assignedLoading, setAssignedLoading] =
        useState(false);

    const [activeTaskTotal, setActiveTaskTotal] =
        useState<number | null>(null);

    const [historyDeliveries, setHistoryDeliveries] =
        useState<RunnerCustomDelivery[]>([]);

    const [historyPagination, setHistoryPagination] =
        useState<RunnerPagination>(EMPTY_PAGINATION);

    const [historyLoading, setHistoryLoading] =
        useState(false);

    const [completedTaskTotal, setCompletedTaskTotal] =
        useState<number | null>(null);

    const [selectedDelivery, setSelectedDelivery] =
        useState<RunnerCustomDeliveryDetailResult | null>(null);

    const [detailLoading, setDetailLoading] =
        useState(false);

    const [actionLoading, setActionLoading] =
        useState(false);

    const [error, setError] = useState('');

    const loadAvailable = useCallback(async (
        page = availablePagination.current_page,
    ): Promise<void> => {
        setAvailableLoading(true);
        setError('');

        try {
            const result =
                await runnerApi.getAvailableCustomDeliveries(page);

            setAvailableDeliveries(result.custom_deliveries);
            setAvailablePagination(result.pagination);
        } catch {
            setError(
                'Tidak berjaya mendapatkan senarai Custom Delivery.',
            );
        } finally {
            setAvailableLoading(false);
        }
    }, [availablePagination.current_page]);

    const loadAssigned = useCallback(async (
        page = assignedPagination.current_page,
    ): Promise<void> => {
        setAssignedLoading(true);
        setError('');

        try {
            const result =
                await runnerApi.getAssignedCustomDeliveries(page);

            setAssignedDeliveries(result.custom_deliveries);
            setAssignedPagination(result.pagination);
            setActiveTaskTotal(
                result.summary?.active_total ?? result.pagination.total,
            );
        } catch {
            setActiveTaskTotal(null);
            setError(
                'Tidak berjaya mendapatkan tugasan yang diberikan.',
            );
        } finally {
            setAssignedLoading(false);
        }
    }, [assignedPagination.current_page]);

    const loadHistory = useCallback(async (
        page = historyPagination.current_page,
    ): Promise<void> => {
        setHistoryLoading(true);
        setError('');

        try {
            const result =
                await runnerApi.getRunnerCustomDeliveryHistory(page);

            setHistoryDeliveries(result.custom_deliveries);
            setHistoryPagination(result.pagination);
            setCompletedTaskTotal(
                result.summary?.completed_total ?? null,
            );
        } catch {
            setCompletedTaskTotal(null);
            setError(
                'Tidak berjaya mendapatkan sejarah Custom Delivery.',
            );
        } finally {
            setHistoryLoading(false);
        }
    }, [historyPagination.current_page]);

    const loadDetail = useCallback(async (
        deliveryId: string,
    ): Promise<void> => {
        setDetailLoading(true);
        setError('');

        try {
            const result =
                await runnerApi.getCustomDelivery(deliveryId);

            setSelectedDelivery(result);
        } catch {
            setSelectedDelivery(null);
            setError(
                'Butiran Custom Delivery tidak dapat dibuka.',
            );
        } finally {
            setDetailLoading(false);
        }
    }, []);

    const clearDetail = useCallback(() => {
        setSelectedDelivery(null);
        setError('');
    }, []);

    const submitQuotation = useCallback(async (
        deliveryId: string,
        amount: string,
        message = '',
    ): Promise<boolean> => {
        const normalizedAmount = amount.trim();

        if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(normalizedAmount)) {
            setError('Masukkan nilai sebut harga yang sah.');
            return false;
        }

        if (Number(normalizedAmount) <= 0) {
            setError(
                'Nilai sebut harga mesti lebih daripada sifar.',
            );
            return false;
        }

        setActionLoading(true);
        setError('');

        try {
            await runnerApi.submitCustomDeliveryQuotation(
                deliveryId,
                {
                    amount: normalizedAmount,
                    message: message.trim() || null,
                },
            );

            await loadDetail(deliveryId);
            await loadAvailable();

            return true;
        } catch {
            setError(
                'Sebut harga gagal dihantar. Semak baki Credit dan status tugasan.',
            );

            return false;
        } finally {
            setActionLoading(false);
        }
    }, [loadAvailable, loadDetail]);

    const withdrawQuotation = useCallback(async (
        deliveryId: string,
        quotationId: string,
    ): Promise<boolean> => {
        setActionLoading(true);
        setError('');

        try {
            await runnerApi.withdrawCustomDeliveryQuotation(
                deliveryId,
                quotationId,
            );

            await loadDetail(deliveryId);
            await loadAvailable();

            return true;
        } catch {
            setError('Sebut harga gagal ditarik balik.');
            return false;
        } finally {
            setActionLoading(false);
        }
    }, [loadAvailable, loadDetail]);

    const runLifecycleAction = useCallback(async (
        action: () => Promise<unknown>,
        deliveryId: string,
    ): Promise<boolean> => {
        setActionLoading(true);
        setError('');

        try {
            await action();

            await Promise.all([
                loadDetail(deliveryId),
                loadAssigned(),
                loadHistory(),
            ]);

            return true;
        } catch {
            setError(
                'Tindakan tidak berjaya. Sila semak status tugasan dan cuba semula.',
            );

            return false;
        } finally {
            setActionLoading(false);
        }
    }, [loadAssigned, loadDetail, loadHistory]);

    const startDelivery = useCallback((
        deliveryId: string,
    ) => (
        runLifecycleAction(
            () => runnerApi.startCustomDelivery(deliveryId),
            deliveryId,
        )
    ), [runLifecycleAction]);

    const arrivePickup = useCallback((
        deliveryId: string,
        coordinates: RunnerCustomDeliveryCoordinates,
    ) => (
        runLifecycleAction(
            () => runnerApi.arriveCustomDeliveryPickup(
                deliveryId,
                coordinates,
            ),
            deliveryId,
        )
    ), [runLifecycleAction]);

    const confirmPickup = useCallback((
        deliveryId: string,
    ) => (
        runLifecycleAction(
            () => runnerApi.confirmCustomDeliveryPickup(deliveryId),
            deliveryId,
        )
    ), [runLifecycleAction]);

    const arriveDrop = useCallback((
        deliveryId: string,
        coordinates: RunnerCustomDeliveryCoordinates,
    ) => (
        runLifecycleAction(
            () => runnerApi.arriveCustomDeliveryDrop(
                deliveryId,
                coordinates,
            ),
            deliveryId,
        )
    ), [runLifecycleAction]);

    const completeDelivery = useCallback(async (
        deliveryId: string,
        proof: File,
    ): Promise<boolean> => {
        if (!ALLOWED_PROOF_TYPES.includes(proof.type)) {
            setError('Format gambar mesti JPG, PNG atau WebP.');
            return false;
        }

        if (proof.size > 5 * 1024 * 1024) {
            setError(
                'Saiz gambar bukti tidak boleh melebihi 5 MB.',
            );

            return false;
        }

        return runLifecycleAction(
            () => runnerApi.completeCustomDelivery(
                deliveryId,
                proof,
            ),
            deliveryId,
        );
    }, [runLifecycleAction]);

    const refresh = useCallback(async (): Promise<void> => {
        await Promise.all([
            loadAvailable(1),
            loadAssigned(1),
            loadHistory(1),
        ]);
    }, [loadAvailable, loadAssigned, loadHistory]);

    return {
        availableDeliveries,
        availablePagination,
        availableLoading,

        assignedDeliveries,
        assignedPagination,
        assignedLoading,
        activeTaskTotal,

        historyDeliveries,
        historyPagination,
        historyLoading,
        completedTaskTotal,

        selectedDelivery,
        detailLoading,
        actionLoading,
        error,

        loadAvailable,
        loadAssigned,
        loadHistory,

        loadDetail,
        clearDetail,

        submitQuotation,
        withdrawQuotation,

        startDelivery,
        arrivePickup,
        confirmPickup,
        arriveDrop,
        completeDelivery,

        refresh,
    };
}
