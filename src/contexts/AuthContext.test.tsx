import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';

const mockOnAuthStateChanged = vi.fn();
const mockSignInWithEmailAndPassword = vi.fn();
const mockCreateUserWithEmailAndPassword = vi.fn();
const mockFirebaseSignOut = vi.fn();
const mockUpdateAuthProfile = vi.fn();
const mockSendPasswordResetEmail = vi.fn();
const mockVerifyBeforeUpdateEmail = vi.fn();
const mockReauthenticateWithCredential = vi.fn();

vi.mock('firebase/auth', () => ({
    onAuthStateChanged: (...args: any[]) => mockOnAuthStateChanged(...args),
    signInWithEmailAndPassword: (...args: any[]) => mockSignInWithEmailAndPassword(...args),
    createUserWithEmailAndPassword: (...args: any[]) => mockCreateUserWithEmailAndPassword(...args),
    signOut: (...args: any[]) => mockFirebaseSignOut(...args),
    updateProfile: (...args: any[]) => mockUpdateAuthProfile(...args),
    sendPasswordResetEmail: (...args: any[]) => mockSendPasswordResetEmail(...args),
    verifyBeforeUpdateEmail: (...args: any[]) => mockVerifyBeforeUpdateEmail(...args),
    reauthenticateWithCredential: (...args: any[]) => mockReauthenticateWithCredential(...args),
    EmailAuthProvider: { credential: (...args: any[]) => ({ type: 'credential', args }) },
}));

const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockDeleteDoc = vi.fn();
// Returns a fake ref carrying its Firestore path (e.g. "users/uid-1" or
// "phone_lookup/01012345678") so mockGetDoc can branch by collection below.
const mockDoc = vi.fn((..._args: any[]) => ({ path: _args.slice(1).join('/') }));

vi.mock('firebase/firestore', () => ({
    doc: (...args: any[]) => mockDoc(...args),
    getDoc: (...args: any[]) => mockGetDoc(...args),
    setDoc: (...args: any[]) => mockSetDoc(...args),
    updateDoc: (...args: any[]) => mockUpdateDoc(...args),
    deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
}));

vi.mock('../lib/firebase', () => ({
    auth: {},
    db: {},
    getSecondaryAuth: () => ({}),
    resetSecondaryAuth: vi.fn().mockResolvedValue(undefined),
}));

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <AuthProvider>{children}</AuthProvider>
);

// Immediately fire "logged out" by default so isLoading resolves quickly.
const setupLoggedOut = () => {
    mockOnAuthStateChanged.mockImplementation((_auth, callback) => {
        callback(null);
        return () => {};
    });
};

