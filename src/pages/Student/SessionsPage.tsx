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

const SessionsPage: React.FC<SessionsPageProps> = () => {
    const { sessions, isLoading: sessionsLoading } = useSessions();
    const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');

    // Filter sessions
    const upcomingSessions = sessions.filter(
        s => new Date(s.scheduled_at).getTime() > new Date().getTime() && s.status !== 'ملغاة'
    );

    const pastSessions = sessions.filter(
        s => new Date(s.scheduled_at).getTime() <= new Date().getTime() || s.status === 'مكتملة'
    );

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

    const currentSessions = activeTab === 'upcoming' ? upcomingSessions : pastSessions;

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
                <button
                    className={`tab ${activeTab === 'upcoming' ? 'active' : ''}`}
                    onClick={() => setActiveTab('upcoming')}
                >
                    القادمة ({upcomingSessions.length})
                </button>
                <button
                    className={`tab ${activeTab === 'past' ? 'active' : ''}`}
                    onClick={() => setActiveTab('past')}
                >
                    السابقة ({pastSessions.length})
                </button>
            </div>

            {/* Sessions List */}
            <div className="sessions-list">
                {currentSessions.length > 0 ? (
                    currentSessions.map(session => {
                        const statusBadge = getStatusBadge(session.status);
                        const isUpcoming = new Date(session.scheduled_at).getTime() > new Date().getTime();
                        const canJoin = isUpcoming && session.status === 'مؤكدة';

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
                                            className={`btn w-full ${session.meeting_link ? 'btn-primary' : 'btn-disabled opacity-50 cursor-not-allowed'}`}
                                            onClick={() => {
                                                if (session.meeting_link) {
                                                    window.open(session.meeting_link, '_blank');
                                                } else {
                                                    alert('لم يتم إضافة رابط للجلسة بعد من قبل المعلم');
                                                }
                                            }}
                                            disabled={!session.meeting_link}
                                        >
                                            <Video size={18} />
                                            <span>انضم للجلسة</span>
                                        </button>
                                    ) : isUpcoming && (session.status === 'قيد المراجعة') ? (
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
                        <h3 className="empty-state-title">
                            {activeTab === 'upcoming' ? 'لا توجد جلسات قادمة' : 'لا توجد جلسات سابقة'}
                        </h3>
                        <p className="empty-state-description">
                            {activeTab === 'upcoming'
                                ? 'سيقوم معلمك بجدولة جلساتك — ستظهر هنا بمجرد إضافتها'
                                : 'ستظهر هنا جلساتك المكتملة'
                            }
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default React.memo(SessionsPage);
