import React, { useMemo, useState } from 'react';
import { Calendar, ChevronRight, ChevronLeft, Plus, Clock, User, X, ShieldCheck } from 'lucide-react';
import { useAllSessions, useStudents, useTeachers, useSessions } from '../../hooks';
import '../../styles/pages/teacher-sessions.css';
import '../../styles/pages/admin.css';

const WEEK_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const AdminCalendarPage: React.FC = () => {
    const { sessions, isLoading: sessionsLoading, refresh } = useAllSessions();
    const { students, isLoading: studentsLoading } = useStudents();
    const { teachers, isLoading: teachersLoading } = useTeachers();
    const { createSession } = useSessions();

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
        () => sessions.filter((s) => new Date(s.scheduled_at).toLocaleDateString('en-CA') === selectedDate.toLocaleDateString('en-CA')),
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

    return (
        <div className="admin-page animate-fadeIn">
            <header className="page-header">
                <div>
                    <h1 className="page-title">
                        <Calendar size={26} />
                        تقويم الحجوزات
                    </h1>
                    <p className="page-subtitle">كل المواعيد المحجوزة للطلاب والمعلمين — ويمكنك حجز موعد جديد مباشرة</p>
                </div>
                <button className="btn btn-primary" onClick={() => openAddModal()}>
                    <Plus size={18} />
                    حجز موعد جديد
                </button>
            </header>

            {isLoading ? (
                <div className="admin-empty-state">جاري التحميل...</div>
            ) : (
                <div className="card">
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
                                            {cellSessions.length > 0 && <span className="sessions-count">{cellSessions.length}</span>}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="day-sessions">
                            <h3>{selectedDate.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
                            {daySessions.length === 0 ? (
                                <div className="no-sessions">
                                    <Calendar size={48} />
                                    <p>لا توجد جلسات في هذا اليوم</p>
                                    <button className="add-btn" onClick={() => openAddModal(selectedDate)}>
                                        <Plus size={18} />
                                        حجز موعد
                                    </button>
                                </div>
                            ) : (
                                <div className="admin-table-wrapper">
                                    <table className="admin-table">
                                        <thead>
                                            <tr>
                                                <th>الوقت</th>
                                                <th>الطالب</th>
                                                <th>المعلم</th>
                                                <th>الحالة</th>
                                                <th></th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {daySessions
                                                .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
                                                .map((s) => (
                                                    <tr key={s.id}>
                                                        <td>{new Date(s.scheduled_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</td>
                                                        <td>{studentNameById.get(s.student_id) || '—'}</td>
                                                        <td>{teacherNameById.get(s.teacher_id) || '—'}</td>
                                                        <td><span className="badge badge-confirmed">{s.status}</span></td>
                                                        <td>
                                                            {s.booked_by === 'admin' && (
                                                                <span className="badge" title="تم حجزه بمعرفة الأدمن">
                                                                    <ShieldCheck size={14} /> بمعرفة الأدمن
                                                                </span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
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
                                    <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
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
