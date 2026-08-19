import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext';

const mockOnAuthStateChanged = vi.fn();
const mockSignInWithEmailAndPassword = vi.fn();
const mockCreateUserWithEmailAndPassword = vi.fn();
const mockFirebaseSignOut = vi.fn();
const mockUpdateAuthProfile = vi.fn();

vi.mock('firebase/auth', () => ({
    onAuthStateChanged: (...args: any[]) => mockOnAuthStateChanged(...args),
    signInWithEmailAndPassword: (...args: any[]) => mockSignInWithEmailAndPassword(...args),
    createUserWithEmailAndPassword: (...args: any[]) => mockCreateUserWithEmailAndPassword(...args),
    signOut: (...args: any[]) => mockFirebaseSignOut(...args),
    updateProfile: (...args: any[]) => mockUpdateAuthProfile(...args),
}));

const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockDoc = vi.fn((..._args: any[]) => ({ id: 'doc-ref' }));

vi.mock('firebase/firestore', () => ({
    doc: (...args: any[]) => mockDoc(...args),
    getDoc: (...args: any[]) => mockGetDoc(...args),
    setDoc: (...args: any[]) => mockSetDoc(...args),
    updateDoc: (...args: any[]) => mockUpdateDoc(...args),
}));

vi.mock('../lib/firebase', () => ({
    auth: {},
    db: {},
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

    it('signIn maps the username to the internal @itqan.local email', async () => {
        mockSignInWithEmailAndPassword.mockResolvedValue({ user: { uid: 'user-1', displayName: 'Test' } });
        mockGetDoc.mockResolvedValue({ exists: () => true, data: () => ({ id: 'user-1', role: 'student' }) });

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

    it('signIn surfaces a friendly message for invalid credentials', async () => {
        mockSignInWithEmailAndPassword.mockRejectedValue({ code: 'auth/invalid-credential' });

        const { result } = renderHook(() => useAuth(), { wrapper });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        let signInResult: { error: Error | null } | undefined;
        await act(async () => {
            signInResult = await result.current.signIn('someuser', 'wrong-password');
        });

        expect(signInResult?.error?.message).toBe('اسم المستخدم أو كلمة المرور غير صحيحة');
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
                password: '123',
                role: 'student',
            });
        });

        expect(signUpResult?.error?.message).toBe('Password should be at least 6 characters');
    });
});
