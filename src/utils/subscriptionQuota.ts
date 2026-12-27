import { Profile, Session } from '../lib/firebase';

export const PLAN_QUOTAS: Record<'plan_8' | 'plan_4', number> = { plan_8: 8, plan_4: 4 };
export const PLAN_LABELS: Record<'plan_8' | 'plan_4', string> = {
    plan_8: 'يومان أسبوعيًا (٨ جلسات/شهر)',
    plan_4: 'يوم واحد أسبوعيًا (٤ جلسات/شهر)',
};

export const WEEK_DAY_OPTIONS: Array<{ value: string; label: string }> = [
    { value: 'sunday', label: 'الأحد' },
    { value: 'monday', label: 'الإثنين' },
    { value: 'tuesday', label: 'الثلاثاء' },
    { value: 'wednesday', label: 'الأربعاء' },
    { value: 'thursday', label: 'الخميس' },
    { value: 'friday', label: 'الجمعة' },
    { value: 'saturday', label: 'السبت' },
];

export const dayLabels = (days: string[]): string =>
    days.map((d) => WEEK_DAY_OPTIONS.find((o) => o.value === d)?.label || d).join('، ');

export interface QuotaUsage {
    quota: number;
    used: number;
    exceeded: boolean;
}

// Sessions counted against the monthly quota: anything scheduled for this
// calendar month that has actually happened (completed, or confirmed and
// already past) — cancelled/excused sessions don't eat into the quota.
export const computeQuotaUsage = (student: Profile, sessions: Session[], now: Date = new Date()): QuotaUsage | null => {
    if (!student.subscription) return null;
    const quota = PLAN_QUOTAS[student.subscription.plan];

    const usedDates = sessions
        .filter((s) => {
            if (s.student_id !== student.id) return false;
            const d = new Date(s.scheduled_at);
            if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth()) return false;
            return s.status === 'مكتملة' || (s.status === 'مؤكدة' && d < now);
        })
        .map((s) => new Date(s.scheduled_at));

    // A renewal confirmed after this month's quota ran out starts a fresh count.
    // If the quota hadn't run out by then, the renewal was a late confirmation
    // for a previous month, so this month's earlier sessions still count.
    let used = usedDates.length;
    if (student.subscription_renewed_at) {
        const renewedAt = new Date(student.subscription_renewed_at);
        const usedSinceRenewal = usedDates.filter((d) => d > renewedAt).length;
        if (used - usedSinceRenewal >= quota) used = usedSinceRenewal;
    }

    return { quota, used, exceeded: used >= quota };
};
