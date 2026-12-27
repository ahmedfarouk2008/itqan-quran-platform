import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
    addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, setDoc, updateDoc, where,
} from 'firebase/firestore';

let env: RulesTestEnvironment;

const profile = (id: string, role: string, extra = {}) => ({
    id, role, name: id, username: id, email: `${id}@itqan.local`, phone: `phone-${id}`, status: 'active',
    teacher_id: null, subscription: null, pending_package_change: null, subscription_status: null,
    subscription_renewed_at: null, awards: null, teacher_notes: null, rating: null, ...extra,
});
const session = (extra = {}) => ({
    student_id: 'sara', teacher_id: 'huda', type: 'حفظ', status: 'مؤكدة', duration: 60,
    scheduled_at: '2026-01-01T10:00:00.000Z', booked_by: 'teacher', ...extra,
});
const attendance = (student: string, by: string) => ({ student_id: student, marked_by: by, date: '2026-01-01', status: 'present' });
const notification = (userId: string) => ({ userId, title: 't', message: 'm', isRead: false });

const as = (uid: string, email = `${uid}@itqan.local`) => env.authenticatedContext(uid, { email }).firestore();
const anon = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
    env = await initializeTestEnvironment({
        projectId: 'demo-itqan',
        firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    });
});
afterAll(() => env.cleanup());

beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        const users = [
            profile('admin', 'admin'),
            profile('huda', 'teacher'),
            profile('omar', 'teacher'),
            profile('off', 'teacher', { status: 'inactive' }),
            profile('sara', 'student', { teacher_id: 'huda' }),
            profile('ali', 'student', { teacher_id: 'omar' }),
            profile('offkid', 'student', { teacher_id: 'off' }),
        ];
        for (const u of users) {
            await setDoc(doc(db, 'users', u.id), u);
            await setDoc(doc(db, 'username_lookup', u.id), { email: u.email });
            await setDoc(doc(db, 'phone_lookup', u.phone), { email: u.email });
        }
        await setDoc(doc(db, 'sessions/s1'), session());
        await setDoc(doc(db, 'sessions/cancelled'), session({ status: 'ملغاة' }));
        await setDoc(doc(db, 'sessions/s2'), session({ student_id: 'ali', teacher_id: 'omar' }));
        await setDoc(doc(db, 'attendance_records/sara_2026-01-01'), attendance('sara', 'huda'));
        await setDoc(doc(db, 'follow_up_records/f1'), { student_id: 'sara', teacher_id: 'huda', notes: 'n' });
        await setDoc(doc(db, 'notifications/n1'), notification('sara'));
    });
});

describe('signed out', () => {
    it('can resolve a login lookup but not list or read anything else', async () => {
        await assertSucceeds(getDoc(doc(anon(), 'phone_lookup/phone-sara')));
        await assertSucceeds(getDoc(doc(anon(), 'username_lookup/nobody')));
        await assertFails(getDocs(collection(anon(), 'phone_lookup')));
        await assertFails(getDoc(doc(anon(), 'users/huda')));
        await assertFails(getDocs(collection(anon(), 'sessions')));
        await assertFails(setDoc(doc(anon(), 'phone_lookup/x'), { email: 'x@x.com' }));
    });
});

describe('signup', () => {
    it('creates a student profile with its lookups', async () => {
        const db = as('new');
        await assertSucceeds(getDoc(doc(db, 'users/new')));
        await assertSucceeds(setDoc(doc(db, 'users/new'), profile('new', 'student')));
        await assertSucceeds(setDoc(doc(db, 'phone_lookup/phone-new'), { email: 'new@itqan.local' }));
        await assertSucceeds(setDoc(doc(db, 'username_lookup/new'), { email: 'new@itqan.local' }));
    });

    it('cannot self-assign a role, teacher, package, or someone else\'s email', async () => {
        const ref = doc(as('new'), 'users/new');
        await assertFails(setDoc(ref, profile('new', 'admin')));
        await assertFails(setDoc(ref, profile('new', 'teacher')));
        await assertFails(setDoc(ref, profile('new', 'student', { teacher_id: 'huda' })));
        await assertFails(setDoc(ref, profile('new', 'student', { subscription: { plan: 'plan_8' } })));
        await assertFails(setDoc(ref, profile('new', 'student', { email: 'sara@itqan.local' })));
        await assertFails(setDoc(doc(as('new'), 'users/other'), profile('other', 'student')));
    });
});

