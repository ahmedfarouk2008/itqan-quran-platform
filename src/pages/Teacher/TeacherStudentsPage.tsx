import React, { useState, useMemo } from 'react';
import {
    Users,
    Search,
    Filter,
    BookOpen,
    Calendar,
    ChevronLeft,
    Clock,
    Eye,
    Save,
    Trash2, // Import Trash2 icon
    Package,
} from 'lucide-react';
import { useStudents, useSessions } from '../../hooks'; // Import useSessions
import { useToast } from '../../contexts/ToastContext'; // Import useToast
import { useAuth } from '../../contexts/AuthContext';
import StudentProgressCard from '../Shared/StudentProgressCard';
import { PLAN_LABELS, WEEK_DAY_OPTIONS, dayLabels } from '../../utils/subscriptionQuota';
// UserLevel import removed
import '../../styles/pages/teacher-students.css';

// ==============================================
// Teacher Students Page - إدارة الطلاب
// ==============================================

interface TeacherStudentsPageProps {
    onNavigate: (page: string) => void;
}

interface Student {
    id: string;
    name: string;
    avatar: string | null;
    juz: number;
    lastSession: string;
    nextSession: string | null;
    totalSessions: number;
    rating: number;
    status: 'active' | 'inactive';
    trend: 'up' | 'down' | 'stable';
    joinedAt: string;
    currentSurah: string;
    currentAyah: number;
}

// ... (imports remain the same)

