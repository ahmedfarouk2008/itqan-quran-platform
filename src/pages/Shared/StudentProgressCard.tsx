import React, { useMemo, useState } from 'react';
import { Calendar, ChevronRight, ChevronLeft, Award, MessageSquarePlus, Plus, Trash2, BookMarked, AlertCircle, Star, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Profile } from '../../lib/firebase';
import { useAttendance, AttendanceStatus } from '../../hooks/useAttendance';
import { useStudentSessions } from '../../hooks/useStudentSessions';
import { toArabicDigits } from '../../utils/arabicDigits';
import { computeQuotaUsage } from '../../utils/subscriptionQuota';
// JS Date.getDay(): 0=Sunday..6=Saturday — matches WEEK_DAY_OPTIONS' value order
// exactly (used elsewhere for the subscription's fixed weekly schedule).
const WEEKDAY_VALUE_BY_JS_DAY = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
import '../../styles/pages/progress-card.css';

const MONTH_NAMES = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WEEKDAY_LABELS = ['سبت', 'أحد', 'اثن', 'ثلا', 'أرب', 'خمس', 'جمعة'];

const pad2 = (n: number) => String(n).padStart(2, '0');
const dateKey = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
// Saturday-first week index: JS getDay() is 0=Sun..6=Sat, so (day+1)%7 gives 0=Sat..6=Fri.
const satIndex = (jsDay: number) => (jsDay + 1) % 7;

const timeAgo = (iso: string): string => {
    const diffMs = Date.now() - new Date(iso).getTime();
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (days <= 0) return 'اليوم';
    if (days === 1) return 'منذ يوم';
    if (days < 30) return `منذ ${toArabicDigits(days)} أيام`;
    const months = Math.floor(days / 30);
    if (months === 1) return 'منذ شهر';
    return `منذ ${toArabicDigits(months)} أشهر`;
};

// 4th click clears the day back to unmarked (null) — an explicit undo for a
// mis-click, rather than being stuck cycling through the three statuses forever.
const STATUS_CYCLE: Array<AttendanceStatus | null> = ['present', 'late', 'absent', null];
const nextStatus = (current: AttendanceStatus | undefined): AttendanceStatus | null => {
    const currentIndex = current ? STATUS_CYCLE.indexOf(current) : -1;
    return STATUS_CYCLE[(currentIndex + 1) % STATUS_CYCLE.length];
};

interface StudentProgressCardProps {
    student: Profile;
    canManage: boolean;
    // Only an admin can confirm payment/renewal and dismiss the quota-exceeded
    // banner — a teacher can see it but not clear it.
    canRenew?: boolean;
    currentUserName: string;
    onUpdateStudent: (updates: Partial<Profile>) => Promise<{ error: Error | null }>;
}

