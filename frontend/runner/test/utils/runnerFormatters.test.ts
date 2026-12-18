
import { describe, expect, it } from 'vitest';

import {
    formatAmount,
    formatDate,
    taskStatusLabel,
} from '../../src/utils/runnerFormatters';

describe('runnerFormatters', () => {
    describe('formatDate', () => {
        it('returns a dash when the value is null', () => {
            expect(formatDate(null)).toBe('—');
        });

        it('returns a dash when the value is empty', () => {
            expect(formatDate('')).toBe('—');
        });

        it('returns a dash for an invalid date', () => {
            expect(formatDate('invalid-date')).toBe('—');
        });

        it('formats a valid date using Malaysian locale', () => {
            const value = '2026-12-18T10:30:00.000Z';

            const expected = new Intl.DateTimeFormat('ms-MY', {
                dateStyle: 'medium',
                timeStyle: 'short',
            }).format(new Date(value));

            expect(formatDate(value)).toBe(expected);
        });
    });

    describe('formatAmount', () => {
        it('formats a numeric amount using the requested currency', () => {
            const amount = 1234.5;
            const currency = 'MYR';

            const expected = new Intl.NumberFormat('ms-MY', {
                style: 'currency',
                currency,
            }).format(amount);

            expect(formatAmount(amount, currency)).toBe(expected);
        });

        it('accepts an amount supplied as a numeric string', () => {
            const amount = '250.75';
            const currency = 'MYR';

            const expected = new Intl.NumberFormat('ms-MY', {
                style: 'currency',
                currency,
            }).format(250.75);

            expect(formatAmount(amount, currency)).toBe(expected);
        });

        it('formats zero correctly', () => {
            const expected = new Intl.NumberFormat('ms-MY', {
                style: 'currency',
                currency: 'MYR',
            }).format(0);

            expect(formatAmount(0, 'MYR')).toBe(expected);
        });
    });

    describe('taskStatusLabel', () => {
        it.each([
            ['ASSIGNED', 'DITUGASKAN'],
            ['IN_PROGRESS', 'SEDANG BERJALAN'],
            ['COMPLETED', 'SELESAI'],
            ['CANCELLED', 'DIBATALKAN'],
            ['OPEN', 'TERBUKA'],
        ])('formats status %s correctly', (status, expected) => {
            expect(taskStatusLabel(status)).toBe(expected);
        });

        it('returns the original value for an unknown status', () => {
            expect(taskStatusLabel('UNKNOWN_STATUS')).toBe(
                'UNKNOWN_STATUS',
            );
        });
    });
});
