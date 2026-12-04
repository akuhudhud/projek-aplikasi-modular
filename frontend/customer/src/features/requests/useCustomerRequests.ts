import {
    useCallback,
    useEffect,
    useState,
} from 'react';

import axios from 'axios';

import type {
    CustomerOwnMarketplaceRequest,
} from '../../api';

import {
    customerCustomDeliveryApi,
    type CustomerCustomDelivery,
} from '../custom-delivery/customerCustomDeliveryApi';

type CustomerRequestsState = {
    requests: CustomerOwnMarketplaceRequest[];
    currentPage: number;
    lastPage: number;
    total: number;
    loading: boolean;
    error: string;
    cancellingRequestId: string | null;
    actionMessage: string;
    actionError: string;
};

type CustomerRequestsActions = {
    setCurrentPage: (page: number) => void;
    refresh: () => void;
    cancelRequest: (requestId: string) => Promise<void>;
    handleQuotationAwarded: (
        requestId: string,
        result: CustomerCustomDelivery,
    ) => void;
    clearActionMessages: () => void;
};

export type CustomerRequests = CustomerRequestsState &
    CustomerRequestsActions;

type UseCustomerRequestsOptions = {
    enabled: boolean;
    onQuotationAwarded?: () => void;
};

function mapDeliveryToRequest(
    delivery: CustomerCustomDelivery,
): CustomerOwnMarketplaceRequest {
    return {
        request_id: delivery.custom_delivery_id,
        task_class: 'PICKUP_DELIVERY',
        description: delivery.description,
        pickup_location_snapshot:
            delivery.pickup_location_snapshot,
        delivery_location_snapshot:
            delivery.delivery_location_snapshot,
        task_location_snapshot: null,
        status: delivery.status,
        expires_at: delivery.expires_at,
        awarded_at: delivery.awarded_at,
        cancelled_at:
            delivery.status === 'CANCELLED'
                ? delivery.updated_at
                : null,
        created_at: delivery.created_at,
        updated_at: delivery.updated_at,
    };
}

export function useCustomerRequests({
    enabled,
    onQuotationAwarded,
}: UseCustomerRequestsOptions): CustomerRequests {
    const [requests, setRequests] = useState<
        CustomerOwnMarketplaceRequest[]
    >([]);

    const [currentPage, setCurrentPageState] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [total, setTotal] = useState(0);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [refreshKey, setRefreshKey] = useState(0);

    const [cancellingRequestId, setCancellingRequestId] =
        useState<string | null>(null);

    const [actionMessage, setActionMessage] = useState('');
    const [actionError, setActionError] = useState('');

    useEffect(() => {
        if (!enabled) {
            return;
        }

        let mounted = true;

        setLoading(true);
        setError('');

        customerCustomDeliveryApi.list(currentPage)
            .then((result) => {
                if (!mounted) {
                    return;
                }

                setRequests(
                    result.custom_deliveries.map(
                        mapDeliveryToRequest,
                    ),
                );

                setTotal(result.pagination.total);
                setLastPage(result.pagination.last_page);
            })
            .catch((requestError: unknown) => {
                if (!mounted) {
                    return;
                }

                if (axios.isAxiosError(requestError)) {
                    setError(
                        requestError.response?.data?.message
                        ?? 'Tidak berjaya memuatkan senarai Custom Delivery.',
                    );
                } else {
                    setError(
                        'Tidak berjaya memuatkan senarai Custom Delivery.',
                    );
                }
            })
            .finally(() => {
                if (mounted) {
                    setLoading(false);
                }
            });

        return () => {
            mounted = false;
        };
    }, [enabled, currentPage, refreshKey]);

    const setCurrentPage = useCallback((page: number) => {
        setCurrentPageState(Math.max(1, page));
    }, []);

    const refresh = useCallback(() => {
        setRefreshKey((current) => current + 1);
    }, []);

    const clearActionMessages = useCallback(() => {
        setActionMessage('');
        setActionError('');
    }, []);

    const cancelRequest = useCallback(
        async (_requestId: string): Promise<void> => {
            setActionError(
                'Pembatalan Custom Delivery belum tersedia.',
            );
        },
        [],
    );

    const handleQuotationAwarded = useCallback(
        (
            requestId: string,
            result: CustomerCustomDelivery,
        ) => {
            setRequests((current) =>
                current.map((request) =>
                    request.request_id === requestId
                        ? {
                            ...request,
                            status: result.status,
                            awarded_at: result.awarded_at,
                            updated_at: result.updated_at,
                        }
                        : request,
                ),
            );

            setActionError('');
            setActionMessage(
                'Runner berjaya dipilih. Custom Delivery kini diteruskan menggunakan rekod yang sama.',
            );

            onQuotationAwarded?.();
            refresh();
        },
        [onQuotationAwarded, refresh],
    );

    return {
        requests,
        currentPage,
        lastPage,
        total,
        loading,
        error,
        cancellingRequestId,
        actionMessage,
        actionError,
        setCurrentPage,
        refresh,
        cancelRequest,
        handleQuotationAwarded,
        clearActionMessages,
    };
}