const StudentProgressCard: React.FC<StudentProgressCardProps> = ({ student, canManage, canRenew, currentUserName, onUpdateStudent }) => {
    const { recordsByDate, markAttendance, clearAttendance } = useAttendance(student.id);
    const { sessions: studentSessions } = useStudentSessions(student.id);
    const quotaUsage = useMemo(() => computeQuotaUsage(student, studentSessions), [student, studentSessions]);
    const [isRenewing, setIsRenewing] = useState(false);

    const handleConfirmRenewal = async () => {
        setIsRenewing(true);
        await onUpdateStudent({ subscription_status: 'active', subscription_renewed_at: new Date().toISOString() });
        setIsRenewing(false);
    };
    const [viewDate, setViewDate] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });

    const [isAwardFormOpen, setIsAwardFormOpen] = useState(false);
    const [awardTitle, setAwardTitle] = useState('');
    const [awardDescription, setAwardDescription] = useState('');

    const [isNoteFormOpen, setIsNoteFormOpen] = useState(false);
    const [noteText, setNoteText] = useState('');
    const [noteType, setNoteType] = useState<'success' | 'warning'>('success');

    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const today = new Date();
    const todayKey = dateKey(today.getFullYear(), today.getMonth(), today.getDate());

    const calendarCells = useMemo(() => {
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const leading = satIndex(new Date(year, month, 1).getDay());
        const cells: Array<{ day: number; key: string } | null> = [];
        for (let i = 0; i < leading; i++) cells.push(null);
        for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, key: dateKey(year, month, d) });
        while (cells.length % 7 !== 0) cells.push(null);
        return cells;
    }, [year, month]);

    const changeMonth = (delta: number) => setViewDate(new Date(year, month + delta, 1));

    // Only the student's fixed package days make sense to mark attendance on —
    // if no package is assigned yet, fall back to allowing any day rather than
    // locking the whole calendar out before a package exists.
    const isPackageDay = (key: string): boolean => {
        if (!student.subscription) return true;
        const jsDay = new Date(`${key}T00:00:00`).getDay();
        return student.subscription.days.includes(WEEKDAY_VALUE_BY_JS_DAY[jsDay]);
    };

    const handleDayClick = (key: string) => {
        if (!canManage) return;
        if (key > todayKey) return; // no attendance for future days
        if (!isPackageDay(key)) return; // not one of the student's scheduled days

        const next = nextStatus(recordsByDate[key]);
        if (next === null) {
            clearAttendance(key);
        } else {
            markAttendance(key, next);
        }
    };

    const awards = student.awards || [];
    const notes = student.teacher_notes || [];

    const handleGrantAward = async () => {
        if (!awardTitle.trim()) return;
        const award = {
            id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${awards.length}`,
            title: awardTitle.trim(),
            description: awardDescription.trim(),
            date: new Date().toISOString(),
            granted_by: currentUserName,
        };
        await onUpdateStudent({ awards: [...awards, award] });
        setAwardTitle('');
        setAwardDescription('');
        setIsAwardFormOpen(false);
    };

    const handleDeleteAward = async (id: string) => {
        await onUpdateStudent({ awards: awards.filter((a) => a.id !== id) });
    };

    const handleAddNote = async () => {
        if (!noteText.trim()) return;
        const note = { type: noteType, text: noteText.trim(), date: new Date().toISOString(), author: currentUserName };
        await onUpdateStudent({ teacher_notes: [...notes, note] });
        setNoteText('');
        setIsNoteFormOpen(false);
    };

    const handleDeleteNote = async (index: number) => {
        await onUpdateStudent({ teacher_notes: notes.filter((_, i) => i !== index) });
    };

    return (
        <div className="progress-card-stack">
            {/* Also shown from the live count, before an admin's browser has recorded the status. */}
            {(student.subscription_status === 'awaiting_renewal' || quotaUsage?.exceeded) && (
                <div className="quota-banner">
                    <AlertTriangle size={20} />
                    <div className="quota-banner-body">
                        <strong>انتهت جلسات هذا الشهر</strong>
                        <span>
                            {quotaUsage ? `تم استخدام ${toArabicDigits(quotaUsage.used)} من ${toArabicDigits(quotaUsage.quota)} جلسة.` : ''} بانتظار تأكيد الدفع والتجديد من الأدمن.
                        </span>
                    </div>
                    {canRenew && (
                        <button className="btn btn-primary btn-sm" onClick={handleConfirmRenewal} disabled={isRenewing}>
                            <CheckCircle2 size={16} />
                            {isRenewing ? 'جاري التأكيد...' : 'تأكيد الدفع والتجديد'}
                        </button>
                    )}
                </div>
            )}

            {/* Attendance calendar */}
            <div className="card progress-section">
                <div className="progress-section-header">
                    <h3><Calendar size={18} /> سجل الحضور</h3>
                    <div className="progress-month-nav">
                        <button className="btn-icon-sm" onClick={() => changeMonth(-1)}><ChevronRight size={16} /></button>
                        <span>{MONTH_NAMES[month]} {toArabicDigits(year)}</span>
                        <button className="btn-icon-sm" onClick={() => changeMonth(1)}><ChevronLeft size={16} /></button>
                    </div>
                </div>
                <div className="attendance-weekdays">
                    {WEEKDAY_LABELS.map((label) => <span key={label}>{label}</span>)}
                </div>
                <div className="attendance-grid">
                    {calendarCells.map((cell, idx) => {
                        if (!cell) return <span key={idx} className="attendance-cell attendance-empty" />;
                        const status = recordsByDate[cell.key];
                        const isFuture = cell.key > todayKey;
                        const isAllowed = isPackageDay(cell.key);
                        const isClickable = canManage && !isFuture && isAllowed;
                        return (
                            <button
                                key={cell.key}
                                type="button"
                                className={`attendance-cell attendance-${status || 'none'} ${isClickable ? 'clickable' : ''} ${!isAllowed ? 'attendance-not-scheduled' : ''}`}
                                onClick={() => handleDayClick(cell.key)}
                                disabled={!isClickable}
                                title={isAllowed ? cell.key : 'ليس من أيام باقة الطالب'}
                            >
                                {toArabicDigits(cell.day)}
                            </button>
                        );
                    })}
                </div>
                <div className="attendance-legend">
                    <span><i className="legend-dot legend-present" /> حاضر</span>
                    <span><i className="legend-dot legend-late" /> متأخر</span>
                    <span><i className="legend-dot legend-absent" /> غياب</span>
                </div>
            </div>

            {/* Awards */}
            <div className="card progress-section">
                <div className="progress-section-header">
                    {canManage && (
                        <button className="btn btn-sm btn-outline" onClick={() => setIsAwardFormOpen((v) => !v)}>
                            <Plus size={14} /> منح وسام
                        </button>
                    )}
                    <h3><Award size={18} /> الأوسمة</h3>
                </div>
                {isAwardFormOpen && (
                    <div className="progress-inline-form">
                        <input
                            type="text"
                            className="form-input"
                            placeholder="اسم الوسام (مثال: حافظ الجزء)"
                            value={awardTitle}
                            onChange={(e) => setAwardTitle(e.target.value)}
                        />
                        <input
                            type="text"
                            className="form-input"
                            placeholder="الوصف (مثال: إتمام جزء كامل)"
                            value={awardDescription}
                            onChange={(e) => setAwardDescription(e.target.value)}
                        />
                        <button className="btn btn-primary btn-sm" onClick={handleGrantAward}>حفظ</button>
                    </div>
                )}
                {awards.length === 0 ? (
                    <p className="progress-empty">لا توجد أوسمة بعد</p>
                ) : (
                    <div className="awards-list">
                        {awards.map((award) => (
                            <div key={award.id} className="award-item">
                                <div className="award-icon"><BookMarked size={20} /></div>
                                <div className="award-info">
                                    <span className="award-title">{award.title}</span>
                                    <span className="award-description">{award.description}</span>
                                </div>
                                {canManage && (
                                    <button className="btn-icon-sm" onClick={() => handleDeleteAward(award.id)}>
                                        <Trash2 size={14} />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Teacher notes */}
            <div className="card progress-section">
                <div className="progress-section-header">
                    {canManage && (
                        <button className="btn btn-sm btn-outline" onClick={() => setIsNoteFormOpen((v) => !v)}>
                            <Plus size={14} /> إضافة ملاحظة
                        </button>
                    )}
                    <h3><MessageSquarePlus size={18} /> ملاحظات المعلم</h3>
                </div>
                {isNoteFormOpen && (
                    <div className="progress-inline-form">
                        <div className="note-type-toggle">
                            <button
                                type="button"
                                className={noteType === 'success' ? 'active' : ''}
                                onClick={() => setNoteType('success')}
                            >
                                إيجابية
                            </button>
                            <button
                                type="button"
                                className={noteType === 'warning' ? 'active' : ''}
                                onClick={() => setNoteType('warning')}
                            >
                                تنبيه
                            </button>
                        </div>
                        <textarea
                            className="form-input"
                            rows={2}
                            placeholder="اكتب ملاحظة عن الطالب..."
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                        />
                        <button className="btn btn-primary btn-sm" onClick={handleAddNote}>حفظ</button>
                    </div>
                )}
                {notes.length === 0 ? (
                    <p className="progress-empty">لا توجد ملاحظات حالياً</p>
                ) : (
                    <div className="notes-list">
                        {[...notes].reverse().map((note, revIdx) => {
                            const index = notes.length - 1 - revIdx;
                            return (
                                <div key={index} className={`note-item note-${note.type}`}>
                                    {note.type === 'warning' ? <AlertCircle size={18} /> : <Star size={18} />}
                                    <div className="note-body">
                                        <div className="note-meta">
                                            <span className="note-author">{note.author || 'المعلم'}</span>
                                            <span className="note-time">{timeAgo(note.date)}</span>
                                        </div>
                                        <p>{note.text}</p>
                                    </div>
                                    {canManage && (
                                        <button className="btn-icon-sm" onClick={() => handleDeleteNote(index)}>
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default React.memo(StudentProgressCard);
