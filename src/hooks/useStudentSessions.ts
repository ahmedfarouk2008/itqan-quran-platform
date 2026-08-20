import { useState, useEffect, useCallback } from 'react';
import { db, Session } from '../lib/firebase';
import { collection, query, where, limit, getDocs } from 'firebase/firestore';

const STUDENT_SESSIONS_QUERY_LIMIT = 300;

// ==============================================
// Student Sessions Hook - جلسات طالب واحد (لأي دور يعرض تفاصيله)
// ==============================================
// Unlike `useSessions` (scoped to the signed-in user's own uid), this fetches
// one specific student's sessions regardless of who's viewing — used by
// StudentProgressCard, which teacher/admin/the student themselves all render.
interface UseStudentSessionsReturn {
    sessions: Session[];
    isLoading: boolean;
    refresh: () => Promise<void>;
}

export const useStudentSessions = (studentId: string | null): UseStudentSessionsReturn => {
    const [sessions, setSessions] = useState<Session[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchSessions = useCallback(async () => {
        if (!studentId) {
            setSessions([]);
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            const q = query(
                collection(db, 'sessions'),
                where('student_id', '==', studentId),
                limit(STUDENT_SESSIONS_QUERY_LIMIT)
            );
            const snapshot = await getDocs(q);
            const data: Session[] = [];
            snapshot.forEach((docSnap) => data.push({ ...docSnap.data(), id: docSnap.id } as Session));
            setSessions(data);
        } catch (err) {
            console.error('Error fetching student sessions:', err);
        } finally {
            setIsLoading(false);
        }
    }, [studentId]);

    useEffect(() => {
        fetchSessions();
    }, [fetchSessions]);

    return { sessions, isLoading, refresh: fetchSessions };
};
