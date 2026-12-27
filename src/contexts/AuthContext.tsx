import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { User, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut as firebaseSignOut, updateProfile as updateAuthProfile, sendPasswordResetEmail, verifyBeforeUpdateEmail, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { auth, db, Profile, Session as AppSession, getSecondaryAuth, resetSecondaryAuth } from '../lib/firebase';

// ==============================================
// Auth Context - إدارة حالة المستخدم مع Firebase
// Using Username or Phone instead of Email
// ==============================================

interface AuthContextType {
    user: User | null;
    profile: Profile | null;
    session: AppSession | null; // Using AppSession to avoid conflict if any
    isLoading: boolean;
    isAuthenticated: boolean;
    signUp: (data: SignUpData) => Promise<{ error: Error | null }>;
    signIn: (identifier: string, password: string) => Promise<{ error: Error | null }>;
    signOut: () => Promise<void>;
    updateProfile: (updates: Partial<Profile>) => Promise<{ error: Error | null }>;
    completeOnboarding: (goals: string[], level: string) => Promise<{ error: Error | null }>;
    createTeacherAccount: (data: CreateTeacherData) => Promise<{ error: Error | null }>;
    sendPasswordReset: (identifier: string) => Promise<{ error: Error | null }>;
    changeRecoveryEmail: (newEmail: string, currentPassword: string) => Promise<{ error: Error | null }>;
}

interface SignUpData {
    name: string;
    username: string;
    password: string;
    role: 'student' | 'teacher';
    phone: string;
    gender: 'male' | 'female';
    // Optional real, reachable email — only way password-reset links can ever be
    // delivered, since the account's default email is a synthetic, undeliverable
    // "username@itqan.local" address.
    recoveryEmail?: string;
}

interface CreateTeacherData {
    name: string;
    username: string;
    phone: string;
    password: string;
    gender: 'male' | 'female';
    recoveryEmail?: string;
}

// Helper: Convert username to internal email format
const usernameToEmail = (username: string): string => {
    return `${username.toLowerCase()}@itqan.local`;
};

// A phone number is digits-only (optionally with a leading +), 8-15 chars.
// Usernames are validated elsewhere to require at least one letter/underscore in
// practice, so this heuristic is enough to tell the two apart at login time.
const isPhoneLike = (identifier: string): boolean => /^\+?[0-9]{8,15}$/.test(identifier.trim());

// Look up the internal auth email for an account by its phone number, via the
// small public "phone_lookup/{phone} -> { email }" collection. This exists
// specifically so a phone number can be resolved to an email *before* the user
// is signed in, without exposing full user profiles (name/role/etc.) to an
// unauthenticated caller the way a direct query against `users` would.
const emailForPhone = async (phone: string): Promise<string | null> => {
    const snap = await getDoc(doc(db, 'phone_lookup', phone.trim()));
    if (!snap.exists()) return null;
    return (snap.data() as { email: string }).email;
};

// Keep the phone_lookup mapping in sync with a profile's phone field.
// A phone can be shared (e.g. siblings registered with a parent's number), but
// only one account can log in with it: firestore.rules keeps the entry with
// whoever registered it first, and the others sign in with their username.
const setPhoneLookup = async (phone: string, email: string): Promise<void> => {
    try {
        await setDoc(doc(db, 'phone_lookup', phone.trim()), { email });
    } catch (err: any) {
        if (err?.code !== 'permission-denied') throw err;
        console.warn('Phone number is already linked to another account');
    }
};

const deletePhoneLookup = async (phone: string): Promise<void> => {
    try {
        await deleteDoc(doc(db, 'phone_lookup', phone.trim()));
    } catch (err) {
        console.error('Error removing stale phone_lookup entry:', err);
    }
};

// Same idea as phone_lookup, but for usernames: resolves a username to whichever
// email the account is *actually* registered under in Firebase Auth — which is
// the synthetic "username@itqan.local" unless the account was created with a
// real recovery email. Accounts created before this lookup collection existed
// won't have an entry, so callers fall back to the deterministic synthetic email.
const emailForUsername = async (username: string): Promise<string> => {
    const snap = await getDoc(doc(db, 'username_lookup', username.trim().toLowerCase()));
    if (snap.exists()) {
        return (snap.data() as { email: string }).email;
    }
    return usernameToEmail(username);
};

const setUsernameLookup = async (username: string, email: string): Promise<void> => {
    await setDoc(doc(db, 'username_lookup', username.trim().toLowerCase()), { email });
};

// Checked before creating an account: a username registered with a real recovery
// email isn't caught by Firebase Auth's own duplicate-email check.
const isUsernameTaken = async (username: string): Promise<boolean> => {
    const snap = await getDoc(doc(db, 'username_lookup', username.trim().toLowerCase()));
    return snap.exists();
};

// An account's real Firebase Auth email is only "usable" for password-reset
// links if it isn't our synthetic placeholder domain.
const hasRealEmail = (email: string): boolean => !email.toLowerCase().endsWith('@itqan.local');

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [session, setSession] = useState<AppSession | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // Fetch user profile from database
    const fetchProfile = async (userId: string) => {
        try {
            const docRef = doc(db, 'users', userId);
            const docSnap = await getDoc(docRef);

            if (docSnap.exists()) {
                return docSnap.data() as Profile;
            } else {
                console.log('No such profile!');
                return null;
            }
        } catch (error) {
            console.error('Error fetching profile:', error);
            return null;
        }
    };

    // Initialize auth state
    useEffect(() => {
        let mounted = true;

        // Safety timeout to prevent infinite loading
        const loadingTimeout = setTimeout(() => {
            if (mounted && isLoading) {
                console.warn('Auth loading timed out - forcing completion');
                setIsLoading(false);
            }
        }, 4000);

        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (!mounted) return;

            console.log('Auth state changed:', firebaseUser ? 'Logged In' : 'Logged Out');
            setUser(firebaseUser);

            if (firebaseUser) {
                // Pick up an email change confirmed via verifyBeforeUpdateEmail's
                // link (clicked in a different tab, possibly a while ago) — Firebase
                // only reflects that on the User object after an explicit reload.
                try {
                    await firebaseUser.reload();
                } catch (reloadErr) {
                    console.error('Error reloading user:', reloadErr);
                }

                let userProfile = await fetchProfile(firebaseUser.uid);

                // Catch a teacher deactivated mid-session (e.g. on another device) —
                // every reload/app-load passes through here, so this is the backstop
                // for the same enforcement done at sign-in time.
                if (userProfile && userProfile.role === 'teacher' && userProfile.status === 'inactive') {
                    await firebaseSignOut(auth);
                    if (mounted) {
                        setProfile(null);
                        setUser(null);
                        setIsLoading(false);
                        clearTimeout(loadingTimeout);
                    }
                    return;
                }

                if (userProfile && firebaseUser.email && firebaseUser.email !== userProfile.email) {
                    const newEmail = firebaseUser.email;
                    try {
                        // firestore.rules compares against the email in the ID token,
                        // and recognises the old lookup entries by the profile's
                        // previous email — so refresh first, and update the profile last.
                        await firebaseUser.getIdToken(true);
                        if (userProfile.username) {
                            await setUsernameLookup(userProfile.username, newEmail);
                        }
                        if (userProfile.phone) {
                            await setPhoneLookup(userProfile.phone, newEmail);
                        }
                        await updateDoc(doc(db, 'users', firebaseUser.uid), { email: newEmail });
                        userProfile = { ...userProfile, email: newEmail };
                    } catch (syncErr) {
                        console.error('Error syncing confirmed recovery email:', syncErr);
                    }
                }

                if (mounted) {
                    setProfile(userProfile);
                }
                // Reset session if needed, or fetch active session logic here if applicable
                // setSession(null);
            } else {
                if (mounted) {
                    setProfile(null);
                    setSession(null);
                }
            }

            if (mounted) {
                setIsLoading(false);
                clearTimeout(loadingTimeout);
            }
        });

        return () => {
            mounted = false;
            clearTimeout(loadingTimeout);
            unsubscribe();
        };
    }, []);

    // Sign up new user with username
    const signUp = async (data: SignUpData): Promise<{ error: Error | null }> => {
        try {
            setIsLoading(true);

            if (await isUsernameTaken(data.username)) {
                return { error: new Error('اسم المستخدم مستخدم بالفعل') };
            }

            // Use the real recovery email (if provided) as the account's actual
            // Firebase Auth email so password-reset links can be delivered later;
            // otherwise fall back to the synthetic username@itqan.local address.
            const internalEmail = data.recoveryEmail?.trim().toLowerCase() || usernameToEmail(data.username);
            console.log('Attempting signup with:', { email: internalEmail, name: data.name, username: data.username });

            const userCredential = await createUserWithEmailAndPassword(auth, internalEmail, data.password);
            const user = userCredential.user;

            // Update Auth Profile
            await updateAuthProfile(user, {
                displayName: data.name
            });

            // Create Profile in Firestore
            const newProfile: Profile = {
                id: user.uid,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                name: data.name,
                username: data.username.toLowerCase(),
                email: internalEmail,
                phone: data.phone,
                role: data.role as 'student' | 'teacher' | 'admin',
                avatar_url: null,
                level: null,
                goals: null,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                bio: null,
                specialty: null,
                rating: null,
                status: 'active',
                current_surah: null,
                current_ayah: null,
                memorized_ayahs: null,
                teacher_notes: null,
                total_surahs: null,
                teacher_id: null,
                gender: data.gender,
                awards: null,
                subscription: null,
                pending_package_change: null,
                subscription_status: null,
                subscription_renewed_at: null
            };

            await setDoc(doc(db, 'users', user.uid), newProfile);
            await setPhoneLookup(data.phone, internalEmail);
            await setUsernameLookup(data.username, internalEmail);

            console.log('Auth signup successful:', user);
            const userProfile = await fetchProfile(user.uid);
            setProfile(userProfile);

            return { error: null };
        } catch (error: any) {
            console.error('Signup catch error:', error);
            // Make error message more user-friendly
            if (error.code === 'auth/email-already-in-use') {
                return { error: new Error('اسم المستخدم مستخدم بالفعل') };
            }
            return { error: error as Error };
        } finally {
            setIsLoading(false);
        }
    };

    const signIn = async (identifier: string, password: string): Promise<{ error: Error | null }> => {
        try {
            setIsLoading(true);

            // The identifier can be a username, a phone number, or (typed by habit/mistake)
            // an already-complete email — handle all three instead of blindly appending
            // "@itqan.local" onto something that may already have a domain on it.
            let internalEmail: string;
            if (identifier.includes('@')) {
                internalEmail = identifier.trim().toLowerCase();
            } else if (isPhoneLike(identifier)) {
                const foundEmail = await emailForPhone(identifier);
                if (!foundEmail) {
                    return { error: new Error('لا يوجد حساب مرتبط برقم الهاتف ده') };
                }
                internalEmail = foundEmail;
            } else {
                internalEmail = await emailForUsername(identifier);
            }

            const userCredential = await signInWithEmailAndPassword(auth, internalEmail, password);
            if (userCredential.user) {
                let userProfile = await fetchProfile(userCredential.user.uid);

                // An admin-disabled teacher account must not be able to use the app at
                // all, not just show as "غير نشط" in the admin list — enforce it here,
                // the one place every login path passes through.
                if (userProfile && userProfile.role === 'teacher' && userProfile.status === 'inactive') {
                    await firebaseSignOut(auth);
                    return { error: new Error('تم تعطيل هذا الحساب من قبل الأدمن. تواصل مع الإدارة.') };
                }

                if (!userProfile) {
                    console.log('No profile document found. Creating a default user profile to recover...');
                    userProfile = {
                        id: userCredential.user.uid,
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                        name: userCredential.user.displayName || identifier,
                        username: isPhoneLike(identifier) ? null : identifier.trim().toLowerCase(),
                        email: internalEmail,
                        phone: isPhoneLike(identifier) ? identifier.trim() : null,
                        role: 'student', // default
                        avatar_url: null,
                        level: null,
                        goals: null,
                        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                        bio: null,
                        specialty: null,
                        rating: null,
                        status: 'active',
                        current_surah: null,
                        current_ayah: null,
                        memorized_ayahs: null,
                        teacher_notes: null,
                        total_surahs: null,
                        teacher_id: null,
                        gender: null,
                        awards: null,
                        subscription: null,
                        pending_package_change: null,
                        subscription_status: null,
                        subscription_renewed_at: null
                    };
                    try {
                        await setDoc(doc(db, 'users', userCredential.user.uid), userProfile);
                    } catch (dbError) {
                        console.error('Error creating fallback profile:', dbError);
                        throw new Error('حدثت مشكلة في الاتصال بقاعدة البيانات. تواصل مع الدعم.');
                    }
                }

                setProfile(userProfile);
            }

            return { error: null };
        } catch (error: any) {
            // Already handled error messages or pass through
            if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found' || error.code === 'auth/invalid-email') {
                return { error: new Error('اسم المستخدم أو رقم الهاتف أو كلمة المرور غير صحيحة') };
            }
            return { error: error instanceof Error ? error : new Error(String(error)) };
        } finally {
            setIsLoading(false);
        }
    };

    // Sign out
    const signOut = async (): Promise<void> => {
        try {
            setIsLoading(true);
            await firebaseSignOut(auth);
            setUser(null);
            setProfile(null);
            setSession(null);
        } catch (error) {
            console.error('Error signing out:', error);
        } finally {
            setIsLoading(false);
        }
    };

    // Update user profile
    const updateProfile = async (updates: Partial<Profile>): Promise<{ error: Error | null }> => {
        if (!user) {
            return { error: new Error('No user logged in') };
        }

        try {
            const docRef = doc(db, 'users', user.uid);
            await updateDoc(docRef, updates);

            // Keep the phone_lookup mapping in sync if the phone number changed.
            if (updates.phone && updates.phone !== profile?.phone && user.email) {
                await setPhoneLookup(updates.phone, user.email);
                if (profile?.phone) {
                    await deletePhoneLookup(profile.phone);
                }
            }

            // Refresh profile
            const updatedProfile = await fetchProfile(user.uid);
            setProfile(updatedProfile);

            return { error: null };
        } catch (error) {
            return { error: error as Error };
        }
    };

    // Admin-only: create a teacher account without disturbing the admin's own session.
    // Uses a secondary Firebase Auth instance so createUserWithEmailAndPassword doesn't
    // switch the *current* (primary) session over to the newly created teacher.
    const createTeacherAccount = async (data: CreateTeacherData): Promise<{ error: Error | null }> => {
        if (profile?.role !== 'admin') {
            return { error: new Error('غير مصرح لك بإضافة معلمين') };
        }

        const secondaryAuth = getSecondaryAuth();

        try {
            if (await isUsernameTaken(data.username)) {
                return { error: new Error('اسم المستخدم مستخدم بالفعل') };
            }

            const internalEmail = data.recoveryEmail?.trim().toLowerCase() || usernameToEmail(data.username);

            const userCredential = await createUserWithEmailAndPassword(secondaryAuth, internalEmail, data.password);
            const newUser = userCredential.user;

            await updateAuthProfile(newUser, { displayName: data.name });

            const newProfile: Profile = {
                id: newUser.uid,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                name: data.name,
                username: data.username.toLowerCase(),
                email: internalEmail,
                phone: data.phone,
                role: 'teacher',
                avatar_url: null,
                level: null,
                goals: null,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                bio: null,
                specialty: null,
                rating: null,
                status: 'active',
                current_surah: null,
                current_ayah: null,
                memorized_ayahs: null,
                teacher_notes: null,
                total_surahs: null,
                teacher_id: null,
                gender: data.gender,
                awards: null,
                subscription: null,
                pending_package_change: null,
                subscription_status: null,
                subscription_renewed_at: null
            };

            await setDoc(doc(db, 'users', newUser.uid), newProfile);
            await setPhoneLookup(data.phone, internalEmail);
            await setUsernameLookup(data.username, internalEmail);

            return { error: null };
        } catch (error: any) {
            if (error.code === 'auth/email-already-in-use') {
                return { error: new Error('اسم المستخدم مستخدم بالفعل') };
            }
            return { error: error as Error };
        } finally {
            // Always drop the secondary session so it never lingers.
            await resetSecondaryAuth();
        }
    };

    // Complete onboarding (set goals and level)
    const completeOnboarding = async (goals: string[], level: string): Promise<{ error: Error | null }> => {
        return updateProfile({ goals, level: level as Profile['level'] });
    };

    // Forgot password: resolve the identifier (username or phone) to the account's
    // actual registered email, then send a reset link — but only if that email is
    // a real, reachable address. Accounts without a recovery email have no
    // self-service path since their registered email is the synthetic,
    // undeliverable "username@itqan.local" placeholder.
    const sendPasswordReset = async (identifier: string): Promise<{ error: Error | null }> => {
        try {
            let resolvedEmail: string | null;

            if (identifier.includes('@')) {
                resolvedEmail = identifier.trim().toLowerCase();
            } else if (isPhoneLike(identifier)) {
                resolvedEmail = await emailForPhone(identifier);
            } else {
                resolvedEmail = await emailForUsername(identifier);
            }

            if (!resolvedEmail) {
                return { error: new Error('لم يتم العثور على حساب بهذه البيانات') };
            }

            if (!hasRealEmail(resolvedEmail)) {
                return { error: new Error('لا يوجد بريد إلكتروني حقيقي مسجل لاسترجاع كلمة المرور لهذا الحساب. تواصل مع الأدمن.') };
            }

            await sendPasswordResetEmail(auth, resolvedEmail);
            return { error: null };
        } catch (error: any) {
            if (error.code === 'auth/user-not-found') {
                return { error: new Error('لم يتم العثور على حساب بهذه البيانات') };
            }
            return { error: error instanceof Error ? error : new Error(String(error)) };
        }
    };

    // Add or change the account's recovery email — the ONLY thing that makes
    // "forgot password" possible for an account, since the Firebase Auth email
    // is otherwise the synthetic, undeliverable "username@itqan.local" address.
    // Uses verifyBeforeUpdateEmail rather than updateEmail: Firebase sends a
    // confirmation link to the NEW address, and the account's email only
    // actually changes once that link is clicked — the sync back into Firestore
    // (email + username_lookup) happens automatically next time this user signs
    // in or reloads, in the onAuthStateChanged handler above.
    const changeRecoveryEmail = async (newEmail: string, currentPassword: string): Promise<{ error: Error | null }> => {
        if (!user || !user.email) {
            return { error: new Error('No user logged in') };
        }

        try {
            const credential = EmailAuthProvider.credential(user.email, currentPassword);
            await reauthenticateWithCredential(user, credential);

            await verifyBeforeUpdateEmail(user, newEmail);
            return { error: null };
        } catch (error: any) {
            if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
                return { error: new Error('كلمة المرور الحالية غير صحيحة') };
            }
            if (error.code === 'auth/email-already-in-use') {
                return { error: new Error('هذا البريد الإلكتروني مستخدم بالفعل') };
            }
            if (error.code === 'auth/too-many-requests') {
                return { error: new Error('تم تجاوز عدد المحاولات المسموح بها. حاول لاحقاً') };
            }
            return { error: error instanceof Error ? error : new Error(String(error)) };
        }
    };

    const value: AuthContextType = useMemo(() => ({
        user,
        profile,
        session,
        isLoading,
        isAuthenticated: !!user, // Adjusted to just user check as profile might load slightly later? Or keep !!user && !!profile
        signUp,
        signIn,
        signOut,
        updateProfile,
        completeOnboarding,
        createTeacherAccount,
        sendPasswordReset,
        changeRecoveryEmail,
    }), [user, profile, session, isLoading]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export default AuthContext;
