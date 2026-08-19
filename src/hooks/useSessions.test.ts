import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useSessions } from './useSessions';

const mockQuery = vi.fn((...args: unknown[]) => ({ __args: args }));
const mockWhere = vi.fn((...args: unknown[]) => ({ type: 'where', args }));
const mockOrderBy = vi.fn((...args: unknown[]) => ({ type: 'orderBy', args }));
const mockLimit = vi.fn((...args: unknown[]) => ({ type: 'limit', args }));
const mockCollection = vi.fn((_db: unknown, name: string) => ({ type: 'collection', name }));
const mockGetDocs = vi.fn();
const mockAddDoc = vi.fn();
const mockOnSnapshot = vi.fn((..._args: any[]) => () => {});
const mockDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockDeleteDoc = vi.fn();

vi.mock('firebase/firestore', () => ({
    collection: (...args: any[]) => mockCollection(...(args as [unknown, string])),
    query: (...args: any[]) => mockQuery(...args),
    where: (...args: any[]) => mockWhere(...args),
    orderBy: (...args: any[]) => mockOrderBy(...args),
    limit: (...args: any[]) => mockLimit(...args),
    getDocs: (...args: any[]) => mockGetDocs(...args),
    addDoc: (...args: any[]) => mockAddDoc(...args),
    updateDoc: (...args: any[]) => mockUpdateDoc(...args),
    deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
    doc: (...args: any[]) => mockDoc(...args),
    onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
}));

vi.mock('../lib/firebase', () => ({
    db: {},
}));

vi.mock('../services/notificationService', () => ({
    notificationService: { createNotification: vi.fn().mockResolvedValue(undefined) },
}));

const mockUseAuth = vi.fn();
vi.mock('../contexts/AuthContext', () => ({
    useAuth: () => mockUseAuth(),
}));

const emptySnapshot = { forEach: () => {} };

describe('useSessions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockGetDocs.mockResolvedValue(emptySnapshot);
        mockUseAuth.mockReturnValue({ user: { uid: 'student-1' }, profile: { role: 'student' } });
    });

    it('queries by student_id, orders by scheduled_at, and caps results with limit()', async () => {
        const { result } = renderHook(() => useSessions());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(mockWhere).toHaveBeenCalledWith('student_id', '==', 'student-1');
        expect(mockOrderBy).toHaveBeenCalledWith('scheduled_at', 'asc');
        expect(mockLimit).toHaveBeenCalledWith(300);
    });

    it('queries by teacher_id when the profile role is teacher', async () => {
        mockUseAuth.mockReturnValue({ user: { uid: 'teacher-1' }, profile: { role: 'teacher' } });

        const { result } = renderHook(() => useSessions());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(mockWhere).toHaveBeenCalledWith('teacher_id', '==', 'teacher-1');
    });

    it('createSession errors when neither student_id nor teacher_id resolve', async () => {
        mockUseAuth.mockReturnValue({ user: { uid: 'student-1' }, profile: { role: 'student' } });

        const { result } = renderHook(() => useSessions());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let createResult: { error: Error | null } | undefined;
        await act(async () => {
            createResult = await result.current.createSession({
                type: 'حفظ',
                duration: 30,
                scheduled_at: new Date().toISOString(),
                // no teacher_id provided, and role is student -> teacher_id stays undefined
            });
        });

        expect(createResult?.error).toBeInstanceOf(Error);
        expect(mockAddDoc).not.toHaveBeenCalled();
    });

    it('splits sessions into upcoming and past based on scheduled_at and status', async () => {
        const future = new Date(Date.now() + 86400000).toISOString();
        const past = new Date(Date.now() - 86400000).toISOString();
        mockGetDocs.mockResolvedValue({
            forEach: (cb: (doc: { id: string; data: () => unknown }) => void) => {
                cb({ id: '1', data: () => ({ scheduled_at: future, status: 'مؤكدة', student_id: 'student-1', teacher_id: 't1' }) });
                cb({ id: '2', data: () => ({ scheduled_at: past, status: 'مكتملة', student_id: 'student-1', teacher_id: 't1' }) });
            },
        });

        const { result } = renderHook(() => useSessions());
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.upcomingSessions).toHaveLength(1);
        expect(result.current.pastSessions).toHaveLength(1);
        expect(result.current.upcomingSessions[0].id).toBe('1');
        expect(result.current.pastSessions[0].id).toBe('2');
    });
});