const TeacherStudentsPage: React.FC<TeacherStudentsPageProps> = ({ onNavigate }) => {
    const { students: firebaseStudents, isLoading: studentsLoading, updateStudent, deleteStudent } = useStudents();
    const { sessions, isLoading: sessionsLoading } = useSessions(); // Fetch sessions
    const { profile: authProfile } = useAuth();
    const { success, error: showError } = useToast();
    const isLoading = studentsLoading || sessionsLoading;

    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState<'all' | 'active' | 'inactive'>('all');
    const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
    const [isProposingPackage, setIsProposingPackage] = useState(false);
    const [packageForm, setPackageForm] = useState<{ plan: 'plan_8' | 'plan_4'; days: string[]; time: string }>({ plan: 'plan_4', days: [], time: '' });

    // Map Firebase profiles to local Student interface
    const students: Student[] = useMemo(() => {
        return firebaseStudents.map(p => {
            // Calculate session stats dynamically
            const studentSessions = sessions.filter(s =>
                s.student_id === p.id &&
                (s.status === 'مكتملة' || (s.status === 'مؤكدة' && new Date(s.scheduled_at) < new Date()))
            );
            const totalSessions = studentSessions.length;

            // Find last session date
            const lastSessionDate = studentSessions.length > 0
                ? studentSessions.reduce((latest, current) =>
                    new Date(current.scheduled_at) > new Date(latest.scheduled_at) ? current : latest
                ).scheduled_at
                : null;

            return {
                id: p.id,
                name: p.name,
                avatar: p.avatar_url,
                juz: p.memorized_ayahs || 1, // Using memorized_ayahs to store Juz number
                lastSession: lastSessionDate ? new Date(lastSessionDate).toLocaleDateString('ar-EG') : 'غير محدد',
                nextSession: null, // Could also calculate next session from 'upcomingSessions' if needed
                totalSessions: totalSessions,
                rating: p.rating || 0,
                status: (p.status === 'new' ? 'active' : p.status) as 'active' | 'inactive' || 'active',
                trend: 'stable' as const,
                joinedAt: p.created_at ? new Date(p.created_at).toLocaleDateString('ar-EG') : 'غير محدد',
                currentSurah: p.current_surah || 'لم يبدأ',
                currentAyah: p.current_ayah ?? 0, // Change default to 0
            };
        });
    }, [firebaseStudents, sessions]);

    const selectedStudent = useMemo(() =>
        students.find(s => s.id === selectedStudentId) || null,
        [students, selectedStudentId]);

    const selectedProfile = useMemo(() =>
        firebaseStudents.find(p => p.id === selectedStudentId) || null,
        [firebaseStudents, selectedStudentId]);

    const filteredStudents = students.filter((student) => {
        const matchesSearch = student.name.includes(searchQuery);
        const matchesFilter = filterStatus === 'all' || student.status === filterStatus;
        return matchesSearch && matchesFilter;
    });

    const stats = {
        total: students.length,
        active: students.filter((s) => s.status === 'active').length,
        inactive: students.filter((s) => s.status === 'inactive').length,
    };

    // ... (helper functions getStatusBadge, getTrendIcon remain the same)

    const getStatusBadge = (status: Student['status']) => {
        switch (status) {
            case 'active':
                return <span className="status-badge active">نشط</span>;
            case 'inactive':
                return <span className="status-badge inactive">غير نشط</span>;
            default:
                return <span className="status-badge active">نشط</span>;
        }
    };



    // Local state for editing form
    const [editForm, setEditForm] = useState<{
        currentSurah: string;
        currentAyah: number | ''; // Allow empty string
        juz: number;
        status: 'active' | 'inactive';
    } | null>(null);

    // Initialize edit form when student is selected
    React.useEffect(() => {
        if (selectedStudent) {
            setEditForm({
                currentSurah: selectedStudent.currentSurah,
                currentAyah: selectedStudent.currentAyah,
                juz: selectedStudent.juz,
                status: selectedStudent.status,
            });
        }
    }, [selectedStudent]);

    const handleSave = async () => {
        if (!selectedStudent || !editForm) return;

        const updates: any = {
            current_surah: editForm.currentSurah,
            current_ayah: editForm.currentAyah === '' ? 0 : Number(editForm.currentAyah), // Default to 0
            memorized_ayahs: Number(editForm.juz),
            status: editForm.status
        };

        const { error } = await updateStudent(selectedStudent.id, updates);

        if (error) {
            console.error('Failed to update student:', error);
            showError('حدث خطأ أثناء حفظ التغييرات');
            return; // Do not close modal
        }

        success('تم حفظ التغييرات بنجاح');
        // Close modal after save
        setSelectedStudentId(null);
    };

    const openProposePackage = () => {
        setPackageForm({
            plan: selectedProfile?.subscription?.plan || 'plan_4',
            days: selectedProfile?.subscription?.days || [],
            time: selectedProfile?.subscription?.time || '',
        });
        setIsProposingPackage(true);
    };

    const togglePackageDay = (day: string) => {
        setPackageForm((prev) => ({
            ...prev,
            days: prev.days.includes(day) ? prev.days.filter((d) => d !== day) : [...prev.days, day],
        }));
    };

    const handleProposePackage = async () => {
        if (!selectedProfile || packageForm.days.length === 0 || !packageForm.time) {
            showError('اختر الأيام والوقت');
            return;
        }

        const { error } = await updateStudent(selectedProfile.id, {
            pending_package_change: {
                plan: packageForm.plan,
                days: packageForm.days,
                time: packageForm.time,
                requested_by: authProfile?.name || 'المعلم',
                requested_at: new Date().toISOString(),
            },
        });

        if (error) showError('حدث خطأ أثناء إرسال طلب التعديل');
        else {
            success('تم إرسال طلب التعديل للأدمن للموافقة');
            setIsProposingPackage(false);
        }
    };

    return (
        <div className="teacher-students-page">
            {/* Header */}
            <div className="page-header">
                <div className="header-content">
                    <h1>
                        <Users size={28} />
                        إدارة الطلاب
                    </h1>
                    <p>إجمالي {stats.total} طالب</p>
                </div>
            </div>

            {/* Stats */}
            <div className="students-stats">
                <div className={`stat-item ${filterStatus === 'all' ? 'active' : ''}`} onClick={() => setFilterStatus('all')}>
                    <span className="stat-value">{stats.total}</span>
                    <span className="stat-label">الكل</span>
                </div>
                <div className={`stat-item ${filterStatus === 'active' ? 'active' : ''}`} onClick={() => setFilterStatus('active')}>
                    <span className="stat-value">{stats.active}</span>
                    <span className="stat-label">نشط</span>
                </div>
                <div className={`stat-item ${filterStatus === 'inactive' ? 'active' : ''}`} onClick={() => setFilterStatus('inactive')}>
                    <span className="stat-value">{stats.inactive}</span>
                    <span className="stat-label">غير نشط</span>
                </div>
            </div>

            {/* Search & Filter */}
            <div className="search-filter-bar">
                <div className="search-input">
                    <Search size={20} />
                    <input
                        type="text"
                        placeholder="ابحث عن طالب..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                    />
                </div>
                <button className="filter-btn">
                    <Filter size={20} />
                    فلتر
                </button>
            </div>

            {/* Students Grid */}
            <div className="students-grid">
                {filteredStudents.length === 0 && !isLoading ? (
                    <div className="empty-state" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px' }}>
                        <Users size={48} style={{ margin: '0 auto 16px', opacity: 0.5 }} />
                        <h3>لا يوجد طالبات</h3>
                        <p>لم يتم العثور على طالبات تطابق بحثك حالياً</p>
                    </div>
                ) : filteredStudents.map((student) => (
                    <div
                        key={student.id}
                        className="student-card"
                        onClick={() => setSelectedStudentId(student.id)}
                        style={{ cursor: 'pointer' }}
                    >
                        {/* Status Badge - Absolute Positioned */}
                        <div className="card-status-badge">
                            {getStatusBadge(student.status)}
                        </div>

                        <div className="card-header centered">
                            <div className="student-avatar large">
                                {student.avatar ? (
                                    <img width={50} height={50} src={student.avatar} alt={student.name} loading="lazy" />
                                ) : (
                                    student.name.charAt(0)
                                )}
                            </div>
                            <div className="student-info centered">
                                <h3>{student.name}</h3>
                                {/* Level badge removed */}
                            </div>
                        </div>

                        {/* Progress Section Removed as requested */}

                        <div className="student-stats centered-grid">
                            <div className="stat">
                                <Calendar size={18} />
                                <span>{student.totalSessions} جلسة</span>
                            </div>
                            <div className="stat">
                                <BookOpen size={18} />
                                <span>الجزء {student.juz}</span>
                            </div>
                        </div>

                        <div className="session-info centered">
                            {student.nextSession ? (
                                <div className="next-session highlight">
                                    <Clock size={16} />
                                    <span>القادمة: {student.nextSession}</span>
                                </div>
                            ) : (
                                <div className="last-session dimmed">
                                    <Clock size={16} />
                                    <span>آخر جلسة: {student.lastSession}</span>
                                </div>
                            )}
                        </div>

                        <div className="card-actions">
                            <button className="action-btn primary full-width">
                                <Eye size={18} />
                                عرض التفاصيل
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* Student Detail Modal */}
            {selectedStudent && editForm && (
                <div className="modal-overlay" onClick={() => setSelectedStudentId(null)}>
                    <div className="student-detail-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            {/* Header content */}
                            <div className="student-info">
                                <h2>{selectedStudent.name}</h2>
                                {/* Level badge removed */}
                                {getStatusBadge(editForm.status)}
                            </div>
                            <button className="close-btn" onClick={() => setSelectedStudentId(null)}>
                                <ChevronLeft size={24} />
                            </button>
                        </div>

                        <div className="modal-content">
                            <div className="detail-section">
                                <h3>إحصائيات التقدم</h3>
                                <div className="detail-stats">
                                    <div className="detail-stat">
                                        <Calendar size={20} />
                                        <div>
                                            <span className="value">
                                                {sessions.filter(s =>
                                                    s.student_id === selectedStudent.id &&
                                                    (s.status === 'مكتملة' || (s.status === 'مؤكدة' && new Date(s.scheduled_at) < new Date()))
                                                ).length}
                                            </span>
                                            <span className="label">جلسة مكتملة</span>
                                        </div>
                                    </div>
                                    <div className="detail-stat">
                                        <BookOpen size={20} />
                                        <div>
                                            <span className="value">{selectedStudent.juz}</span>
                                            <span className="label">الجزء الحالي</span>
                                        </div>
                                    </div>

                                </div>
                            </div>
                        </div>

                        <h3>معلومات الانضمام</h3>
                        <p>انضم {selectedStudent.joinedAt}</p>

                        <div className="detail-section">
                            <h3>تعديل البيانات</h3>
                            <div className="edit-form grid grid-cols-2 gap-4">
                                <div className="form-group">
                                    <label>السورة الحالية</label>
                                    <input
                                        type="text"
                                        className="form-input w-full p-2 border rounded"
                                        value={editForm.currentSurah}
                                        onChange={(e) => setEditForm({ ...editForm, currentSurah: e.target.value })}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>الآية الحالية</label>
                                    <input
                                        type="number"
                                        min="0"
                                        className="form-input w-full p-2 border rounded"
                                        value={editForm.currentAyah}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (val === '') {
                                                setEditForm({ ...editForm, currentAyah: '' });
                                            } else {
                                                const num = parseInt(val);
                                                if (!isNaN(num) && num >= 0) {
                                                    setEditForm({ ...editForm, currentAyah: num });
                                                }
                                            }
                                        }}
                                    />
                                </div>
                                <div className="form-group">
                                    <label>الجزء رقم</label>
                                    <select
                                        className="form-input w-full p-2 border rounded"
                                        value={editForm.juz}
                                        onChange={(e) => setEditForm({ ...editForm, juz: parseInt(e.target.value) })}
                                    >
                                        {Array.from({ length: 30 }, (_, i) => i + 1).map(num => (
                                            <option key={num} value={num}>{num}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label>الحالة</label>
                                    <select
                                        className="form-input w-full p-2 border rounded"
                                        value={editForm.status}
                                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value as any })}
                                    >
                                        <option value="active">نشط</option>
                                        <option value="inactive">غير نشط</option>
                                    </select>
                                </div>
                                {/* Level select removed */}

                                <div className="mt-4 flex justify-end">
                                    <button style={{ color: '#333', fontSize: '20px' }}
                                        className="action-btn primary w-full text-center justify-center py-3 text-lg font-bold"
                                        onClick={handleSave}
                                    >
                                        <Save size={20} />
                                        حفظ التغييرات
                                    </button>
                                </div>

                                <div className="mt-4 pt-4 border-t border-red-100">
                                    <button
                                        className="action-btn w-full text-center justify-center py-3 text-red-600 hover:bg-red-50 border border-red-200"
                                        onClick={async () => {
                                            if (window.confirm('هل أنت متأكد من حذف هذا الطالب نهائياً؟ لا يمكن التراجع عن هذا الإجراء.')) {
                                                const { error } = await deleteStudent(selectedStudent.id);
                                                if (error) {
                                                    showError('فشل حذف الطالب');
                                                } else {
                                                    success('تم حذف الطالب بنجاح');
                                                    setSelectedStudentId(null);
                                                }
                                            }
                                        }}
                                    >
                                        <Trash2 size={20} />
                                        حذف الطالب نهائياً
                                    </button>
                                </div>
                            </div>
                        </div>

                        {selectedProfile && (
                            <div className="detail-section">
                                <h3>الباقة</h3>
                                <div className="text-sm bg-gray-50 p-3 rounded mb-2">
                                    {selectedProfile.subscription ? (
                                        <>
                                            <p style={{ margin: 0, fontWeight: 700 }}>{PLAN_LABELS[selectedProfile.subscription.plan]}</p>
                                            <p style={{ margin: '4px 0 0' }}>{dayLabels(selectedProfile.subscription.days)} — الساعة {selectedProfile.subscription.time}</p>
                                        </>
                                    ) : (
                                        <p style={{ margin: 0 }}>لا توجد باقة مُعيَّنة بعد — الأدمن هو من يعيّنها</p>
                                    )}
                                    {selectedProfile.pending_package_change && (
                                        <p style={{ margin: '8px 0 0', color: '#92400e' }}>
                                            يوجد طلب تعديل معلّق بانتظار موافقة الأدمن
                                        </p>
                                    )}
                                </div>

                                {!isProposingPackage ? (
                                    <button className="btn btn-sm btn-outline" onClick={openProposePackage} disabled={!!selectedProfile.pending_package_change}>
                                        <Package size={14} /> اقتراح تعديل على الباقة
                                    </button>
                                ) : (
                                    <div className="progress-inline-form" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        <select
                                            className="form-input w-full p-2 border rounded"
                                            value={packageForm.plan}
                                            onChange={(e) => setPackageForm({ ...packageForm, plan: e.target.value as 'plan_8' | 'plan_4' })}
                                        >
                                            <option value="plan_4">{PLAN_LABELS.plan_4}</option>
                                            <option value="plan_8">{PLAN_LABELS.plan_8}</option>
                                        </select>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                                            {WEEK_DAY_OPTIONS.map((opt) => (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    className="form-input"
                                                    style={{
                                                        cursor: 'pointer',
                                                        borderColor: packageForm.days.includes(opt.value) ? '#10b981' : undefined,
                                                        fontWeight: packageForm.days.includes(opt.value) ? 700 : 400,
                                                    }}
                                                    onClick={() => togglePackageDay(opt.value)}
                                                >
                                                    {opt.label}
                                                </button>
                                            ))}
                                        </div>
                                        <input
                                            type="time"
                                            className="form-input w-full p-2 border rounded"
                                            value={packageForm.time}
                                            onChange={(e) => setPackageForm({ ...packageForm, time: e.target.value })}
                                        />
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button className="btn btn-sm btn-outline" onClick={() => setIsProposingPackage(false)}>إلغاء</button>
                                            <button className="btn btn-primary btn-sm" onClick={handleProposePackage}>إرسال الطلب</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {selectedProfile && (
                            <div className="detail-section">
                                <StudentProgressCard
                                    student={selectedProfile}
                                    canManage
                                    currentUserName={authProfile?.name || 'المعلم'}
                                    onUpdateStudent={(updates) => updateStudent(selectedStudent.id, updates)}
                                />
                            </div>
                        )}

                        <div className="modal-actions">
                            <button className="action-btn primary" onClick={() => onNavigate('teacher-sessions')}>
                                <Calendar size={18} />
                                جدولة جلسة
                            </button>
                            <button className="action-btn" onClick={() => onNavigate('teacher-homework')}>
                                <BookOpen size={18} />
                                إضافة واجب
                            </button>
                            <button className="action-btn" onClick={() => onNavigate('teacher-homework')}>
                                <BookOpen size={18} />
                                متابعة الحفظ
                            </button>
                        </div>
                    </div>
                </div >
            )}
        </div >
    );
};

export default React.memo(TeacherStudentsPage);
