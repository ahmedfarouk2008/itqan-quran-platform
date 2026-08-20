import React, { useState } from 'react';
import { Users, Trash2, Package, X, Check } from 'lucide-react';
import { useStudents, useTeachers } from '../../hooks';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { PLAN_LABELS, PLAN_QUOTAS, WEEK_DAY_OPTIONS, dayLabels } from '../../utils/subscriptionQuota';
import '../../styles/pages/admin.css';

const AdminStudentsPage: React.FC = () => {
    const { students, isLoading, updateStudent, deleteStudent } = useStudents();
    const { teachers } = useTeachers();
    const { profile: authProfile } = useAuth();
    const { success, error: showError } = useToast();
    const [savingId, setSavingId] = useState<string | null>(null);
    const [packageStudentId, setPackageStudentId] = useState<string | null>(null);
    const [form, setForm] = useState<{ plan: 'plan_8' | 'plan_4'; days: string[]; time: string }>({ plan: 'plan_4', days: [], time: '' });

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

    const openPackageModal = (studentId: string) => {
        const student = students.find((s) => s.id === studentId);
        setForm({
            plan: student?.subscription?.plan || 'plan_4',
            days: student?.subscription?.days || [],
            time: student?.subscription?.time || '',
        });
        setPackageStudentId(studentId);
    };

    const toggleDay = (day: string) => {
        setForm((prev) => ({
            ...prev,
            days: prev.days.includes(day) ? prev.days.filter((d) => d !== day) : [...prev.days, day],
        }));
    };

    const handleSavePackage = async () => {
        if (!packageStudentId) return;
        if (form.days.length === 0 || !form.time) {
            showError('اختر الأيام والوقت');
            return;
        }

        const { error } = await updateStudent(packageStudentId, {
            subscription: {
                plan: form.plan,
                days: form.days,
                time: form.time,
                set_by: authProfile?.name || 'الأدمن',
                set_at: new Date().toISOString(),
            },
            pending_package_change: null,
        });

        if (error) {
            showError('حدث خطأ أثناء حفظ الباقة');
        } else {
            success('تم حفظ الباقة');
            setPackageStudentId(null);
        }
    };

    const handleApprovePendingChange = async (studentId: string) => {
        const student = students.find((s) => s.id === studentId);
        if (!student?.pending_package_change) return;

        const { plan, days, time, requested_by } = student.pending_package_change;
        const { error } = await updateStudent(studentId, {
            subscription: { plan, days, time, set_by: requested_by, set_at: new Date().toISOString() },
            pending_package_change: null,
        });

        if (error) showError('حدث خطأ أثناء قبول التعديل');
        else success('تم قبول تعديل الباقة');
    };

    const handleRejectPendingChange = async (studentId: string) => {
        const { error } = await updateStudent(studentId, { pending_package_change: null });
        if (error) showError('حدث خطأ أثناء رفض التعديل');
        else success('تم رفض التعديل');
    };

    const packageStudent = students.find((s) => s.id === packageStudentId) || null;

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
                                    <th>الباقة</th>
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
                                            <button className="btn btn-sm btn-outline" onClick={() => openPackageModal(student.id)}>
                                                <Package size={14} />
                                                {student.subscription ? PLAN_LABELS[student.subscription.plan] : 'بدون باقة'}
                                                {student.pending_package_change && <span className="badge badge-pending" style={{ marginRight: 6 }}>طلب معلّق</span>}
                                            </button>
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

            {packageStudent && (
                <div className="admin-modal-overlay" onClick={() => setPackageStudentId(null)}>
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h2>باقة {packageStudent.name}</h2>
                            <button className="btn btn-icon" onClick={() => setPackageStudentId(null)}>
                                <X size={20} />
                            </button>
                        </div>

                        {packageStudent.pending_package_change && (
                            <div className="admin-empty-state" style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 'var(--radius-md)', padding: 'var(--space-4)', marginBottom: 'var(--space-4)', textAlign: 'right' }}>
                                <p style={{ margin: 0, fontWeight: 700 }}>طلب تعديل من {packageStudent.pending_package_change.requested_by}</p>
                                <p style={{ margin: '4px 0' }}>
                                    {PLAN_LABELS[packageStudent.pending_package_change.plan]} — {dayLabels(packageStudent.pending_package_change.days)} الساعة {packageStudent.pending_package_change.time}
                                </p>
                                <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
                                    <button className="btn btn-primary btn-sm" onClick={() => handleApprovePendingChange(packageStudent.id)}>
                                        <Check size={14} /> قبول
                                    </button>
                                    <button className="btn btn-sm btn-outline" onClick={() => handleRejectPendingChange(packageStudent.id)}>
                                        رفض
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="form-group">
                            <label>الباقة</label>
                            <select value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value as 'plan_8' | 'plan_4' })}>
                                <option value="plan_4">{PLAN_LABELS.plan_4}</option>
                                <option value="plan_8">{PLAN_LABELS.plan_8}</option>
                            </select>
                            <span className="form-hint">{PLAN_QUOTAS[form.plan]} جلسات شهريًا</span>
                        </div>

                        <div className="form-group">
                            <label>الأيام الثابتة</label>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                                {WEEK_DAY_OPTIONS.map((opt) => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        className="form-input"
                                        style={{
                                            cursor: 'pointer',
                                            borderColor: form.days.includes(opt.value) ? '#10b981' : undefined,
                                            fontWeight: form.days.includes(opt.value) ? 700 : 400,
                                        }}
                                        onClick={() => toggleDay(opt.value)}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>الوقت الثابت</label>
                            <input type="time" className="form-input" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                        </div>

                        <div className="admin-modal-actions">
                            <button className="btn btn-outline" onClick={() => setPackageStudentId(null)}>إلغاء</button>
                            <button className="btn btn-primary" onClick={handleSavePackage}>حفظ الباقة</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default React.memo(AdminStudentsPage);
