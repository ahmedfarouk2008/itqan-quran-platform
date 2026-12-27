import { it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import TeacherProfileSettings from '../Teacher/TeacherProfileSettings';
import AdminProfileSettings from '../Admin/AdminProfileSettings';

const m = vi.hoisted(() => ({ reauthenticate: vi.fn(), updatePassword: vi.fn(), error: vi.fn() }));

vi.mock('firebase/auth', () => ({
    updatePassword: m.updatePassword,
    reauthenticateWithCredential: m.reauthenticate,
    EmailAuthProvider: { credential: vi.fn() },
}));
vi.mock('../../contexts/AuthContext', () => ({
    useAuth: () => ({ user: { email: 'a@itqan.local' }, profile: null, updateProfile: vi.fn() }),
}));
vi.mock('../../contexts/ToastContext', () => ({ useToast: () => ({ success: vi.fn(), error: m.error }) }));
vi.mock('./RecoveryEmailCard', () => ({ default: () => null }));

beforeEach(() => {
    vi.clearAllMocks();
});

it.each([
    ['teacher', TeacherProfileSettings, 'auth/invalid-credential'],
    ['teacher', TeacherProfileSettings, 'auth/wrong-password'],
    ['admin', AdminProfileSettings, 'auth/invalid-credential'],
    ['admin', AdminProfileSettings, 'auth/wrong-password'],
])('%s settings explain a wrong current password (%#)', async (_role, Page, code) => {
    m.reauthenticate.mockRejectedValue({ code });
    const { container } = render(<Page />);
    const inputs = container.querySelectorAll('input[type="password"]');
    ['wrong', 'new-pass1', 'new-pass1'].forEach((value, i) => fireEvent.change(inputs[i], { target: { value } }));
    fireEvent.submit(inputs[0].closest('form')!);

    await waitFor(() => expect(m.error).toHaveBeenCalledWith('كلمة المرور الحالية غير صحيحة'));
    expect(m.updatePassword).not.toHaveBeenCalled();
});