describe('login lookups', () => {
    it('cannot be hijacked, even by claiming the same phone', async () => {
        const db = as('ali');
        await assertFails(setDoc(doc(db, 'username_lookup/sara'), { email: 'ali@itqan.local' }));
        await assertSucceeds(updateDoc(doc(db, 'users/ali'), { phone: 'phone-sara' }));
        await assertFails(setDoc(doc(db, 'phone_lookup/phone-sara'), { email: 'ali@itqan.local' }));
        await assertFails(deleteDoc(doc(db, 'phone_lookup/phone-sara')));
    });

    it('lets a user change their own phone', async () => {
        const db = as('sara');
        await assertSucceeds(updateDoc(doc(db, 'users/sara'), { phone: '0109' }));
        await assertSucceeds(setDoc(doc(db, 'phone_lookup/0109'), { email: 'sara@itqan.local' }));
        await assertSucceeds(deleteDoc(doc(db, 'phone_lookup/phone-sara')));
    });

    it('follows a confirmed recovery email change', async () => {
        const db = as('sara', 'sara@gmail.com');
        await assertSucceeds(setDoc(doc(db, 'username_lookup/sara'), { email: 'sara@gmail.com' }));
        await assertSucceeds(setDoc(doc(db, 'phone_lookup/phone-sara'), { email: 'sara@gmail.com' }));
        await assertSucceeds(updateDoc(doc(db, 'users/sara'), { email: 'sara@gmail.com' }));
        await assertFails(updateDoc(doc(db, 'users/sara'), { email: 'ali@itqan.local' }));
    });
});

describe('student', () => {
    it('edits only their own basic details', async () => {
        const ref = doc(as('sara'), 'users/sara');
        await assertSucceeds(updateDoc(ref, { name: 'Sara', phone: '010', avatar_url: 'x' }));
        await assertSucceeds(updateDoc(ref, { goals: ['حفظ'], level: 'مبتدئ' }));
        for (const update of [
            { role: 'admin' }, { status: 'inactive' }, { teacher_id: 'omar' }, { subscription_status: 'active' },
            { subscription: { plan: 'plan_8' } }, { awards: [] }, { memorized_ayahs: 30 }, { username: 'ali' },
        ]) await assertFails(updateDoc(ref, update));
        await assertFails(updateDoc(doc(as('sara'), 'users/ali'), { name: 'x' }));
        await assertFails(deleteDoc(ref));
    });

    it('reads a teacher by id, but no other students and no lists', async () => {
        const db = as('sara');
        await assertSucceeds(getDoc(doc(db, 'users/huda')));
        await assertFails(getDoc(doc(db, 'users/ali')));
        await assertFails(getDoc(doc(db, 'users/admin')));
        await assertFails(getDocs(query(collection(db, 'users'), where('role', '==', 'teacher'))));
    });

    it('reads only their own records', async () => {
        const db = as('sara');
        const own = query(collection(db, 'sessions'), where('student_id', '==', 'sara'), orderBy('scheduled_at', 'asc'), limit(300));
        expect((await assertSucceeds(getDocs(own))).size).toBe(2);
        for (const name of ['sessions', 'attendance_records', 'follow_up_records']) {
            await assertSucceeds(getDocs(query(collection(db, name), where('student_id', '==', 'sara'))));
            await assertFails(getDocs(query(collection(db, name), where('student_id', '==', 'ali'))));
            await assertFails(getDocs(collection(db, name)));
        }
    });

    it('cannot write sessions, attendance, follow-ups, or notifications', async () => {
        const db = as('sara');
        await assertFails(addDoc(collection(db, 'sessions'), session()));
        await assertFails(updateDoc(doc(db, 'sessions/s1'), { status: 'مكتملة' }));
        await assertFails(deleteDoc(doc(db, 'sessions/cancelled')));
        await assertFails(setDoc(doc(db, 'attendance_records/sara_2026-01-01'), attendance('sara', 'sara')));
        await assertFails(deleteDoc(doc(db, 'attendance_records/sara_2026-01-01')));
        await assertFails(updateDoc(doc(db, 'follow_up_records/f1'), { notes: 'x' }));
        await assertFails(addDoc(collection(db, 'notifications'), notification('ali')));
    });

    it('reads and marks only their own notifications', async () => {
        const db = as('sara');
        await assertSucceeds(getDocs(query(collection(db, 'notifications'), where('userId', '==', 'sara'), where('isRead', '==', false))));
        await assertSucceeds(updateDoc(doc(db, 'notifications/n1'), { isRead: true }));
        await assertFails(updateDoc(doc(db, 'notifications/n1'), { message: 'x' }));
        await assertFails(getDoc(doc(as('ali'), 'notifications/n1')));
    });
});

