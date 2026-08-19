import { useState, useEffect, useCallback } from 'react';
import { db, Session } from '../lib/firebase';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';

const ALL_SESSIONS_QUERY_LIMIT = 1000;

// ==============================================
// All Sessions Hook - كل الحصص عبر كل المعلمين (أدمن فقط)
// ==============================================
// `useSessions` hard-scopes its query to the signed-in user's own uid, so it
// can't be reused for a cross-teacher admin view — this fetches every session
// document instead. Admin-only by convention (only rendered on admin routes);
// Firestore rules already allow any authenticated read, same as every other
// collection in this project.
interface UseAllSessionsReturn {
    sessions: Session[];
    isLoading: boolean;
    error: Error | null;
    refresh: () => Promise<void>;
}

export const useAllSessions = (): UseAllSessionsReturn => {
    const { profile } = useAuth();
    const [sessions, setSessions] = useState<Session[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    const fetchSessions = useCallback(async () => {
        if (profile?.role !== 'admin') {
            setSessions([]);
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const q = query(
                collection(db, 'sessions'),
                orderBy('scheduled_at', 'desc'),
                limit(ALL_SESSIONS_QUERY_LIMIT)
            );

            const querySnapshot = await getDocs(q);
            const sessionsData: Session[] = [];
            querySnapshot.forEach((doc) => {
                sessionsData.push({ ...doc.data(), id: doc.id } as Session);
            });

            setSessions(sessionsData);
        } catch (err) {
            setError(err as Error);
            console.error('Error fetching all sessions:', err);
        } finally {
            setIsLoading(false);
        }
    }, [profile]);

    useEffect(() => {
        fetchSessions();
    }, [fetchSessions]);

    return {
        sessions,
        isLoading,
        error,
        refresh: fetchSessions,
    };
};
