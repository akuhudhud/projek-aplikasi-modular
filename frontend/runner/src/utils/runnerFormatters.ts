
export function formatDate(value: string | null): string {
    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    return new Intl.DateTimeFormat('ms-MY', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(date);
}

export function formatAmount(
    amount: number | string,
    currency: string,
): string {
    return new Intl.NumberFormat('ms-MY', {
        style: 'currency',
        currency,
    }).format(Number(amount));
}

export function taskStatusLabel(status: string): string {
    const labels: Record<string, string> = {
        ASSIGNED: 'DITUGASKAN',
        IN_PROGRESS: 'SEDANG BERJALAN',
        COMPLETED: 'SELESAI',
        CANCELLED: 'DIBATALKAN',
        OPEN: 'TERBUKA',
    };

    return labels[status] ?? status;
}