describe('teacher', () => {
    it('lists only their assigned students', async () => {
        const db = as('huda');
        const students = (teacher: string) => query(
            collection(db, 'users'), where('role', '==', 'student'), where('teacher_id', '==', teacher), limit(300));
        expect((await assertSucceeds(getDocs(students('huda')))).size).toBe(1);
        await assertFails(getDocs(students('omar')));
        await assertFails(getDocs(query(collection(db, 'users'), where('role', '==', 'student'))));
    });

    it('updates progress and proposes packages, but cannot apply or renew them', async () => {
        const ref = doc(as('huda'), 'users/sara');
        await assertSucceeds(updateDoc(ref, { current_surah: 'البقرة', current_ayah: 5, memorized_ayahs: 2, status: 'active' }));
        await assertSucceeds(updateDoc(ref, { awards: [{ id: '1' }] }));
        await assertSucceeds(updateDoc(ref, { teacher_notes: [{ text: 'x' }] }));
        await assertSucceeds(updateDoc(ref, { pending_package_change: { plan: 'plan_8' } }));
        await assertFails(updateDoc(ref, { subscription: { plan: 'plan_8' } }));
        await assertFails(updateDoc(ref, { subscription_status: 'active' }));
        await assertFails(updateDoc(ref, { teacher_id: 'omar' }));
        await assertFails(updateDoc(ref, { role: 'admin' }));
        await assertFails(updateDoc(doc(as('huda'), 'users/ali'), { current_ayah: 1 }));
        await assertFails(updateDoc(doc(as('huda'), 'users/huda'), { role: 'admin' }));
        await assertSucceeds(updateDoc(doc(as('huda'), 'users/huda'), { name: 'Huda', phone: '1', bio: 'b' }));
    });

    it('cannot delete students, not even their own', async () => {
        await assertFails(deleteDoc(doc(as('huda'), 'users/ali')));
        await assertFails(deleteDoc(doc(as('huda'), 'users/sara')));
    });

    it('manages their own sessions', async () => {
        const db = as('huda');
        await assertSucceeds(getDocs(query(collection(db, 'sessions'), where('teacher_id', '==', 'huda'), orderBy('scheduled_at', 'asc'))));
        await assertSucceeds(getDocs(query(collection(db, 'sessions'), where('student_id', '==', 'sara'))));
        await assertSucceeds(addDoc(collection(db, 'sessions'), session()));
        await assertFails(addDoc(collection(db, 'sessions'), session({ student_id: 'ali' })));
        await assertFails(addDoc(collection(db, 'sessions'), session({ teacher_id: 'omar' })));
        await assertFails(addDoc(collection(db, 'sessions'), session({ booked_by: 'admin' })));
        await assertSucceeds(updateDoc(doc(db, 'sessions/s1'), { student_id: 'sara', status: 'مكتملة', notes: '', meeting_link: '' }));
        await assertFails(updateDoc(doc(db, 'sessions/s1'), { student_id: 'ali' }));
        await assertFails(updateDoc(doc(db, 'sessions/s2'), { status: 'ملغاة' }));
        await assertFails(deleteDoc(doc(db, 'sessions/s1')));
        await assertSucceeds(deleteDoc(doc(db, 'sessions/cancelled')));
    });

    it('can still complete a session after the student moved to another teacher', async () => {
        await updateDoc(doc(as('admin'), 'users/sara'), { teacher_id: 'omar' });
        await assertSucceeds(updateDoc(doc(as('huda'), 'sessions/s1'), { status: 'مكتملة' }));
    });

    it('records attendance, follow-ups, and notifications for their own students only', async () => {
        const db = as('huda');
        await assertSucceeds(getDocs(query(collection(db, 'attendance_records'), where('student_id', '==', 'sara'))));
        await assertSucceeds(getDocs(query(collection(db, 'follow_up_records'), where('student_id', '==', 'sara'))));
        await assertSucceeds(setDoc(doc(db, 'attendance_records/sara_2026-01-01'), attendance('sara', 'huda')));
        await assertSucceeds(deleteDoc(doc(db, 'attendance_records/sara_2026-01-01')));
        await assertFails(setDoc(doc(db, 'attendance_records/ali_2026-01-01'), attendance('ali', 'huda')));
        await assertFails(setDoc(doc(db, 'attendance_records/random'), attendance('sara', 'huda')));
        await assertSucceeds(addDoc(collection(db, 'follow_up_records'), { student_id: 'sara', teacher_id: 'huda' }));
        await assertFails(addDoc(collection(db, 'follow_up_records'), { student_id: 'ali', teacher_id: 'huda' }));
        await assertSucceeds(updateDoc(doc(db, 'follow_up_records/f1'), { notes: 'x' }));
        await assertSucceeds(deleteDoc(doc(db, 'follow_up_records/f1')));
        await assertSucceeds(addDoc(collection(db, 'notifications'), notification('sara')));
        await assertFails(addDoc(collection(db, 'notifications'), notification('ali')));
    });

    it('loses all access when deactivated', async () => {
        const db = as('off');
        await assertSucceeds(getDoc(doc(db, 'users/off'))); // needed to show the "disabled" message
        await assertFails(updateDoc(doc(db, 'users/off'), { status: 'active' }));
        await assertFails(getDocs(query(collection(db, 'users'), where('role', '==', 'student'), where('teacher_id', '==', 'off'))));
        await assertFails(updateDoc(doc(db, 'users/offkid'), { current_ayah: 1 }));
        await assertFails(getDocs(query(collection(db, 'sessions'), where('teacher_id', '==', 'off'))));
    });
});

