import { useState, useEffect, useCallback } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, limit, getDocs, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';

const ATTENDANCE_QUERY_LIMIT = 400;

// ==============================================
// Attendance Hook - سجل حضور الطالب اليومي
// ==============================================
export type AttendanceStatus = 'present' | 'late' | 'absent';

export interface AttendanceRecord {
    student_id: string;
    marked_by: string;
    date: string; // 'YYYY-MM-DD'
    status: AttendanceStatus;
    created_at: string;
}

interface UseAttendanceReturn {
    // Keyed by 'YYYY-MM-DD' for O(1) lookup while rendering a calendar grid.
    recordsByDate: Record<string, AttendanceStatus>;
    isLoading: boolean;
    error: Error | null;
    markAttendance: (date: string, status: AttendanceStatus) => Promise<{ error: Error | null }>;
    // Removes any record for that day entirely — used when a teacher clicks
    // through the present/late/absent cycle a 4th time to undo a mis-click.
    clearAttendance: (date: string) => Promise<{ error: Error | null }>;
    refresh: () => Promise<void>;
}

// One doc per student per day (deterministic id) so re-marking a day overwrites
// instead of accumulating duplicate records.
const attendanceDocId = (studentId: string, date: string) => `${studentId}_${date}`;

export const useAttendance = (studentId: string | null): UseAttendanceReturn => {
    const { user } = useAuth();
    const [recordsByDate, setRecordsByDate] = useState<Record<string, AttendanceStatus>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    const fetchRecords = useCallback(async () => {
        if (!studentId) {
            setRecordsByDate({});
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            // No orderBy here deliberately — combining it with the equality filter
            // would need a composite Firestore index deployed separately. Sorting
            // by date only matters for a calendar grid, which is done client-side.
            const q = query(
                collection(db, 'attendance_records'),
                where('student_id', '==', studentId),
                limit(ATTENDANCE_QUERY_LIMIT)
            );

            const snapshot = await getDocs(q);
            const map: Record<string, AttendanceStatus> = {};
            snapshot.forEach((docSnap) => {
                const data = docSnap.data() as AttendanceRecord;
                map[data.date] = data.status;
            });

            setRecordsByDate(map);
        } catch (err) {
            setError(err as Error);
            console.error('Error fetching attendance records:', err);
        } finally {
            setIsLoading(false);
        }
    }, [studentId]);

    useEffect(() => {
        fetchRecords();
    }, [fetchRecords]);

    const markAttendance = async (date: string, status: AttendanceStatus): Promise<{ error: Error | null }> => {
        if (!studentId || !user) {
            return { error: new Error('Missing student or authenticated user') };
        }

        const previous = { ...recordsByDate };
        setRecordsByDate((prev) => ({ ...prev, [date]: status }));

        try {
            const record: AttendanceRecord = {
                student_id: studentId,
                marked_by: user.uid,
                date,
                status,
                created_at: new Date().toISOString(),
            };
            await setDoc(doc(db, 'attendance_records', attendanceDocId(studentId, date)), record);
            return { error: null };
        } catch (err) {
            setRecordsByDate(previous);
            return { error: err as Error };
        }
    };

    const clearAttendance = async (date: string): Promise<{ error: Error | null }> => {
        if (!studentId) {
            return { error: new Error('Missing student') };
        }

        const previous = { ...recordsByDate };
        setRecordsByDate((prev) => {
            const next = { ...prev };
            delete next[date];
            return next;
        });

        try {
            await deleteDoc(doc(db, 'attendance_records', attendanceDocId(studentId, date)));
            return { error: null };
        } catch (err) {
            setRecordsByDate(previous);
            return { error: err as Error };
        }
    };

    return {
        recordsByDate,
        isLoading,
        error,
        markAttendance,
        clearAttendance,
        refresh: fetchRecords,
    };
};
