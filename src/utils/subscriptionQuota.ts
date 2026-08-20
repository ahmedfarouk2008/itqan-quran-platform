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

    const used = sessions.filter((s) => {
        if (s.student_id !== student.id) return false;
        const d = new Date(s.scheduled_at);
        if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth()) return false;
        return s.status === 'مكتملة' || (s.status === 'مؤكدة' && d < now);
    }).length;

    return { quota, used, exceeded: used >= quota };
};
