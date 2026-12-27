import React, { useEffect, useState } from 'react';
import { useAllSessions, useQuotaWatcher, useStudents } from '../../hooks';

const RECHECK_AFTER_MS = 60 * 60 * 1000;

const QuotaCheck: React.FC = () => {
    const { students, isLoading: studentsLoading } = useStudents();
    const { sessions, isLoading: sessionsLoading } = useAllSessions();
    useQuotaWatcher(students, sessions, !studentsLoading && !sessionsLoading);
    return null;
};

// Mounted once in the app shell for admins, so quota alerts go out whichever
// page they open. Checks on load, then again when the admin comes back to a tab
// that was last checked over an hour ago (each check re-reads all sessions, so
// it isn't run on every navigation). Remounting gives it fresh data.
const AdminQuotaWatcher: React.FC = () => {
    const [checkedAt, setCheckedAt] = useState(() => Date.now());

    useEffect(() => {
        const recheckIfStale = () => {
            if (document.visibilityState !== 'visible') return;
            setCheckedAt((last) => (Date.now() - last >= RECHECK_AFTER_MS ? Date.now() : last));
        };
        document.addEventListener('visibilitychange', recheckIfStale);
        return () => document.removeEventListener('visibilitychange', recheckIfStale);
    }, []);

    return <QuotaCheck key={checkedAt} />;
};

export default AdminQuotaWatcher;
