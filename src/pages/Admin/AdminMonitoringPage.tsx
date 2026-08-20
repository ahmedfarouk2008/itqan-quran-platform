import React, { useMemo, useState } from 'react';
import { Activity, Users, GraduationCap, X } from 'lucide-react';
import { useStudents, useTeachers, useAllSessions, useQuotaWatcher } from '../../hooks';
import { useAuth } from '../../contexts/AuthContext';
import { Session } from '../../lib/firebase';
import { computeSessionStats, regularityRate, SessionStatsCounts } from '../../utils/sessionStats';
import StudentProgressCard from '../Shared/StudentProgressCard';
import '../../styles/pages/admin.css';

type ViewMode = 'students' | 'teachers';

const RegularityBadge: React.FC<{ stats: SessionStatsCounts }> = ({ stats }) => {
    const rate = regularityRate(stats);
    if (rate === null) return <span className="badge">لا توجد بيانات</span>;
    const badgeClass = rate >= 80 ? 'badge-confirmed' : rate >= 50 ? 'badge-pending' : 'badge-cancelled';
    return <span className={`badge ${badgeClass}`}>{rate}%</span>;
};

const AdminMonitoringPage: React.FC = () => {
    const { students, isLoading: studentsLoading, updateStudent } = useStudents();
    const { teachers, isLoading: teachersLoading } = useTeachers();
    const { sessions, isLoading: sessionsLoading } = useAllSessions();
    const { profile: authProfile } = useAuth();
    const [view, setView] = useState<ViewMode>('students');
    const [viewingStudentId, setViewingStudentId] = useState<string | null>(null);

    const isLoading = studentsLoading || teachersLoading || sessionsLoading;

    useQuotaWatcher(students, sessions, !isLoading);

    const sessionsByStudent = useMemo(() => {
        const map = new Map<string, Session[]>();
        for (const session of sessions) {
            const list = map.get(session.student_id) || [];
            list.push(session);
            map.set(session.student_id, list);
        }
        return map;
    }, [sessions]);

    const sessionsByTeacher = useMemo(() => {
        const map = new Map<string, Session[]>();
        for (const session of sessions) {
            const list = map.get(session.teacher_id) || [];
            list.push(session);
            map.set(session.teacher_id, list);
        }
        return map;
    }, [sessions]);

    const teacherNameById = useMemo(() => {
        const map = new Map<string, string>();
        for (const teacher of teachers) map.set(teacher.id, teacher.name);
        return map;
    }, [teachers]);

    const studentCountByTeacher = useMemo(() => {
        const map = new Map<string, number>();
        for (const student of students) {
            if (!student.teacher_id) continue;
            map.set(student.teacher_id, (map.get(student.teacher_id) || 0) + 1);
        }
        return map;
    }, [students]);

    const viewingStudent = useMemo(() =>
        students.find((s) => s.id === viewingStudentId) || null,
        [students, viewingStudentId]);

    return (
        <div className="admin-page animate-fadeIn">
            <header className="page-header">
                <div>
                    <h1 className="page-title">
                        <Activity size={26} />
                        متابعة الأداء
                    </h1>
                    <p className="page-subtitle">تقدّم الطلاب وانتظامهم، وحصص المعلمين المنفَّذة والمُعتذَر عنها والفائتة</p>
                </div>
                <div className="admin-view-toggle">
                    <button
                        className={`btn btn-sm ${view === 'students' ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => setView('students')}
                    >
                        <Users size={16} />
                        الطلاب
                    </button>
                    <button
                        className={`btn btn-sm ${view === 'teachers' ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => setView('teachers')}
                    >
                        <GraduationCap size={16} />
                        المعلمون
                    </button>
                </div>
            </header>

            <div className="card">
                {isLoading ? (
                    <div className="admin-empty-state">جاري التحميل...</div>
                ) : view === 'students' ? (
                    students.length === 0 ? (
                        <div className="admin-empty-state">لا يوجد طلاب بعد</div>
                    ) : (
                        <div className="admin-table-wrapper">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>الطالب</th>
                                        <th>المعلم</th>
                                        <th>التقدّم الحالي</th>
                                        <th>الجزء المحفوظ</th>
                                        <th>نُفّذت</th>
                                        <th>اعتذر</th>
                                        <th>فاتت</th>
                                        <th>الانتظام</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {students.map((student) => {
                                        const stats = computeSessionStats(sessionsByStudent.get(student.id) || []);
                                        return (
                                            <tr key={student.id}>
                                                <td>{student.name}</td>
                                                <td>{student.teacher_id ? (teacherNameById.get(student.teacher_id) || '—') : 'بدون تعيين'}</td>
                                                <td>{student.current_surah ? `${student.current_surah} : ${student.current_ayah ?? 0}` : 'لم يبدأ'}</td>
                                                <td>{student.memorized_ayahs ? `الجزء ${student.memorized_ayahs}` : '—'}</td>
                                                <td>{stats.completed}</td>
                                                <td>{stats.excused}</td>
                                                <td>{stats.missed}</td>
                                                <td><RegularityBadge stats={stats} /></td>
                                                <td>
                                                    <button className="btn btn-sm btn-outline" onClick={() => setViewingStudentId(student.id)}>
                                                        عرض
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )
                ) : teachers.length === 0 ? (
                    <div className="admin-empty-state">لا يوجد معلمون بعد</div>
                ) : (
                    <div className="admin-table-wrapper">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>المعلم</th>
                                    <th>عدد الطلاب</th>
                                    <th>نُفّذت</th>
                                    <th>اعتذر عنها</th>
                                    <th>فاتته</th>
                                    <th>الانتظام</th>
                                </tr>
                            </thead>
                            <tbody>
                                {teachers.map((teacher) => {
                                    const stats = computeSessionStats(sessionsByTeacher.get(teacher.id) || []);
                                    return (
                                        <tr key={teacher.id}>
                                            <td>{teacher.name}</td>
                                            <td>{studentCountByTeacher.get(teacher.id) || 0}</td>
                                            <td>{stats.completed}</td>
                                            <td>{stats.excused}</td>
                                            <td>{stats.missed}</td>
                                            <td><RegularityBadge stats={stats} /></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {viewingStudent && (
                <div className="admin-modal-overlay" onClick={() => setViewingStudentId(null)}>
                    <div className="admin-modal admin-modal-lg" onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
                            <h2>{viewingStudent.name}</h2>
                            <button className="btn btn-icon" onClick={() => setViewingStudentId(null)}>
                                <X size={20} />
                            </button>
                        </div>
                        <StudentProgressCard
                            student={viewingStudent}
                            canManage
                            canRenew
                            currentUserName={authProfile?.name || 'الأدمن'}
                            onUpdateStudent={(updates) => updateStudent(viewingStudent.id, updates)}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

export default React.memo(AdminMonitoringPage);
