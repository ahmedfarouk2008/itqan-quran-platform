import React, { useMemo, useState } from 'react';
import { Calendar, ChevronRight, ChevronLeft, Plus, Clock, User, X, ShieldCheck, Trash2 } from 'lucide-react';
import { useAllSessions, useStudents, useTeachers, useSessions } from '../../hooks';
import '../../styles/pages/teacher-sessions.css';

const WEEK_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const AdminCalendarPage: React.FC = () => {
    const { sessions, isLoading: sessionsLoading, refresh } = useAllSessions();
    const { students, isLoading: studentsLoading } = useStudents();
    const { teachers, isLoading: teachersLoading } = useTeachers();
    const { createSession, deleteSession } = useSessions();

    const [viewDate, setViewDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [showAddModal, setShowAddModal] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [form, setForm] = useState({
        studentId: '',
        teacherId: '',
        date: '',
        time: '',
        type: 'حفظ' as 'حفظ' | 'تجويد' | 'تفسير',
        notes: '',
        meetingLink: '',
        duration: 60,
    });

    const isLoading = sessionsLoading || studentsLoading || teachersLoading;

    const studentNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const s of students) map.set(s.id, s.name);
        return map;
    }, [students]);

    const teacherNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const t of teachers) map.set(t.id, t.name);
        return map;
    }, [teachers]);

    const navigateMonth = (direction: 'prev' | 'next') => {
        setViewDate((prev) => {
            const next = new Date(prev);
            next.setMonth(next.getMonth() + (direction === 'next' ? 1 : -1));
            return next;
        });
    };

    const daySessions = useMemo(
        () => sessions
            .filter((s) => new Date(s.scheduled_at).toLocaleDateString('en-CA') === selectedDate.toLocaleDateString('en-CA'))
            .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()),
        [sessions, selectedDate]
    );

    const calendarCells = useMemo(() => {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        const cells: Array<{ day: number; date: Date } | null> = [];
        for (let i = 0; i < firstDay; i++) cells.push(null);
        for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, date: new Date(year, month, d) });
        return cells;
    }, [viewDate]);

    const openAddModal = (presetDate?: Date) => {
        const base = presetDate || selectedDate;
        setForm({
            studentId: '',
            teacherId: '',
            date: base.toLocaleDateString('en-CA'),
            time: '',
            type: 'حفظ',
            notes: '',
            meetingLink: '',
            duration: 60,
        });
        setShowAddModal(true);
    };

    const handleStudentChange = (studentId: string) => {
        const student = students.find((s) => s.id === studentId);
        setForm((prev) => ({ ...prev, studentId, teacherId: student?.teacher_id || prev.teacherId }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.studentId || !form.teacherId || !form.date || !form.time) {
            alert('الرجاء ملء كل الحقول المطلوبة');
            return;
        }

        setIsSubmitting(true);
        const scheduledAt = new Date(`${form.date}T${form.time}`).toISOString();

        const { error } = await createSession({
            student_id: form.studentId,
            teacher_id: form.teacherId,
            type: form.type,
            duration: form.duration,
            scheduled_at: scheduledAt,
            notes: form.notes,
            meeting_link: form.meetingLink,
        });

        setIsSubmitting(false);

        if (error) {
            alert(error.message || 'حدث خطأ أثناء حجز الجلسة');
            return;
        }

        setShowAddModal(false);
        refresh();
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('هل تريد حذف هذه الجلسة؟')) return;
        const { error } = await deleteSession(id);
        if (error) alert('حدث خطأ أثناء حذف الجلسة');
        else refresh();
    };

    return (
        <div className="teacher-sessions-page animate-fadeIn">
            <div className="page-header">
                <div className="header-content">
                    <h1>
                        <Calendar size={28} />
                        تقويم الحجوزات
                    </h1>
                    <p>كل المواعيد المحجوزة للطلاب والمعلمين — احجز موعدًا جديدًا مباشرة</p>
                </div>
                <button className="add-session-btn" onClick={() => openAddModal()}>
                    <Plus size={20} />
                    حجز موعد جديد
                </button>
            </div>

            {isLoading ? (
                <div style={{ textAlign: 'center', padding: 'var(--spacing-xl)', color: 'var(--text-secondary)' }}>جاري التحميل...</div>
            ) : (
                <div className="calendar-view">
                    <div className="calendar-header">
                        <button className="nav-btn" onClick={() => navigateMonth('prev')}>
                            <ChevronRight size={20} />
                        </button>
                        <h2>{viewDate.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })}</h2>
                        <button className="nav-btn" onClick={() => navigateMonth('next')}>
                            <ChevronLeft size={20} />
                        </button>
                    </div>

                    <div className="calendar-grid">
                        <div className="calendar-weekdays">
                            {WEEK_DAYS.map((d) => <div key={d} className="weekday">{d}</div>)}
                        </div>
                        <div className="calendar-days">
                            {calendarCells.map((cell, idx) => {
                                if (!cell) return <div key={idx} className="calendar-day empty" />;
                                const dateStr = cell.date.toLocaleDateString('en-CA');
                                const cellSessions = sessions.filter((s) => new Date(s.scheduled_at).toLocaleDateString('en-CA') === dateStr);
                                const isToday = dateStr === new Date().toLocaleDateString('en-CA');
                                const isSelected = dateStr === selectedDate.toLocaleDateString('en-CA');
                                return (
                                    <div
                                        key={idx}
                                        className={`calendar-day ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''} ${cellSessions.length > 0 ? 'has-sessions' : ''}`}
                                        onClick={() => setSelectedDate(cell.date)}
                                    >
                                        <span className="day-number">{cell.day}</span>
                                        {cellSessions.length > 0 && (
                                            <span className="sessions-count" style={{ fontSize: '0.7rem', color: 'var(--primary-600)', fontWeight: 700 }}>
                                                {cellSessions.length}
                                            </span>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="day-sessions">
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 'var(--spacing-md)' }}>
                            {selectedDate.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}
                        </h3>
                        {daySessions.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: 'var(--spacing-xl)', color: 'var(--text-secondary)' }}>
                                <Calendar size={48} style={{ opacity: 0.4, marginBottom: 'var(--spacing-sm)' }} />
                                <p>لا توجد جلسات في هذا اليوم</p>
                                <button className="add-session-btn" style={{ margin: '0 auto', marginTop: 'var(--spacing-md)' }} onClick={() => openAddModal(selectedDate)}>
                                    <Plus size={18} />
                                    حجز موعد
                                </button>
                            </div>
                        ) : (
                            <div className="sessions-list">
                                {daySessions.map((s) => (
                                    <div key={s.id} className="session-card">
                                        <div className="session-time">
                                            <span className="time">{new Date(s.scheduled_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
                                            <span className="duration text-xs text-gray-500">{s.duration} دقيقة</span>
                                        </div>

                                        <div className="session-info">
                                            <div className="student-info-group">
                                                <div className="student-avatar">
                                                    {(studentNameById.get(s.student_id) || '؟').charAt(0)}
                                                </div>
                                                <div className="session-details">
                                                    <span className="student-name text-sm font-bold block">{studentNameById.get(s.student_id) || '—'}</span>
                                                    <span className="surah text-xs text-gray-500 block">
                                                        <User size={12} style={{ display: 'inline', verticalAlign: 'middle' }} /> {teacherNameById.get(s.teacher_id) || '—'}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="session-badges">
                                                <span className="status-badge scheduled">{s.status}</span>
                                                {s.booked_by === 'admin' && (
                                                    <span className="status-badge in-progress" title="تم حجزه بمعرفة الأدمن">
                                                        <ShieldCheck size={12} style={{ display: 'inline', verticalAlign: 'middle' }} /> بمعرفة الأدمن
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="session-actions">
                                            <button className="action-btn danger" onClick={() => handleDelete(s.id)}>
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {showAddModal && (
                <div className="modal-backdrop open" onClick={() => setShowAddModal(false)}>
                    <div className="modal open booking-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>حجز موعد جديد (بمعرفة الأدمن)</h2>
                            <button className="btn btn-ghost btn-icon" onClick={() => setShowAddModal(false)}>
                                <X size={20} />
                            </button>
                        </div>
                        <div className="modal-body">
                            <form className="session-form" onSubmit={handleSubmit}>
                                <div className="form-group">
                                    <label><User size={18} /> الطالب</label>
                                    <select value={form.studentId} onChange={(e) => handleStudentChange(e.target.value)} required>
                                        <option value="">اختر الطالب</option>
                                        {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label><User size={18} /> المعلم</label>
                                    <select value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} required>
                                        <option value="">اختر المعلم</option>
                                        {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                                    </select>
                                </div>
                                <div className="form-row">
                                    <div className="form-group">
                                        <label><Calendar size={18} /> التاريخ</label>
                                        <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
                                    </div>
                                    <div className="form-group">
                                        <label><Clock size={18} /> الوقت</label>
                                        <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} required />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label>ملاحظات (اختياري)</label>
                                    <input
                                        type="text"
                                        placeholder="مثال: سورة البقرة (آية 1-20)"
                                        value={form.notes}
                                        onChange={(e) => setForm({ ...form, notes: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>رابط الجلسة (اختياري)</label>
                                    <input
                                        type="url"
                                        placeholder="https://"
                                        value={form.meetingLink}
                                        onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                                    />
                                </div>
                                <div className="form-actions">
                                    <button type="button" className="cancel-btn" onClick={() => setShowAddModal(false)}>إلغاء</button>
                                    <button type="submit" className="action-btn primary" disabled={isSubmitting}>
                                        {isSubmitting ? 'جاري الحجز...' : 'تأكيد الحجز'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default React.memo(AdminCalendarPage);
