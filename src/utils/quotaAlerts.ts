import type { Profile } from '../lib/firebase';
import type { QuotaUsage } from './subscriptionQuota';

export interface QuotaAlert {
    userId: string;
    title: string;
    message: string;
    link: string;
}

export const QUOTA_ALERT_TYPE = 'session_reminder';

// Who gets told, and what, when a student's monthly sessions run out. Shared by
// the scheduled server check and the in-app one so both send the same alerts.
export const buildQuotaAlerts = (student: Profile, usage: QuotaUsage, adminIds: string[]): QuotaAlert[] => {
    const title = 'انتهاء جلسات الشهر';
    const message = `انتهت جلسات هذا الشهر لدى الطالب ${student.name} (${usage.used}/${usage.quota}). محتاج تأكيد الدفع والتجديد.`;

    return [
        {
            userId: student.id,
            title: 'انتهت جلساتك لهذا الشهر',
            message: 'تم استخدام كل جلسات باقتك لهذا الشهر — تواصل مع الإدارة لتأكيد الدفع والتجديد.',
            link: '/app/sessions',
        },
        ...(student.teacher_id ? [{ userId: student.teacher_id, title, message, link: '/app/students' }] : []),
        ...adminIds.map((userId) => ({ userId, title, message, link: '/app/admin-students' })),
    ];
};