describe('AuthContext', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        setupLoggedOut();
    });

    it('isAuthenticated becomes true as soon as a user exists, even while the profile doc is still loading', async () => {
        mockOnAuthStateChanged.mockImplementation((_auth, callback) => {
            callback({ uid: 'user-1' });
            return () => {};
        });
        // Profile fetch never resolves during this assertion window.
        mockGetDoc.mockReturnValue(new Promise(() => {}));

        const { result } = renderHook(() => useAuth(), { wrapper });

        await waitFor(() => expect(result.current.isAuthenticated).toBe(true));
        expect(result.current.profile).toBeNull();
    });

    it('signIn maps the username to the internal @itqan.local email when no username_lookup entry exists', async () => {
        mockSignInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'user-1', displayName: 'Test' } });
        mockGetDoc.mockImplementation((ref: { path: string }) => {
            if (ref.path.startsWith('username_lookup/')) {
                return Promise.resolve({ exists: () => false });
            }
            return Promise.resolve({ exists: () => true, data: () => ({ id: 'user-1', role: 'student' }) });
        });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(async () => {
            await result.current.signIn('SomeUser', 'password123');
        });

        expect(mockSignInWithEmailAndPassword).toHaveBeenCalledWith(
            expect.anything(),
            'someuser@itqan.local',
            'password123'
        );
    });

    it('signIn auto-creates a fallback profile when the Firestore doc is missing, instead of freezing', async () => {
        mockSignInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'user-1', displayName: 'Test' } });
        mockGetDoc.mockResolvedValue({ exists: () => false });
        mockSetDoc.mockResolvedValue(undefined);

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let signInResult: { error: Error | null } | undefined;
        await act(async () => {
            signInResult = await result.current.signIn('newuser', 'password123');
        });

        expect(signInResult?.error).toBeNull();
        expect(mockSetDoc).toHaveBeenCalledTimes(1);
        expect(result.current.profile).toMatchObject({ role: 'student' });
    });

    it('signIn resolves a phone-number identifier to the account email via phone_lookup before signing in', async () => {
        mockGetDoc.mockImplementation((ref: { path: string }) => {
            if (ref.path.startsWith('phone_lookup/')) {
                return Promise.resolve({ exists: () => true, data: () => ({ email: 'someuser@itqan.local' }) });
            }
            return Promise.resolve({ exists: () => true, data: () => ({ id: 'user-1', role: 'student' }) });
        });
        mockSignInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'user-1', displayName: 'Test' } });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(async () => {
            await result.current.signIn('01012345678', 'password123');
        });

        expect(mockSignInWithEmailAndPassword).toHaveBeenCalledWith(
            expect.anything(),
            'someuser@itqan.local',
            'password123'
        );
    });

    it('signIn rejects a phone identifier with no matching phone_lookup entry', async () => {
        mockGetDoc.mockResolvedValue({ exists: () => false });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let signInResult: { error: Error | null } | undefined;
        await act(async () => {
            signInResult = await result.current.signIn('01099999999', 'password123');
        });

        expect(signInResult?.error?.message).toBe('لا يوجد حساب مرتبط برقم الهاتف ده');
        expect(mockSignInWithEmailAndPassword).not.toHaveBeenCalled();
    });

    it('signIn surfaces a friendly message for invalid credentials', async () => {
        mockSignInWithEmailAndPassword.mockRejectedValue({ code: 'auth/invalid-credential' });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let signInResult: { error: Error | null } | undefined;
        await act(async () => {
            signInResult = await result.current.signIn('someuser', 'wrong-password');
        });

        expect(signInResult?.error?.message).toBe('اسم المستخدم أو رقم الهاتف أو كلمة المرور غير صحيحة');
    });

    it('signUp surfaces a friendly message when the username is already in use', async () => {
        mockCreateUserWithEmailAndPassword.mockRejectedValue({ code: 'auth/email-already-in-use' });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let signUpResult: { error: Error | null } | undefined;
        await act(async () => {
            signUpResult = await result.current.signUp({
                name: 'Test',
                username: 'taken',
                phone: '01000000000',
                gender: 'male',
                password: 'password123',
                role: 'student',
            });
        });

        expect(signUpResult?.error?.message).toBe('اسم المستخدم مستخدم بالفعل');
    });

    it('signUp propagates the real Firebase error message for other failures instead of masking it', async () => {
        mockCreateUserWithEmailAndPassword.mockRejectedValue({ code: 'auth/weak-password', message: 'Password should be at least 6 characters' });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let signUpResult: { error: Error | null } | undefined;
        await act(async () => {
            signUpResult = await result.current.signUp({
                name: 'Test',
                username: 'newbie',
                phone: '01000000001',
                gender: 'male',
                password: '123',
                role: 'student',
            });
        });

        expect(signUpResult?.error?.message).toBe('Password should be at least 6 characters');
    });

    it('sendPasswordReset sends a reset link when the account has a real recovery email', async () => {
        mockGetDoc.mockImplementation((ref: { path: string }) => {
            if (ref.path.startsWith('username_lookup/')) {
                return Promise.resolve({ exists: () => true, data: () => ({ email: 'real.person@gmail.com' }) });
            }
            return Promise.resolve({ exists: () => false });
        });
        mockSendPasswordResetEmail.mockResolvedValue(undefined);

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let resetResult: { error: Error | null } | undefined;
        await act(async () => {
            resetResult = await result.current.sendPasswordReset('someuser');
        });

        expect(resetResult?.error).toBeNull();
        expect(mockSendPasswordResetEmail).toHaveBeenCalledWith(expect.anything(), 'real.person@gmail.com');
    });

    it('sendPasswordReset refuses accounts with no real recovery email instead of pretending it worked', async () => {
        mockGetDoc.mockResolvedValue({ exists: () => false });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let resetResult: { error: Error | null } | undefined;
        await act(async () => {
            resetResult = await result.current.sendPasswordReset('someuser');
        });

        expect(resetResult?.error?.message).toBe('لا يوجد بريد إلكتروني حقيقي مسجل لاسترجاع كلمة المرور لهذا الحساب. تواصل مع الأدمن.');
        expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('sendPasswordReset reports no account found for an unmatched phone number', async () => {
        mockGetDoc.mockResolvedValue({ exists: () => false });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let resetResult: { error: Error | null } | undefined;
        await act(async () => {
            resetResult = await result.current.sendPasswordReset('01099999999');
        });

        expect(resetResult?.error?.message).toBe('لم يتم العثور على حساب بهذه البيانات');
        expect(mockSendPasswordResetEmail).not.toHaveBeenCalled();
    });

    it('changeRecoveryEmail reauthenticates then sends a verification link to the new address', async () => {
        mockOnAuthStateChanged.mockImplementation((_auth, callback) => {
            callback({ uid: 'user-1', email: 'someuser@itqan.local', reload: vi.fn().mockResolvedValue(undefined) });
            return () => {};
        });
        mockGetDoc.mockResolvedValue({ exists: () => true, data: () => ({ id: 'user-1', email: 'someuser@itqan.local', role: 'student' }) });
        mockReauthenticateWithCredential.mockResolvedValue(undefined);
        mockVerifyBeforeUpdateEmail.mockResolvedValue(undefined);

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let changeResult: { error: Error | null } | undefined;
        await act(async () => {
            changeResult = await result.current.changeRecoveryEmail('real.person@gmail.com', 'currentPassword123');
        });

        expect(changeResult?.error).toBeNull();
        expect(mockReauthenticateWithCredential).toHaveBeenCalled();
        expect(mockVerifyBeforeUpdateEmail).toHaveBeenCalledWith(expect.anything(), 'real.person@gmail.com');
    });

    it('changeRecoveryEmail surfaces a friendly message for a wrong current password', async () => {
        mockOnAuthStateChanged.mockImplementation((_auth, callback) => {
            callback({ uid: 'user-1', email: 'someuser@itqan.local', reload: vi.fn().mockResolvedValue(undefined) });
            return () => {};
        });
        mockGetDoc.mockResolvedValue({ exists: () => true, data: () => ({ id: 'user-1', email: 'someuser@itqan.local', role: 'student' }) });
        mockReauthenticateWithCredential.mockRejectedValue({ code: 'auth/wrong-password' });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let changeResult: { error: Error | null } | undefined;
        await act(async () => {
            changeResult = await result.current.changeRecoveryEmail('real.person@gmail.com', 'wrong');
        });

        expect(changeResult?.error?.message).toBe('كلمة المرور الحالية غير صحيحة');
        expect(mockVerifyBeforeUpdateEmail).not.toHaveBeenCalled();
    });

    const signUpData = {
        name: 'Test', username: 'Taken', phone: '01000000000', gender: 'male' as const, password: 'password123', role: 'student' as const,
    };

    it('signUp refuses a username already registered with a recovery email, before creating the account', async () => {
        mockGetDoc.mockImplementation((ref: { path: string }) =>
            Promise.resolve({ exists: () => ref.path === 'username_lookup/taken' }));

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let signUpResult: { error: Error | null } | undefined;
        await act(async () => {
            signUpResult = await result.current.signUp(signUpData);
        });

        expect(signUpResult?.error?.message).toBe('اسم المستخدم مستخدم بالفعل');
        expect(mockCreateUserWithEmailAndPassword).not.toHaveBeenCalled();
    });

    it('signUp still succeeds when the phone is already linked to another account', async () => {
        mockGetDoc.mockResolvedValue({ exists: () => false });
        mockCreateUserWithEmailAndPassword.mockResolvedValue({ user: { uid: 'user-1' } });
        mockSetDoc.mockImplementation((ref: { path: string }) =>
            ref.path.startsWith('phone_lookup/') ? Promise.reject({ code: 'permission-denied' }) : Promise.resolve());

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let signUpResult: { error: Error | null } | undefined;
        await act(async () => {
            signUpResult = await result.current.signUp(signUpData);
        });

        expect(signUpResult?.error).toBeNull();
        expect(mockSetDoc).toHaveBeenCalledWith({ path: 'username_lookup/taken' }, { email: 'taken@itqan.local' });
    });

    it('syncs a confirmed recovery email to both lookups before the profile', async () => {
        const calls: string[] = [];
        mockSetDoc.mockImplementation(async (ref: { path: string }) => { calls.push(ref.path); });
        mockUpdateDoc.mockImplementation(async (ref: { path: string }) => { calls.push(ref.path); });
        mockGetDoc.mockResolvedValue({
            exists: () => true,
            data: () => ({ id: 'user-1', role: 'student', username: 'sara', phone: '010', email: 'sara@itqan.local' }),
        });
        mockOnAuthStateChanged.mockImplementation((_auth, callback) => {
            callback({
                uid: 'user-1', email: 'sara@gmail.com',
                reload: vi.fn().mockResolvedValue(undefined),
                getIdToken: vi.fn(async () => { calls.push('token'); }),
            });
            return () => {};
        });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.profile?.email).toBe('sara@gmail.com'));

        expect(calls).toEqual(['token', 'username_lookup/sara', 'phone_lookup/010', 'users/user-1']);
    });
});
