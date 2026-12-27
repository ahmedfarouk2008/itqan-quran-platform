import { describe, it, expect } from 'vitest';
import { computeQuotaUsage } from './subscriptionQuota';
import { Profile, Session } from '../lib/firebase';

const at = (month: number, day: number, hour = 10) => new Date(2026, month - 1, day, hour).toISOString();

const student = (renewedAt: string | null): Profile => ({
    id: 's1',
    subscription: { plan: 'plan_4', days: ['sunday'], time: '10:00', set_by: 'admin', set_at: at(1, 1) },
    subscription_renewed_at: renewedAt,
} as Profile);

const completed = (...dates: string[]): Session[] =>
    dates.map((scheduled_at, i) => ({ id: String(i), student_id: 's1', status: 'مكتملة', scheduled_at } as Session));

const fourInMarch = [at(3, 1), at(3, 3), at(3, 5), at(3, 7)];

describe('computeQuotaUsage', () => {
    it('is exceeded once the monthly quota is used up', () => {
        expect(computeQuotaUsage(student(null), completed(...fourInMarch), new Date(2026, 2, 10)))
            .toEqual({ quota: 4, used: 4, exceeded: true });
    });

    it('starts a fresh count after a renewal in the same month', () => {
        const renewed = student(at(3, 8));
        expect(computeQuotaUsage(renewed, completed(...fourInMarch), new Date(2026, 2, 10)))
            .toEqual({ quota: 4, used: 0, exceeded: false });
        expect(computeQuotaUsage(renewed, completed(...fourInMarch, at(3, 9)), new Date(2026, 2, 10))?.used).toBe(1);
    });

    it('is exceeded again once the renewed quota is used up', () => {
        const sessions = completed(...fourInMarch, at(3, 9), at(3, 11), at(3, 13), at(3, 15));
        expect(computeQuotaUsage(student(at(3, 8)), sessions, new Date(2026, 2, 20))?.exceeded).toBe(true);
    });

    it("keeps counting this month's sessions when a previous month is confirmed late", () => {
        const sessions = completed(...fourInMarch, at(4, 1), at(4, 5));
        expect(computeQuotaUsage(student(at(4, 2)), sessions, new Date(2026, 3, 6))?.used).toBe(2);
    });
});
