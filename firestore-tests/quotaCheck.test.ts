import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteApp, getApps, initializeApp } from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';
import { runQuotaCheck } from '../server/quotaCheck';
import { GET } from '../api/quota-check';

let db: Firestore;
const NOW = new Date('2026-03-20T12:00:00Z');

const addStudent = (id: string, extra = {}) => db.doc(`users/${id}`).set({
    id, role: 'student', name: id, teacher_id: 'huda', subscription: { plan: 'plan_4' },
    subscription_status: 'active', subscription_renewed_at: null, ...extra,
});
const addSessions = async (student: string, dates: string[], status = 'مكتملة') => {
    for (const d of dates) await db.collection('sessions').add({ student_id: student, status, scheduled_at: new Date(d).toISOString() });
};
const alerts = async () => (await db.collection('notifications').get()).docs.map((d) => d.data());
const status = async (id: string) => (await db.doc(`users/${id}`).get()).get('subscription_status');
const FOUR = ['2026-03-02T10:00Z', '2026-03-05T10:00Z', '2026-03-09T10:00Z', '2026-03-12T10:00Z'];

beforeAll(() => {
    if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with npm run test:rules (emulator only)');
    db = getFirestore(initializeApp({ projectId: 'demo-itqan' }));
});
afterAll(async () => {
    await Promise.all(getApps().map((app) => deleteApp(app)));
});
beforeEach(async () => {
    vi.unstubAllEnvs();
    await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-itqan/databases/(default)/documents`, { method: 'DELETE' });
    await db.doc('users/admin1').set({ role: 'admin' });
    await db.doc('users/admin2').set({ role: 'admin' });
});

describe('runQuotaCheck', () => {
    it('alerts the student, teacher, and every admin once', async () => {
        await addStudent('sara');
        await addSessions('sara', FOUR);

        expect(await runQuotaCheck(db, NOW)).toEqual({ checked: 1, alerted: 1 });
        expect(await status('sara')).toBe('awaiting_renewal');
        const sent = await alerts();
        expect(sent.map((a) => a.userId).sort()).toEqual(['admin1', 'admin2', 'huda', 'sara']);
        expect(sent[0]).toMatchObject({ type: 'session_reminder', isRead: false, createdAt: NOW.toISOString() });

        expect((await runQuotaCheck(db, NOW)).alerted).toBe(0);
        expect(await alerts()).toHaveLength(4);
    });

    it('does not double-send when two runs overlap', async () => {
        await addStudent('sara');
        await addSessions('sara', FOUR);
        await Promise.all([runQuotaCheck(db, NOW), runQuotaCheck(db, NOW)]);
        expect(await alerts()).toHaveLength(4);
    });

    it('ignores students under quota, without a package, already waiting, or just renewed', async () => {
        await addStudent('under');
        await addSessions('under', FOUR.slice(1));
        await addSessions('under', ['2026-03-13T10:00Z'], 'ملغاة');
        await addSessions('under', ['2026-03-25T10:00Z'], 'مؤكدة');
        await addStudent('nopackage', { subscription: null });
        await addSessions('nopackage', FOUR);
        await addStudent('waiting', { subscription_status: 'awaiting_renewal' });
        await addSessions('waiting', FOUR);
        await addStudent('renewed', { subscription_renewed_at: '2026-03-13T10:00:00.000Z' });
        await addSessions('renewed', FOUR);

        expect((await runQuotaCheck(db, NOW)).alerted).toBe(0);
        expect(await alerts()).toHaveLength(0);
    });

    it('uses the month in Egypt, not UTC', async () => {
        // 23:00 UTC on 28 Feb is already 1 March in Cairo.
        await addStudent('sara');
        await addSessions('sara', ['2026-02-28T23:00Z', ...FOUR.slice(1)]);
        expect((await runQuotaCheck(db, NOW)).alerted).toBe(1);
    });

    it('catches a quota that ran out on the last evening of the month', async () => {
        await addStudent('sara');
        await addSessions('sara', [...FOUR.slice(1), '2026-03-31T20:00Z']);
        expect((await runQuotaCheck(db, new Date('2026-04-01T01:00Z'))).alerted).toBe(1);
    });

    it('does not alert again on the 1st for a month already renewed', async () => {
        await addStudent('sara', { subscription_renewed_at: '2026-03-31T21:30:00.000Z' });
        await addSessions('sara', [...FOUR.slice(1), '2026-03-31T20:00Z']);
        expect((await runQuotaCheck(db, new Date('2026-04-01T01:00Z'))).alerted).toBe(0);
    });
});

describe('GET /api/quota-check', () => {
    const call = (authorization?: string) =>
        GET(new Request('https://x/api/quota-check', { headers: authorization ? { authorization } : {} }));

    it('rejects callers without the secret, and everyone when no secret is set', async () => {
        vi.stubEnv('CRON_SECRET', '');
        expect((await call('Bearer ')).status).toBe(401);
        expect((await call('Bearer undefined')).status).toBe(401);
        vi.stubEnv('CRON_SECRET', 'test-secret');
        expect((await call()).status).toBe(401);
        expect((await call('Bearer wrong')).status).toBe(401);
    });

    it('runs the check for the scheduler', async () => {
        vi.stubEnv('CRON_SECRET', 'test-secret');
        const response = await call('Bearer test-secret');
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ checked: 0, alerted: 0 });
    });
});
