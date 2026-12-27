import { useEffect, useRef } from 'react';
import { db, Profile, Session } from '../lib/firebase';
import { collection, getDocs, query, where, updateDoc, doc } from 'firebase/firestore';
import { computeQuotaUsage } from '../utils/subscriptionQuota';
import { notificationService } from '../services/notificationService';

// ==============================================
// Quota Watcher - يكتشف انتهاء جلسات الشهر ويبلّغ الثلاثة أطراف
// ==============================================
// There's no Cloud Functions / cron here (no Blaze plan), so this check runs
// client-side whenever an admin opens the app (see AdminQuotaWatcher) — the first
// admin to open it after a student crosses their monthly quota is the one whose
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

                    const title = 'انتهاء جلسات الشهر';
                    const adminMessage = `انتهت جلسات هذا الشهر لدى الطالب ${student.name} (${usage.used}/${usage.quota}). محتاج تأكيد الدفع والتجديد.`;

                    await notificationService.createNotification(
                        student.id,
                        'session_reminder',
                        'انتهت جلساتك لهذا الشهر',
                        'تم استخدام كل جلسات باقتك لهذا الشهر — تواصل مع الإدارة لتأكيد الدفع والتجديد.',
                        '/app/sessions'
                    );

                    if (student.teacher_id) {
                        await notificationService.createNotification(student.teacher_id, 'session_reminder', title, adminMessage, '/app/students');
                    }

                    for (const adminId of adminIds) {
                        await notificationService.createNotification(adminId, 'session_reminder', title, adminMessage, '/app/admin-students');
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
