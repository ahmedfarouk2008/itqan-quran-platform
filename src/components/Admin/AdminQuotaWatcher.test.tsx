import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import AdminQuotaWatcher from './AdminQuotaWatcher';

const m = vi.hoisted(() => ({ mounted: vi.fn(), watch: vi.fn() }));

vi.mock('../../hooks', async () => {
    const { useEffect } = await import('react');
    return {
        useStudents: () => {
            useEffect(() => { m.mounted(); }, []);
            return { students: ['student'], isLoading: false };
        },
        useAllSessions: () => ({ sessions: ['session'], isLoading: false }),
        useQuotaWatcher: m.watch,
    };
});

beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
});
afterEach(() => {
    vi.useRealTimers();
});

const returnToTabAfter = (minutes: number) => act(() => {
    vi.advanceTimersByTime(minutes * 60 * 1000);
    document.dispatchEvent(new Event('visibilitychange'));
});

it('checks on load, then re-checks with fresh data only after an hour', () => {
    render(<AdminQuotaWatcher />);
    expect(m.watch).toHaveBeenCalledWith(['student'], ['session'], true);
    expect(m.mounted).toHaveBeenCalledTimes(1);

    returnToTabAfter(30);
    expect(m.mounted).toHaveBeenCalledTimes(1);

    returnToTabAfter(31);
    expect(m.mounted).toHaveBeenCalledTimes(2);
});
