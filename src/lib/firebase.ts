
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signOut as firebaseSignOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Secondary Firebase App instance — used ONLY when an already-authenticated admin
// creates another user's account (e.g. a new teacher). The Firebase JS SDK signs
// in as whichever user was just created via createUserWithEmailAndPassword, so
// running that call against the *primary* app would silently log the admin out.
// A secondary app keeps its own isolated auth session that we discard afterwards.
export const getSecondaryAuth = () => {
    const secondaryApp = getApps().find(a => a.name === 'secondary') || initializeApp(firebaseConfig, 'secondary');
    return getAuth(secondaryApp);
};

export const resetSecondaryAuth = async (): Promise<void> => {
    const secondaryApp = getApps().find(a => a.name === 'secondary');
    if (!secondaryApp) return;
    await firebaseSignOut(getAuth(secondaryApp));
};

// Types migrated from Supabase
export type Profile = {
    id: string;
    created_at: string;
    updated_at: string;
    name: string;
    // The sign-in username (not the Firebase Auth email). Kept alongside `email` so
    // features like changing the recovery email can find/update the matching
    // username_lookup/{username} document without guessing it back out of `email`.
    username: string | null;
    email: string | null;
    phone: string | null;
    role: 'student' | 'teacher' | 'admin';
    avatar_url: string | null;
    level: 'مبتدئ' | 'متوسط' | 'متقدم' | null;
    goals: string[] | null;
    timezone: string | null;
    bio: string | null;
    specialty: string[] | null;
    rating: number | null;
    status: 'active' | 'inactive' | 'new';
    current_surah: string | null;
    current_ayah: number | null;
    memorized_ayahs: number | null;
    // `author` is optional so existing notes written before this field existed
    // still render fine (falls back to a generic "المعلم" label in the UI).
    teacher_notes: Array<{ type: 'warning' | 'success'; text: string; date: string; author?: string }> | null;
    total_surahs: number | null;
    // Only meaningful for role === 'student': which teacher this student is assigned to.
    // Assigned by an admin; null means "unassigned".
    teacher_id: string | null;
    // Drives gendered Arabic labels (طالب/طالبة, معلم/معلمة) across the UI.
    gender: 'male' | 'female' | null;
    // Milestone badges granted by a teacher/admin (e.g. completing a juz) — only
    // meaningful for role === 'student'.
    awards: Array<{ id: string; title: string; description: string; date: string; granted_by: string }> | null;
    // Subscription package — only meaningful for role === 'student'. 'plan_8' is
    // 2 sessions/week (8/month), 'plan_4' is 1 session/week (4/month). `days`/`time`
    // are the fixed weekly schedule set when the package is assigned.
    subscription: {
        plan: 'plan_8' | 'plan_4';
        days: string[]; // e.g. ['sunday', 'wednesday']
        time: string; // 'HH:mm'
        set_by: string;
        set_at: string;
    } | null;
    // A teacher-proposed change to the package above — takes effect only once an
    // admin approves it (admin edits apply directly without going through this).
    pending_package_change: {
        plan: 'plan_8' | 'plan_4';
        days: string[];
        time: string;
        requested_by: string;
        requested_at: string;
    } | null;
    // 'awaiting_renewal' once this month's session quota (from `subscription.plan`)
    // is used up — cleared only by an admin confirming payment/renewal.
    subscription_status: 'active' | 'awaiting_renewal' | null;
    subscription_renewed_at: string | null;
};

export type Session = {
    id: string;
    created_at: string;
    student_id: string;
    teacher_id: string;
    type: 'حفظ' | 'تجويد' | 'تفسير';
    status: 'قيد المراجعة' | 'مؤكدة' | 'ملغاة' | 'مكتملة' | 'جارية';
    duration: number;
    scheduled_at: string;
    notes: string | null;
    summary: Record<string, unknown> | null;
    meeting_link?: string | null;
    // Who scheduled it — surfaced to teacher/student as "تم حجزه بمعرفة الأدمن"
    // when an admin booked it on their behalf.
    booked_by?: 'teacher' | 'admin';
};

export type Homework = {
    id: string;
    created_at: string;
    student_id: string;
    teacher_id: string;
    title: string;
    description: string;
    type: 'حفظ' | 'تجويد' | 'تفسير';
    due_date: string;
    status: 'لم يبدأ' | 'تم الإرسال' | 'تم المراجعة';
    submission: Record<string, unknown> | null;
    feedback: Record<string, unknown> | null;
};

export type Message = {
    id: string;
    created_at: string;
    sender_id: string;
    receiver_id: string;
    content: string;
    is_read: boolean;
};

export type TeacherSlot = {
    id: string;
    created_at: string;
    teacher_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    is_recurring: boolean;
    is_available: boolean;
};
