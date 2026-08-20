import { useState, useEffect, useCallback } from 'react';
import { db, Session } from '../lib/firebase';
import { collection, query, where, orderBy, limit, getDocs, addDoc, updateDoc, deleteDoc, doc, onSnapshot } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { notificationService } from '../services/notificationService';

const SESSIONS_QUERY_LIMIT = 300;

// ==============================================
// Sessions Hook - إدارة الجلسات
// ==============================================

interface UseSessionsReturn {
    sessions: Session[];
    upcomingSessions: Session[];
    pastSessions: Session[];
    isLoading: boolean;
    error: Error | null;
    createSession: (data: CreateSessionData) => Promise<{ error: Error | null }>;
    updateSession: (id: string, updates: Partial<Session>) => Promise<{ error: Error | null }>;
    cancelSession: (id: string) => Promise<{ error: Error | null }>;
    deleteSession: (id: string) => Promise<{ error: Error | null }>;
    refresh: () => Promise<void>;
}

interface CreateSessionData {
    teacher_id?: string; // Optional if creator is teacher
    student_id?: string; // Optional if creator is student
    type: 'حفظ' | 'تجويد' | 'تفسير';
    duration: number;
    scheduled_at: string;
    notes?: string;
    meeting_link?: string;
}

export const useSessions = (): UseSessionsReturn => {
    const { user, profile } = useAuth();
    const [sessions, setSessions] = useState<Session[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    const fetchSessions = useCallback(async () => {
        if (!user) {
            setSessions([]);
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const isTeacher = profile?.role === 'teacher';
            const column = isTeacher ? 'teacher_id' : 'student_id';

            const q = query(
                collection(db, 'sessions'),
                where(column, '==', user.uid),
                orderBy('scheduled_at', 'asc'),
                limit(SESSIONS_QUERY_LIMIT)
            );

            const querySnapshot = await getDocs(q);
            const sessionsData: Session[] = [];
            querySnapshot.forEach((doc) => {
                sessionsData.push({ ...doc.data(), id: doc.id } as Session);
            });

            setSessions(sessionsData);
        } catch (err) {
            setError(err as Error);
            console.error('Error fetching sessions:', err);
        } finally {
            setIsLoading(false);
        }
    }, [user, profile]);

    useEffect(() => {
        fetchSessions();
    }, [fetchSessions]);

    // Subscribe to real-time updates
    useEffect(() => {
        if (!user || !profile) return;

        const isTeacher = profile.role === 'teacher';
        const column = isTeacher ? 'teacher_id' : 'student_id';

        const q = query(
            collection(db, 'sessions'),
            where(column, '==', user.uid),
            limit(SESSIONS_QUERY_LIMIT)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            // Re-fetching full list or merging changes. 
            // To simplify and ensure ordering, we can just re-fetch or map changes.
            // Mapping changes properly:
            const changes = snapshot.docChanges();
            if (changes.length > 0) {
                fetchSessions();
            }
        });

        return () => {
            unsubscribe();
        };
    }, [user, profile, fetchSessions]);

    const upcomingSessions = sessions.filter(
        s => new Date(s.scheduled_at) > new Date() && s.status !== 'ملغاة' && s.status !== 'مكتملة'
    );

    const pastSessions = sessions.filter(
        s => new Date(s.scheduled_at) <= new Date() || s.status === 'مكتملة'
    );

    const createSession = async (data: CreateSessionData): Promise<{ error: Error | null }> => {
        if (!user || !profile) {
            return { error: new Error('User not authenticated') };
        }

        // Scheduling is the teacher's (or admin's, on a teacher's behalf) call
        // only — a student can no longer request a session themselves, so this
        // guard holds even if some other caller tries to invoke it on a student's
        // behalf.
        const isAdmin = profile.role === 'admin';
        if (profile.role !== 'teacher' && !isAdmin) {
            return { error: new Error('جدولة الجلسات متاحة للمعلم أو الأدمن فقط') };
        }
        if (isAdmin && !data.teacher_id) {
            return { error: new Error('اختر المعلم المسؤول عن الجلسة') };
        }

        try {
            const sessionData = {
                ...data,
                student_id: data.student_id,
                teacher_id: isAdmin ? data.teacher_id : user.uid,
                created_at: new Date().toISOString(),
                status: 'مؤكدة',
                summary: null,
                booked_by: isAdmin ? 'admin' as const : 'teacher' as const,
            };

            // Validate requirements
            if (!sessionData.student_id || !sessionData.teacher_id) {
                return { error: new Error('Missing student or teacher ID') };
            }

            await addDoc(collection(db, 'sessions'), sessionData);

            // Create Notification(s)
            try {
                const dateLabel = new Date(data.scheduled_at).toLocaleDateString('ar-EG');
                const type = 'session_request';
                if (isAdmin) {
                    // Both the teacher and the student need to know this was
                    // scheduled by the admin, not something they arranged themselves.
                    await notificationService.createNotification(
                        sessionData.student_id,
                        type,
                        'تم جدولة جلسة جديدة',
                        `قام الأدمن بجدولة جلسة جديدة لك موعدها ${dateLabel}`,
                        '/student/sessions'
                    );
                    await notificationService.createNotification(
                        sessionData.teacher_id,
                        type,
                        'تم جدولة جلسة جديدة',
                        `قام الأدمن بجدولة جلسة جديدة لك موعدها ${dateLabel}`,
                        '/teacher/sessions'
                    );
                } else {
                    await notificationService.createNotification(
                        sessionData.student_id,
                        type,
                        'تم جدولة جلسة جديدة',
                        `قام المعلم بجدولة جلسة جديدة معك موعدها ${dateLabel}`,
                        '/student/sessions'
                    );
                }
            } catch (notifErr) {
                console.error('Failed to send notification for session:', notifErr);
            }

            await fetchSessions();
            return { error: null };
        } catch (err) {
            return { error: err as Error };
        }
    };

    const updateSession = async (id: string, updates: Partial<Session>): Promise<{ error: Error | null }> => {
        try {
            const docRef = doc(db, 'sessions', id);
            await updateDoc(docRef, updates);

            await fetchSessions();
            return { error: null };
        } catch (err) {
            return { error: err as Error };
        }
    };

    const cancelSession = async (id: string): Promise<{ error: Error | null }> => {
        return updateSession(id, { status: 'ملغاة' });
    };

    const deleteSession = async (id: string): Promise<{ error: Error | null }> => {
        try {
            await deleteDoc(doc(db, 'sessions', id));
            await fetchSessions();
            return { error: null };
        } catch (err) {
            return { error: err as Error };
        }
    };

    return {
        sessions,
        upcomingSessions,
        pastSessions,
        isLoading,
        error,
        createSession,
        updateSession,
        cancelSession,
        deleteSession,
        refresh: fetchSessions,
    };
};
