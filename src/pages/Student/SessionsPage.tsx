import React, { useState } from 'react';
import {
    Calendar,
    Video,
    Edit3,
    Clock,
    Loader
} from 'lucide-react';
import { useSessions } from '../../hooks/useSessions';
import '../../styles/pages/sessions.css';

interface SessionsPageProps {
    onNavigate: (tab: string) => void;
}

type TabKey = 'upcoming' | 'current' | 'past';

const SessionsPage: React.FC<SessionsPageProps> = () => {
    const { sessions, isLoading: sessionsLoading } = useSessions();
    const [activeTab, setActiveTab] = useState<TabKey>('upcoming');

    const now = new Date();

    // A session moves to "الحالية" the moment its time arrives, and stays there
    // — even once its nominal duration has elapsed — until the teacher actually
    // marks it "مكتملة" (or cancels it). Only that explicit confirmation moves
    // it to "السابقة"; a session is never auto-archived purely by time passing.
    const isSettled = (status: string) => status === 'ملغاة' || status === 'مكتملة';

    const upcomingSessions = sessions.filter(
        s => !isSettled(s.status) && new Date(s.scheduled_at) > now
    );
    const currentSessions = sessions.filter(
        s => !isSettled(s.status) && new Date(s.scheduled_at) <= now
    );
    const pastSessions = sessions.filter(s => isSettled(s.status));

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        if (date.toDateString() === today.toDateString()) {
            return 'اليوم';
        } else if (date.toDateString() === tomorrow.toDateString()) {
            return 'غداً';
        } else {
            return date.toLocaleDateString('ar-EG', {
                weekday: 'long',
                day: 'numeric',
                month: 'long'
            });
        }
    };

    const formatTime = (dateStr: string) => {
        return new Date(dateStr).toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    };

    const getStatusBadge = (status: string) => {
        const statusMap: Record<string, { label: string; class: string }> = {
            'مؤكدة': { label: 'مؤكدة', class: 'badge-confirmed' },
            'قيد المراجعة': { label: 'في انتظار الموافقة', class: 'badge-pending' },
            'ملغاة': { label: 'ملغاة', class: 'badge-cancelled' },
            'مكتملة': { label: 'مكتملة', class: 'badge-completed' },
            'جارية': { label: 'جارية', class: 'badge-confirmed' },
        };
        return statusMap[status] || { label: status, class: '' };
    };

    // A meeting_link only counts as joinable if it's a real absolute http(s) URL —
    // otherwise window.open() silently opens a broken relative path within the
    // app itself (landing on the SPA's catch-all redirect), which looks to the
    // user like the button "does nothing".
    const isValidMeetingLink = (link?: string | null): boolean => {
        if (!link) return false;
        try {
            const url = new URL(link);
            return url.protocol === 'http:' || url.protocol === 'https:';
        } catch {
            return false;
        }
    };

    const TAB_CONFIG: Record<TabKey, { label: string; list: typeof sessions; emptyTitle: string; emptyDescription: string }> = {
        upcoming: {
            label: 'القادمة',
            list: upcomingSessions,
            emptyTitle: 'لا توجد جلسات قادمة',
            emptyDescription: 'سيقوم معلمك بجدولة جلساتك — ستظهر هنا بمجرد إضافتها',
        },
        current: {
            label: 'الحالية',
            list: currentSessions,
            emptyTitle: 'لا توجد جلسة حالية',
            emptyDescription: 'تظهر هنا الجلسة بمجرد ما ميعادها ييجي، وتفضل هنا لحد ما معلمك يأكد إنها خلصت',
        },
        past: {
            label: 'السابقة',
            list: pastSessions,
            emptyTitle: 'لا توجد جلسات سابقة',
            emptyDescription: 'ستظهر هنا جلساتك بعد ما معلمك يأكد إنها مكتملة',
        },
    };

    const activeList = TAB_CONFIG[activeTab].list;

    if (sessionsLoading) {
        return (
            <div className="flex justify-center items-center h-64">
                <Loader className="animate-spin text-primary-600" size={32} />
            </div>
        );
    }

    return (
        <div className="sessions-page animate-fadeIn">
            {/* Page Header */}
            <header className="page-header">
                <div className="page-header-content">
                    <h1 className="page-title">الجلسات</h1>
                    <p className="page-subtitle">جلساتك التعليمية — تُحدَّد مواعيدها من قبل معلمك</p>
                </div>

            </header>

            {/* Tabs */}
            <div className="tabs sessions-tabs">
                {(Object.keys(TAB_CONFIG) as TabKey[]).map((key) => (
                    <button
                        key={key}
                        className={`tab ${activeTab === key ? 'active' : ''}`}
                        onClick={() => setActiveTab(key)}
                    >
                        {TAB_CONFIG[key].label} ({TAB_CONFIG[key].list.length})
                    </button>
                ))}
            </div>

            {/* Sessions List */}
            <div className="sessions-list">
                {activeList.length > 0 ? (
                    activeList.map(session => {
                        const statusBadge = getStatusBadge(session.status);
                        // Joinable for the whole time the session is "current" — not just
                        // right at start — so a late student can still get in.
                        const canJoin = activeTab === 'current' && session.status !== 'قيد المراجعة';
                        const isAwaitingApproval = activeTab !== 'past' && session.status === 'قيد المراجعة';

                        return (
                            <div key={session.id} className="session-card card">
                                <div className="session-card-header">
                                    <div className="session-badges">
                                        <span className="badge badge-hifz">{session.type || 'حفظ'}</span>
                                        <span className={`badge ${statusBadge.class}`}>
                                            {statusBadge.label}
                                        </span>
                                    </div>
                                </div>

                                <div className="session-card-body">
                                    <div className="session-datetime">
                                        <div className="session-date">
                                            <Calendar size={18} />
                                            <span>{formatDate(session.scheduled_at)}</span>
                                        </div>
                                        <div className="session-time">
                                            <Clock size={18} className="ml-2" />
                                            {formatTime(session.scheduled_at)}
                                        </div>
                                    </div>

                                    {session.notes && (
                                        <div className="session-notes">
                                            <Edit3 size={14} />
                                            <span>{session.notes}</span>
                                        </div>
                                    )}
                                </div>

                                <div className="session-card-footer">
                                    {canJoin ? (
                                        <button
                                            className={`btn w-full ${isValidMeetingLink(session.meeting_link) ? 'btn-primary' : 'btn-disabled opacity-50 cursor-not-allowed'}`}
                                            onClick={() => {
                                                if (isValidMeetingLink(session.meeting_link)) {
                                                    window.open(session.meeting_link as string, '_blank', 'noopener,noreferrer');
                                                } else {
                                                    alert('لم يتم إضافة رابط صحيح للجلسة بعد من قبل المعلم');
                                                }
                                            }}
                                            disabled={!isValidMeetingLink(session.meeting_link)}
                                        >
                                            <Video size={18} />
                                            <span>انضم للجلسة</span>
                                        </button>
                                    ) : isAwaitingApproval ? (
                                        <div className="session-pending-actions w-full">
                                            <div className="pending-status">
                                                <Loader size={16} className="animate-spin" />
                                                <span>بانتظار موافقة المعلم</span>
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="empty-state">
                        <Calendar size={48} className="empty-state-icon" />
                        <h3 className="empty-state-title">{TAB_CONFIG[activeTab].emptyTitle}</h3>
                        <p className="empty-state-description">{TAB_CONFIG[activeTab].emptyDescription}</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default React.memo(SessionsPage);
