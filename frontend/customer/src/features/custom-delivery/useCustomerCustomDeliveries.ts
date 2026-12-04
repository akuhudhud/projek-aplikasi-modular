import {
    useCallback,
    useEffect,
    useState,
} from 'react';

import axios from 'axios';

import {
    customerCustomDeliveryApi,
    type CustomerCustomDelivery,
    type CustomerCustomDeliveryDetail,
} from './customerCustomDeliveryApi';

type UseCustomerCustomDeliveriesOptions = {
    enabled: boolean;
};

export function useCustomerCustomDeliveries({
    enabled,
}: UseCustomerCustomDeliveriesOptions) {
    const [deliveries, setDeliveries] = useState<
        CustomerCustomDelivery[]
    >([]);

    const [currentPage, setCurrentPageState] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [total, setTotal] = useState(0);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);

    const [selectedDelivery, setSelectedDelivery] =
        useState<CustomerCustomDeliveryDetail | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');

    useEffect(() => {
        if (!enabled) {
            return;
        }

        let active = true;

        setLoading(true);
        setError('');

        customerCustomDeliveryApi.list(currentPage)
            .then((result) => {
                if (!active) {
                    return;
                }

                setDeliveries(result.custom_deliveries);
                setTotal(result.pagination.total);
                setLastPage(result.pagination.last_page);
            })
            .catch((requestError: unknown) => {
                if (!active) {
                    return;
                }

                if (axios.isAxiosError(requestError)) {
                    setError(
                        requestError.response?.data?.message
                        ?? 'Tidak berjaya memuatkan Custom Delivery.',
                    );
                } else {
                    setError(
                        'Tidak berjaya memuatkan Custom Delivery.',
                    );
                }
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, [enabled, currentPage, refreshKey]);

    const setCurrentPage = useCallback((page: number) => {
        setCurrentPageState(Math.max(1, page));
    }, []);

    const refresh = useCallback(() => {
        setRefreshKey((value) => value + 1);
    }, []);

    const openDelivery = useCallback(
        async (customDeliveryId: string): Promise<void> => {
            setDetailLoading(true);
            setDetailError('');
            setSelectedDelivery(null);

            try {
                const result = await customerCustomDeliveryApi.get(
                    customDeliveryId,
                );

                setSelectedDelivery(result);
            } catch (requestError: unknown) {
                if (axios.isAxiosError(requestError)) {
                    setDetailError(
                        requestError.response?.data?.message
                        ?? 'Tidak berjaya memuatkan butiran Custom Delivery.',
                    );
                } else {
                    setDetailError(
                        'Tidak berjaya memuatkan butiran Custom Delivery.',
                    );
                }
            } finally {
                setDetailLoading(false);
            }
        },
        [],
    );

    const closeDelivery = useCallback(() => {
        setSelectedDelivery(null);
        setDetailError('');
    }, []);

    return {
        deliveries,
        currentPage,
        lastPage,
        total,
        loading,
        error,
        selectedDelivery,
        detailLoading,
        detailError,
        setCurrentPage,
        refresh,
        openDelivery,
        closeDelivery,
    };
}
