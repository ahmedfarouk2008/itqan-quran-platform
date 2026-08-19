import { Session } from '../lib/firebase';

// ==============================================
// Session Stats - تصنيف الحصص لأغراض متابعة الأدمن
// ==============================================
//
// The Firestore `sessions.status` enum has no explicit "missed"/"no-show" value —
// a confirmed ("مؤكدة") session whose scheduled time has already passed but was
// never marked completed or cancelled is, in practice, a session the teacher
// simply let slip. We derive that as its own bucket here rather than lumping it
// in with "completed" (as the teacher-facing pages do for their own simpler
// upcoming/past split) so admin oversight can tell "نفّذها" from "فوّتها".
export type EffectiveSessionStatus =
    | 'completed'   // نُفّذت
    | 'excused'     // اعتذر عنها (ملغاة)
    | 'missed'      // فاتت بدون تنفيذ أو اعتذار
    | 'upcoming'    // مؤكدة ولسه معادها ما جاش
    | 'in_progress' // جارية الآن
    | 'pending';    // قيد المراجعة (لسه محتاجة تأكيد)

export const getEffectiveStatus = (session: Session, now: Date = new Date()): EffectiveSessionStatus => {
    switch (session.status) {
        case 'مكتملة':
            return 'completed';
        case 'ملغاة':
            return 'excused';
        case 'جارية':
            return 'in_progress';
        case 'قيد المراجعة':
            return 'pending';
        case 'مؤكدة':
        default:
            return new Date(session.scheduled_at) < now ? 'missed' : 'upcoming';
    }
};

export interface SessionStatsCounts {
    completed: number;
    excused: number;
    missed: number;
    upcoming: number;
    inProgress: number;
    pending: number;
    total: number;
}

const emptyStats = (): SessionStatsCounts => ({
    completed: 0,
    excused: 0,
    missed: 0,
    upcoming: 0,
    inProgress: 0,
    pending: 0,
    total: 0,
});

const STATUS_TO_KEY: Record<EffectiveSessionStatus, keyof Omit<SessionStatsCounts, 'total'>> = {
    completed: 'completed',
    excused: 'excused',
    missed: 'missed',
    upcoming: 'upcoming',
    in_progress: 'inProgress',
    pending: 'pending',
};

export const computeSessionStats = (sessions: Session[], now: Date = new Date()): SessionStatsCounts => {
    const stats = emptyStats();
    for (const session of sessions) {
        stats.total += 1;
        stats[STATUS_TO_KEY[getEffectiveStatus(session, now)]] += 1;
    }
    return stats;
};

// Regularity = of the sessions that have actually reached a settled outcome
// (completed, excused, or missed — excluding ones still upcoming/pending),
// what fraction were actually completed. Returns null when there's nothing
// settled yet, since a 0% or 100% reading would be misleading either way.
export const regularityRate = (stats: SessionStatsCounts): number | null => {
    const settled = stats.completed + stats.excused + stats.missed;
    if (settled === 0) return null;
    return Math.round((stats.completed / settled) * 100);
};
