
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

    it('renders all four current navigation items', () => {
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

        expect(
            screen.getByRole('button', { name: 'Utama' }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole('button', { name: 'Pesanan Saya' }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole('button', { name: 'Custom Delivery' }),
        ).toBeInTheDocument();

        expect(
            screen.getByRole('button', { name: 'Akaun Saya' }),
        ).toBeInTheDocument();

        expect(
            screen.queryByRole('button', { name: 'Tugasan Saya' }),
        ).not.toBeInTheDocument();
    });

    it('marks the active dashboard page with aria-current', () => {
        render(
            <BottomNavigation
                activePage="dashboard"
                onNavigate={vi.fn()}
            />,
        );

        expect(
            screen.getByRole('button', { name: 'Utama' }),
        ).toHaveAttribute('aria-current', 'page');
    });

    it('marks the active tasks page with aria-current', () => {
        render(
            <BottomNavigation
                activePage="tasks"
                onNavigate={vi.fn()}
            />,
        );

        expect(
            screen.getByRole('button', { name: 'Pesanan Saya' }),
        ).toHaveAttribute('aria-current', 'page');

        expect(
            screen.getByRole('button', { name: 'Utama' }),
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

    it('calls onNavigate with tasks when Pesanan Saya is clicked', () => {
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
        expect(onNavigate).toHaveBeenCalledWith('tasks');
    });

    it('calls onNavigate with create when Custom Delivery is clicked', () => {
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

    it('calls onNavigate with profile when Akaun Saya is clicked', () => {
        const onNavigate = vi.fn();

        render(
            <BottomNavigation
                activePage="dashboard"
                onNavigate={onNavigate}
            />,
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Akaun Saya' }),
        );

        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate).toHaveBeenCalledWith('profile');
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
        ).toHaveAttribute('title', 'Semua Custom Delivery anda');

        expect(
            screen.getByRole('button', { name: 'Custom Delivery' }),
        ).toHaveAttribute('title', 'Cipta Custom Delivery baharu');

        expect(
            screen.getByRole('button', { name: 'Akaun Saya' }),
        ).toHaveAttribute('title', 'Profil dan tetapan akaun');
    });
});
