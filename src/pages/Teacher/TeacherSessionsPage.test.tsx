import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TeacherSessionsPage from './TeacherSessionsPage';

const { updateSession, hooks } = vi.hoisted(() => {
    const updateSession = vi.fn().mockResolvedValue({ error: null });
    const scheduledAt = new Date();
    scheduledAt.setHours(17, 30, 0, 0);
    return {
        updateSession,
        hooks: {
            scheduledAt: scheduledAt.toISOString(),
            // Two students sharing a name: the session belongs to the second.
            students: [{ id: 'st1', name: 'أحمد محمد' }, { id: 'st2', name: 'أحمد محمد' }],
        },
    };
});

vi.mock('../../hooks', () => ({
    useSessions: () => ({
        sessions: [{
            id: 'x1', student_id: 'st2', teacher_id: 't1', type: 'حفظ', status: 'مؤكدة',
            duration: 60, scheduled_at: hooks.scheduledAt, notes: null, meeting_link: null,
        }],
        updateSession,
        createSession: vi.fn(),
        deleteSession: vi.fn(),
    }),
    useStudents: () => ({ students: hooks.students }),
}));

describe('TeacherSessionsPage - editing a session', () => {
    it('prefills the form and saves without changing student, time, or empty notes', async () => {
        const { container } = render(<MemoryRouter><TeacherSessionsPage onNavigate={() => {}} /></MemoryRouter>);

        fireEvent.click(container.querySelector('.lucide-square-pen, .lucide-edit')!.closest('button')!);

        expect(container.querySelector<HTMLInputElement>('input[type="time"]')!.value).toBe('17:30');
        expect(container.querySelector<HTMLSelectElement>('.session-form select')!.value).toBe('st2');

        fireEvent.submit(container.querySelector('.session-form')!);

        await waitFor(() => expect(updateSession).toHaveBeenCalledWith('x1', expect.objectContaining({
            student_id: 'st2',
            scheduled_at: hooks.scheduledAt,
            notes: '',
        })));
    });
});
