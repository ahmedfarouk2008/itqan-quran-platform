import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';

// Fetches a single teacher's name. Students can't list all teachers (that would
// expose every teacher's phone and email), only look one up by id.
export const useTeacherName = (teacherId: string | null | undefined): string | null => {
    const [name, setName] = useState<string | null>(null);

    useEffect(() => {
        setName(null);
        if (!teacherId) return;

        let cancelled = false;
        getDoc(doc(db, 'users', teacherId))
            .then((snap) => {
                if (!cancelled && snap.exists()) setName(snap.data().name);
            })
            .catch((err) => console.error('Error fetching teacher name:', err));

        return () => {
            cancelled = true;
        };
    }, [teacherId]);

    return name;
};
