import React, { useMemo } from 'react';
import { LayoutDashboard, GraduationCap, Users, UserX } from 'lucide-react';
import { useTeachers, useStudents } from '../../hooks';
import '../../styles/pages/admin.css';

interface AdminDashboardProps {
    onNavigate: (tab: string) => void;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
    const { teachers, isLoading: teachersLoading } = useTeachers();
    const { students, isLoading: studentsLoading } = useStudents();
    const isLoading = teachersLoading || studentsLoading;

    const unassignedCount = useMemo(
        () => students.filter(s => !s.teacher_id).length,
        [students]
    );

    return (
        <div className="admin-page animate-fadeIn">
            <header className="page-header">
                <div>
                    <h1 className="page-title">
                        <LayoutDashboard size={26} />
                        لوحة تحكم الأدمن
                    </h1>
                    <p className="page-subtitle">نظرة عامة على المنصة</p>
                </div>
            </header>

            <div className="admin-stats-grid">
                <div className="admin-stat-card card">
                    <GraduationCap size={22} />
                    <span className="admin-stat-value">{isLoading ? '—' : teachers.length}</span>
                    <span className="admin-stat-label">معلم</span>
                </div>
                <div className="admin-stat-card card">
                    <Users size={22} />
                    <span className="admin-stat-value">{isLoading ? '—' : students.length}</span>
                    <span className="admin-stat-label">طالب</span>
                </div>
                <div
                    className="admin-stat-card card"
                    style={{ cursor: 'pointer' }}
                    onClick={() => onNavigate('admin-students')}
                >
                    <UserX size={22} />
                    <span className="admin-stat-value">{isLoading ? '—' : unassignedCount}</span>
                    <span className="admin-stat-label">طالب بدون معلم</span>
                </div>
            </div>

            <div className="card card-body" style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
                <button className="btn btn-primary" onClick={() => onNavigate('admin-teachers')}>
                    إدارة المعلمين
                </button>
                <button className="btn btn-secondary" onClick={() => onNavigate('admin-students')}>
                    إدارة الطلاب
                </button>
            </div>
        </div>
    );
};

export default React.memo(AdminDashboard);
