import { useState, useEffect, useCallback } from 'react';
import { db } from '../lib/firebase';
import { collection, query, where, limit, getDocs, addDoc, updateDoc, deleteDoc, doc, onSnapshot } from 'firebase/firestore';

const FOLLOW_UP_RECORDS_QUERY_LIMIT = 300;
import { useAuth } from '../contexts/AuthContext';
import { FollowUpRecord } from '../components/Homework/FollowUpTable';
import { notificationService } from '../services/notificationService';

// ==============================================
// FollowUpRecords Hook - إدارة سجلات المتابعة
// ==============================================

interface UseFollowUpRecordsReturn {
    records: FollowUpRecord[];
    isLoading: boolean;
    error: Error | null;
    addRecord: (record: Omit<FollowUpRecord, 'id'>) => Promise<{ error: Error | null }>;
    updateRecord: (id: string, updates: Partial<FollowUpRecord>) => Promise<{ error: Error | null }>;
    deleteRecord: (id: string) => Promise<{ error: Error | null }>;
    refresh: () => Promise<void>;
}

export const useFollowUpRecords = (studentId: string | null): UseFollowUpRecordsReturn => {
    const { user } = useAuth();
    const [records, setRecords] = useState<FollowUpRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    const fetchRecords = useCallback(async () => {
        if (!studentId || !user) {
            setRecords([]);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const q = query(
                collection(db, 'follow_up_records'),
                where('student_id', '==', studentId),
                limit(FOLLOW_UP_RECORDS_QUERY_LIMIT)
            );

            const querySnapshot = await getDocs(q);
            const recordsData: FollowUpRecord[] = [];
            querySnapshot.forEach((doc) => {
                recordsData.push({ ...doc.data(), id: doc.id } as FollowUpRecord);
            });

            // Client-side sort
            recordsData.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

            setRecords(recordsData);
        } catch (err) {
            console.error('Error fetching follow-up records:', err);
            setError(err as Error);
        } finally {
            setIsLoading(false);
        }
    }, [studentId, user]);

    // Initial fetch and Real-time subscription
    useEffect(() => {
        if (!studentId || !user) {
            setRecords([]);
            return;
        }

        setIsLoading(true);

        const q = query(
            collection(db, 'follow_up_records'),
            where('student_id', '==', studentId),
            limit(FOLLOW_UP_RECORDS_QUERY_LIMIT)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const recordsData: FollowUpRecord[] = [];
            snapshot.forEach((doc) => {
                recordsData.push({ ...doc.data(), id: doc.id } as FollowUpRecord);
            });
            // Client-side sort
            recordsData.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

            setRecords(recordsData);
            setIsLoading(false);
        }, (err) => {
            console.error("Error in follow-up records subscription:", err);
            setError(err);
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, [studentId, user]);

    const addRecord = async (recordData: Omit<FollowUpRecord, 'id'>) => {
        if (!user || !studentId) return { error: new Error('Missing user or student ID') };

        try {
            await addDoc(collection(db, 'follow_up_records'), {
                ...recordData,
                student_id: studentId,
                teacher_id: user.uid,
                created_at: new Date().toISOString()
            });

            // Send notification to student
            try {
                await notificationService.createNotification(
                    studentId,
                    'homework_reviewed', // Using existing type or adding new one
                    'سجل متابعة جديد',
                    `قام المعلم بإضافة سجل متابعة جديد ليوم ${recordData.day}`,
                    '/student/homework' // Correct link to where records are shown
                );
            } catch (notifErr) {
                console.error('Failed to send notification for record:', notifErr);
            }

            return { error: null };
        } catch (err) {
            console.error('Error adding record:', err);
            return { error: err as Error };
        }
    };

    const updateRecord = async (id: string, updates: Partial<FollowUpRecord>) => {
        try {
            const recordRef = doc(db, 'follow_up_records', id);
            await updateDoc(recordRef, updates);
            return { error: null };
        } catch (err) {
            console.error('Error updating record:', err);
            return { error: err as Error };
        }
    };

    const deleteRecord = async (id: string) => {
        try {
            await deleteDoc(doc(db, 'follow_up_records', id));
            return { error: null };
        } catch (err) {
            console.error('Error deleting record:', err);
            return { error: err as Error };
        }
    };

    return {
        records,
        isLoading,
        error,
        addRecord,
        updateRecord,
        deleteRecord,
        refresh: fetchRecords
    };
};
