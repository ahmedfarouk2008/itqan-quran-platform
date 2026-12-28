import { useEffect, useRef } from 'react';
import { db, Profile, Session } from '../lib/firebase';
import { collection, getDocs, query, where, updateDoc, doc } from 'firebase/firestore';
import { computeQuotaUsage } from '../utils/subscriptionQuota';
import { buildQuotaAlerts, QUOTA_ALERT_TYPE } from '../utils/quotaAlerts';
import { notificationService } from '../services/notificationService';

// ==============================================
// Quota Watcher - يكتشف انتهاء جلسات الشهر ويبلّغ الثلاثة أطراف
// ==============================================
// The scheduled server check (api/quota-check.ts) is what normally sends these.
// This runs the same check when an admin opens the app (see AdminQuotaWatcher),
// so alerts go out sooner and still work if the schedule is off. Whichever admin
// opens it first after a student crosses their monthly quota is the one whose
// browser fires the update + notifications. `processedRef` just prevents
// re-firing on every re-render within the same check; the real guard
// against repeat notifications across visits is `subscription_status` itself.
export const useQuotaWatcher = (students: Profile[], sessions: Session[], isReady: boolean): void => {
    const processedRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (!isReady || students.length === 0) return;

        let cancelled = false;

        const run = async () => {
            let adminIds: string[] | null = null;

            for (const student of students) {
                if (cancelled) return;
                if (processedRef.current.has(student.id)) continue;
                if (student.subscription_status === 'awaiting_renewal') {
                    processedRef.current.add(student.id);
                    continue;
                }

                const usage = computeQuotaUsage(student, sessions);
                if (!usage || !usage.exceeded) continue;

                processedRef.current.add(student.id);

                try {
                    await updateDoc(doc(db, 'users', student.id), { subscription_status: 'awaiting_renewal' });

                    if (adminIds === null) {
                        const snap = await getDocs(query(collection(db, 'users'), where('role', '==', 'admin')));
                        adminIds = snap.docs.map((d) => d.id);
                    }

                    for (const alert of buildQuotaAlerts(student, usage, adminIds)) {
                        await notificationService.createNotification(alert.userId, QUOTA_ALERT_TYPE, alert.title, alert.message, alert.link);
                    }
                } catch (err) {
                    console.error('Error processing quota watcher for student', student.id, err);
                }
            }
        };

        run();

        return () => {
            cancelled = true;
        };
    }, [students, sessions, isReady]);
};
