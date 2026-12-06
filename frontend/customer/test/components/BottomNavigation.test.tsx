
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';

import BottomNavigation from '../../src/components/BottomNavigation';

describe('BottomNavigation', () => {
    afterEach(() => {
        cleanup();
    });

    it('renders all five navigation items', () => {
        render(
            <BottomNavigation
                activePage="dashboard"
                onNavigate={vi.fn()}
            />,
        );

        expect(
            screen.getByRole('navigation', {
                name: 'Navigasi utama',
            }),
        ).toBeInTheDocument();

        expect(screen.getByRole('button', { name: 'Utama' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Pesanan Saya' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Custom Delivery' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Tugasan Saya' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Akaun Saya' })).toBeInTheDocument();
    });

    it('marks the active page with aria-current', () => {
        render(
            <BottomNavigation
                activePage="requests"
                onNavigate={vi.fn()}
            />,
        );

        expect(
            screen.getByRole('button', { name: 'Pesanan Saya' }),
        ).toHaveAttribute('aria-current', 'page');

        expect(
            screen.getByRole('button', { name: 'Utama' }),
        ).not.toHaveAttribute('aria-current');

        expect(
            screen.getByRole('button', { name: 'Akaun Saya' }),
        ).not.toHaveAttribute('aria-current');
    });

    it('marks the Custom Delivery button as the primary navigation item', () => {
        render(
            <BottomNavigation
                activePage="dashboard"
                onNavigate={vi.fn()}
            />,
        );

        expect(
            screen.getByRole('button', { name: 'Custom Delivery' }),
        ).toHaveClass('is-primary');
    });

    it('calls onNavigate with the selected page', () => {
        const onNavigate = vi.fn();

        render(
            <BottomNavigation
                activePage="dashboard"
                onNavigate={onNavigate}
            />,
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Pesanan Saya' }),
        );

        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate).toHaveBeenCalledWith('requests');
    });

    it('calls onNavigate when Custom Delivery is clicked', () => {
        const onNavigate = vi.fn();

        render(
            <BottomNavigation
                activePage="dashboard"
                onNavigate={onNavigate}
            />,
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Custom Delivery' }),
        );

        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate).toHaveBeenCalledWith('create');
    });

    it('provides descriptions through button titles', () => {
        render(
            <BottomNavigation
                activePage="dashboard"
                onNavigate={vi.fn()}
            />,
        );

        expect(
            screen.getByRole('button', { name: 'Utama' }),
        ).toHaveAttribute('title', 'Halaman utama pelanggan');

        expect(
            screen.getByRole('button', { name: 'Pesanan Saya' }),
        ).toHaveAttribute('title', 'Senarai Custom Delivery anda');

        expect(
            screen.getByRole('button', { name: 'Custom Delivery' }),
        ).toHaveAttribute('title', 'Cipta Custom Delivery baharu');
    });
});
