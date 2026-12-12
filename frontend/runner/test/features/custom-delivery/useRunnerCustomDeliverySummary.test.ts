
import {
    act,
    renderHook,
} from '@testing-library/react';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

const {
    mockGetAssigned,
    mockGetHistory,
} = vi.hoisted(() => ({
    mockGetAssigned: vi.fn(),
    mockGetHistory: vi.fn(),
}));

vi.mock('../../../src/api', () => ({
    runnerApi: {
        getAssignedCustomDeliveries: mockGetAssigned,
        getRunnerCustomDeliveryHistory: mockGetHistory,
    },
}));

import {
    useRunnerCustomDeliveries,
} from '../../../src/features/custom-delivery/useRunnerCustomDeliveries';

const pagination = {
    current_page: 2,
    per_page: 25,
    total: 63,
    last_page: 3,
};

describe('Runner Custom Delivery dashboard summary', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        mockGetAssigned.mockResolvedValue({
            custom_deliveries: [],
            pagination,
            summary: {
                active_total: 63,
            },
        });

        mockGetHistory.mockResolvedValue({
            custom_deliveries: [],
            pagination: {
                ...pagination,
                total: 91,
            },
            summary: {
                completed_total: 37,
            },
        });
    });

    it('uses the backend aggregate for active tasks, not the current page length', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadAssigned(2);
        });

        expect(result.current.assignedDeliveries).toEqual([]);
        expect(result.current.assignedPagination.total).toBe(63);
        expect(result.current.activeTaskTotal).toBe(63);
    });

    it('uses completed_total and does not count cancelled or expired history records', async () => {
        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadHistory(2);
        });

        expect(result.current.historyDeliveries).toEqual([]);
        expect(result.current.historyPagination.total).toBe(91);
        expect(result.current.completedTaskTotal).toBe(37);
    });

    it('uses paginator total as a fallback when active summary is absent', async () => {
        mockGetAssigned.mockResolvedValue({
            custom_deliveries: [],
            pagination,
            summary: null,
        });

        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadAssigned(2);
        });

        expect(result.current.activeTaskTotal).toBe(63);
    });

    it('does not invent a completed total when the API summary is absent', async () => {
        mockGetHistory.mockResolvedValue({
            custom_deliveries: [],
            pagination,
            summary: null,
        });

        const { result } = renderHook(
            () => useRunnerCustomDeliveries(),
        );

        await act(async () => {
            await result.current.loadHistory(2);
        });

        expect(result.current.completedTaskTotal).toBeNull();
    });
});