describe('admin', () => {
    it('does everything the admin screens need', async () => {
        const db = as('admin');
        for (const role of ['student', 'teacher', 'admin']) {
            await assertSucceeds(getDocs(query(collection(db, 'users'), where('role', '==', role))));
        }
        await assertSucceeds(getDocs(query(collection(db, 'sessions'), orderBy('scheduled_at', 'desc'), limit(1000))));
        await assertSucceeds(getDocs(query(collection(db, 'sessions'), where('student_id', '==', 'admin'), orderBy('scheduled_at', 'asc'))));
        await assertSucceeds(setDoc(doc(db, 'users/t3'), profile('t3', 'teacher')));
        await assertSucceeds(setDoc(doc(db, 'username_lookup/t3'), { email: 't3@itqan.local' }));
        await assertSucceeds(setDoc(doc(db, 'phone_lookup/phone-t3'), { email: 't3@itqan.local' }));
        await assertSucceeds(updateDoc(doc(db, 'users/huda'), { status: 'inactive' }));
        await assertSucceeds(updateDoc(doc(db, 'users/sara'), {
            teacher_id: 'omar', subscription: { plan: 'plan_8' }, pending_package_change: null, subscription_status: 'active',
        }));
        await assertSucceeds(addDoc(collection(db, 'sessions'), session({ booked_by: 'admin' })));
        await assertSucceeds(deleteDoc(doc(db, 'sessions/s1')));
        await assertSucceeds(setDoc(doc(db, 'attendance_records/ali_2026-01-01'), attendance('ali', 'admin')));
        await assertSucceeds(addDoc(collection(db, 'notifications'), notification('huda')));
        await assertSucceeds(deleteDoc(doc(db, 'users/ali')));
        await assertSucceeds(deleteDoc(doc(db, 'phone_lookup/phone-ali')));
        await assertSucceeds(deleteDoc(doc(db, 'username_lookup/ali')));
    });
});

it('denies collections without rules', async () => {
    await assertFails(getDocs(collection(as('sara'), 'messages')));
    await assertFails(addDoc(collection(as('admin'), 'anything'), { a: 1 }));
});
