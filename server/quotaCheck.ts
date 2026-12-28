import type { Firestore } from 'firebase-admin/firestore';
import type { Profile, Session } from '../src/lib/firebase';
// Vercel runs these files as native ES modules, which need the .js extension.
import { computeQuotaUsage, monthKey } from '../src/utils/subscriptionQuota.js';
import { buildQuotaAlerts, QUOTA_ALERT_TYPE } from '../src/utils/quotaAlerts.js';

// The server runs in UTC; "this month" has to mean the month in Egypt.
export const TIME_ZONE = 'Africa/Cairo';

const DAY_MS = 24 * 60 * 60 * 1000;

// Finds students whose monthly sessions ran out, marks them as awaiting renewal,
// and notifies the student, their teacher, and every admin.
export const runQuotaCheck = async (db: Firestore, now: Date = new Date()): Promise<{ checked: number; alerted: number }> => {
    // Right after a month ends, also settle that month: its last sessions may
    // have finished after the previous run.
    const yesterday = new Date(now.getTime() - DAY_MS);
    const isFirstDay = monthKey(yesterday, TIME_ZONE) !== monthKey(now, TIME_ZONE);
    const checkDates = isFirstDay ? [yesterday, now] : [now];

    const [year, month] = monthKey(checkDates[0], TIME_ZONE).split('-').map(Number);
    // A day early covers the UTC offset; computeQuotaUsage does the exact filtering.
    const from = new Date(Date.UTC(year, month - 1, 1) - DAY_MS).toISOString();

    const [studentsSnap, adminsSnap, sessionsSnap] = await Promise.all([
        db.collection('users').where('role', '==', 'student').get(),
        db.collection('users').where('role', '==', 'admin').select().get(),
        db.collection('sessions').where('scheduled_at', '>=', from).where('scheduled_at', '<=', now.toISOString()).get(),
    ]);
    const adminIds = adminsSnap.docs.map((d) => d.id);
    const sessions = sessionsSnap.docs.map((d) => ({ ...d.data(), id: d.id }) as Session);

    // Sessions are compared against `now`, but counted in the month of `date`.
    const exceededUsage = (student: Profile) => checkDates
        .map((date) => computeQuotaUsage(student, sessions, now, { timeZone: TIME_ZONE, month: monthKey(date, TIME_ZONE) }))
        .find((usage) => usage?.exceeded);

    let alerted = 0;
    let failed = 0;
    for (const studentDoc of studentsSnap.docs) {
        const candidate = { ...studentDoc.data(), id: studentDoc.id } as Profile;
        if (candidate.subscription_status === 'awaiting_renewal' || !exceededUsage(candidate)) continue;

        try {
            // Re-read inside a transaction so an admin's browser, a renewal, or a
            // duplicate run at the same moment can't cause a second round of alerts.
            const sent = await db.runTransaction(async (tx) => {
                const snap = await tx.get(studentDoc.ref);
                if (!snap.exists) return false;
                const student = { ...snap.data(), id: snap.id } as Profile;
                const usage = exceededUsage(student);
                if (student.subscription_status === 'awaiting_renewal' || !usage) return false;

                tx.update(studentDoc.ref, { subscription_status: 'awaiting_renewal' });
                for (const alert of buildQuotaAlerts(student, usage, adminIds)) {
                    tx.create(db.collection('notifications').doc(), {
                        ...alert,
                        type: QUOTA_ALERT_TYPE,
                        isRead: false,
                        createdAt: now.toISOString(),
                    });
                }
                return true;
            });
            if (sent) alerted += 1;
        } catch (err) {
            failed += 1;
            console.error('Quota check failed for student', studentDoc.id, err);
        }
    }

    // Surface partial failures as a failed run; the next one retries them.
    if (failed > 0) throw new Error(`Quota check failed for ${failed} student(s)`);
    return { checked: studentsSnap.size, alerted };
};
