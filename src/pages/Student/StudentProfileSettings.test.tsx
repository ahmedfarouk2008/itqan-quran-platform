import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import StudentProfileSettings from './StudentProfileSettings';

const m = vi.hoisted(() => ({
    reauthenticate: vi.fn(),
    updatePassword: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    user: { uid: 's1', email: 'sara@itqan.local' },
}));

vi.mock('firebase/auth', () => ({
    updatePassword: m.updatePassword,
    reauthenticateWithCredential: m.reauthenticate,
    EmailAuthProvider: { credential: (email: string, password: string) => ({ email, password }) },
}));
vi.mock('../../contexts/AuthContext', () => ({
    useAuth: () => ({ user: m.user, profile: null, updateProfile: vi.fn() }),
}));
vi.mock('../../contexts/ToastContext', () => ({ useToast: () => ({ success: m.success, error: m.error }) }));
vi.mock('../Shared/RecoveryEmailCard', () => ({ default: () => null }));

const submit = (current: string, next: string, confirm: string) => {
    const { container } = render(<StudentProfileSettings />);
    const inputs = container.querySelectorAll('input[type="password"]');
    [current, next, confirm].forEach((value, i) => fireEvent.change(inputs[i], { target: { value } }));
    fireEvent.submit(inputs[0].closest('form')!);
};

describe('StudentProfileSettings - changing password', () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    it('verifies the current password, then actually updates it', async () => {
        submit('old-pass1', 'New-pass1', 'New-pass1');

        await waitFor(() => expect(m.success).toHaveBeenCalled());
        expect(m.reauthenticate).toHaveBeenCalledWith(m.user, { email: 'sara@itqan.local', password: 'old-pass1' });
        expect(m.updatePassword).toHaveBeenCalledWith(m.user, 'New-pass1');
    });

    it('reports a wrong current password instead of success', async () => {
        m.reauthenticate.mockRejectedValue({ code: 'auth/invalid-credential' });
        submit('wrong', 'New-pass1', 'New-pass1');

        await waitFor(() => expect(m.error).toHaveBeenCalledWith('كلمة المرور الحالية غير صحيحة'));
        expect(m.updatePassword).not.toHaveBeenCalled();
        expect(m.success).not.toHaveBeenCalled();
    });

    it.each([
        ['missing current password', '', 'New-pass1', 'New-pass1'],
        ['short new password', 'old-pass1', 'short', 'short'],
        ['new password without a capital letter', 'old-pass1', 'new-pass1', 'new-pass1'],
        ['new password without a number', 'old-pass1', 'New-password', 'New-password'],
        ['mismatched confirmation', 'old-pass1', 'New-pass1', 'New-pass2'],
    ])('rejects a %s', (_name, current, next, confirm) => {
        submit(current, next, confirm);
        expect(m.error).toHaveBeenCalled();
        expect(m.reauthenticate).not.toHaveBeenCalled();
    });
});
