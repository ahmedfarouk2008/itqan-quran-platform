import React, { useState } from 'react';
import { Users, Trash2 } from 'lucide-react';
import { useStudents, useTeachers } from '../../hooks';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/admin.css';

const AdminStudentsPage: React.FC = () => {
    const { students, isLoading, updateStudent, deleteStudent } = useStudents();
    const { teachers } = useTeachers();
    const { success, error: showError } = useToast();
    const [savingId, setSavingId] = useState<string | null>(null);

    const handleAssign = async (studentId: string, teacherId: string) => {
        setSavingId(studentId);
        const { error } = await updateStudent(studentId, { teacher_id: teacherId || null });
        setSavingId(null);

        if (error) {
            showError('حدث خطأ أثناء تعيين المعلم');
        } else {
            success('تم تحديث تعيين المعلم');
        }
    };

    const handleDelete = async (studentId: string, name: string) => {
        if (!window.confirm(`هل أنت متأكد من حذف الطالب "${name}" نهائياً؟`)) return;
        const { error } = await deleteStudent(studentId);
        if (error) {
            showError('فشل حذف الطالب');
        } else {
            success('تم حذف الطالب بنجاح');
        }
    };

    return (
        <div className="admin-page animate-fadeIn">
            <header className="page-header">
                <div>
                    <h1 className="page-title">
                        <Users size={26} />
                        إدارة الطلاب
                    </h1>
                    <p className="page-subtitle">إجمالي {students.length} طالب</p>
                </div>
            </header>

            <div className="card">
                {isLoading ? (
                    <div className="admin-empty-state">جاري التحميل...</div>
                ) : students.length === 0 ? (
                    <div className="admin-empty-state">لا يوجد طلاب بعد</div>
                ) : (
                    <div className="admin-table-wrapper">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>الاسم</th>
                                    <th>رقم الهاتف</th>
                                    <th>المعلم المسؤول</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {students.map((student) => (
                                    <tr key={student.id}>
                                        <td>{student.name}</td>
                                        <td dir="ltr">{student.phone || '—'}</td>
                                        <td>
                                            <select
                                                value={student.teacher_id || ''}
                                                disabled={savingId === student.id}
                                                onChange={(e) => handleAssign(student.id, e.target.value)}
                                            >
                                                <option value="">بدون تعيين</option>
                                                {teachers.map((teacher) => (
                                                    <option key={teacher.id} value={teacher.id}>
                                                        {teacher.name}{teacher.status === 'inactive' ? ' (غير نشط)' : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                        <td>
                                            <div className="admin-row-actions">
                                                <button
                                                    className="btn btn-sm btn-outline"
                                                    onClick={() => handleDelete(student.id, student.name)}
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default React.memo(AdminStudentsPage);
