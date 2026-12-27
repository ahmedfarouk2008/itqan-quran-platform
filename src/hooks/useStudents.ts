import { useState, useEffect, useCallback } from 'react';
import { db, Profile } from '../lib/firebase';
import { collection, query, where, limit, getDocs, updateDoc, deleteDoc, doc } from 'firebase/firestore';

const STUDENTS_QUERY_LIMIT = 300;
import { useAuth } from '../contexts/AuthContext';
import { removeAccountLookups } from '../services/accountLookup';

// ==============================================
// Students Hook - جلب طلاب المعلمة
// ==============================================

interface UseStudentsReturn {
    students: Profile[];
    isLoading: boolean;
    error: Error | null;
    refresh: () => Promise<void>;
    updateStudent: (studentId: string, updates: Partial<Profile>) => Promise<{ error: Error | null }>;
    deleteStudent: (studentId: string) => Promise<{ error: Error | null }>;
}

export const useStudents = (): UseStudentsReturn => {
    const { user, profile } = useAuth();
    const [students, setStudents] = useState<Profile[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    const fetchStudents = useCallback(async () => {
        const isTeacher = profile?.role === 'teacher';
        const isAdmin = profile?.role === 'admin';

        if (!user || (!isTeacher && !isAdmin)) {
            setStudents([]);
            setIsLoading(false);
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            // Admins see every student; teachers only see students assigned to them.
            const studentsQuery = isAdmin
                ? query(
                    collection(db, 'users'),
                    where('role', '==', 'student'),
                    limit(STUDENTS_QUERY_LIMIT)
                )
                : query(
                    collection(db, 'users'),
                    where('role', '==', 'student'),
                    where('teacher_id', '==', user.uid),
                    limit(STUDENTS_QUERY_LIMIT)
                );

            const studentsSnapshot = await getDocs(studentsQuery);
            const studentsData: Profile[] = [];
            studentsSnapshot.forEach((doc) => {
                studentsData.push({ ...doc.data(), id: doc.id } as Profile);
            });

            setStudents(studentsData);
        } catch (err) {
            setError(err as Error);
            console.error('Error fetching students:', err);
        } finally {
            setIsLoading(false);
        }
    }, [user, profile]);

    useEffect(() => {
        fetchStudents();
    }, [fetchStudents]);

    const updateStudent = async (studentId: string, updates: Partial<Profile>): Promise<{ error: Error | null }> => {
        // 1. Optimistic Update: Update local state immediately
        const previousStudents = [...students];
        setStudents((prev) =>
            prev.map((student) =>
                student.id === studentId ? { ...student, ...updates } : student
            )
        );

        try {
            // 2. Perform the actual update in Firestore
            const studentRef = doc(db, 'users', studentId);
            await updateDoc(studentRef, updates);

            // We don't await fetchStudents() here to keep the UI snappy.
            // The local state is already correct/consistent with what we sent.
            return { error: null };
        } catch (err) {
            // 3. Rollback on error
            console.error('Error updating student: Reverting optimistic update', err);
            setStudents(previousStudents);
            return { error: err as Error };
        }
    };

    const deleteStudent = async (studentId: string): Promise<{ error: Error | null }> => {
        // 1. Optimistic Update
        const previousStudents = [...students];
        setStudents((prev) => prev.filter((s) => s.id !== studentId));

        try {
            // 2. Perform deletion
            const studentRef = doc(db, 'users', studentId);
            await deleteDoc(studentRef);
            await removeAccountLookups(previousStudents.find((s) => s.id === studentId));
            return { error: null };
        } catch (err) {
            // 3. Rollback
            console.error('Error deleting student:', err);
            setStudents(previousStudents);
            return { error: err as Error };
        }
    };

    return {
        students,
        isLoading,
        error,
        refresh: fetchStudents,
        updateStudent,
        deleteStudent,
    };
};
