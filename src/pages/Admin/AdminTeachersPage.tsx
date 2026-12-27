import React, { useState } from 'react';
import { GraduationCap, Plus, Trash2, X } from 'lucide-react';
import { useTeachers } from '../../hooks';
import { useAuth } from '../../contexts/AuthContext';
import { isPasswordValid, PASSWORD_HINT } from '../../utils/passwordPolicy';
import { useToast } from '../../contexts/ToastContext';
import '../../styles/pages/admin.css';

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
const PHONE_REGEX = /^01[0-9]{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const AdminTeachersPage: React.FC = () => {
    const { teachers, isLoading, updateTeacher, deleteTeacher, refresh } = useTeachers();
    const { createTeacherAccount } = useAuth();
    const { success, error: showError } = useToast();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [form, setForm] = useState<{ name: string; username: string; phone: string; gender: 'male' | 'female' | ''; recoveryEmail: string; password: string }>({ name: '', username: '', phone: '', gender: '', recoveryEmail: '', password: '' });
    const [formError, setFormError] = useState<string | null>(null);

    const resetForm = () => {
        setForm({ name: '', username: '', phone: '', gender: '', recoveryEmail: '', password: '' });
        setFormError(null);
    };

    const handleAddTeacher = async (e: React.FormEvent) => {
        e.preventDefault();
        setFormError(null);

        if (!form.name.trim()) {
            setFormError('الاسم مطلوب');
            return;
        }
        if (!USERNAME_REGEX.test(form.username)) {
            setFormError('اسم المستخدم يجب أن يكون ٣-٢٠ حرف (إنجليزي وأرقام فقط)');
            return;
        }
        if (!PHONE_REGEX.test(form.phone)) {
            setFormError('رقم الهاتف يجب أن يكون رقم مصري صحيح (01xxxxxxxxx)');
            return;
        }
        if (!form.gender) {
            setFormError('برجاء اختيار النوع');
            return;
        }
        if (form.recoveryEmail.trim() && !EMAIL_REGEX.test(form.recoveryEmail.trim())) {
            setFormError('صيغة البريد الإلكتروني غير صحيحة');
            return;
        }
        if (!isPasswordValid(form.password)) {
            setFormError(`كلمة المرور يجب أن تكون ${PASSWORD_HINT}`);
            return;
        }

        setIsSubmitting(true);
        const { error } = await createTeacherAccount({
            ...form,
            gender: form.gender as 'male' | 'female',
            recoveryEmail: form.recoveryEmail.trim() || undefined,
        });
        setIsSubmitting(false);

        if (error) {
            setFormError(error.message);
            return;
        }

        success('تم إضافة المعلم بنجاح');
        setIsModalOpen(false);
        resetForm();
        refresh();
    };

    const handleToggleStatus = async (teacherId: string, currentStatus: string) => {
        const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
        const { error } = await updateTeacher(teacherId, { status: nextStatus as 'active' | 'inactive' });
        if (error) {
            showError('حدث خطأ أثناء تحديث حالة المعلم');
        } else {
            success(nextStatus === 'active' ? 'تم تفعيل المعلم' : 'تم تعطيل المعلم');
        }
    };

    const handleDelete = async (teacherId: string, name: string) => {
        if (!window.confirm(`هل أنت متأكد من حذف المعلم "${name}" نهائياً؟`)) return;
        const { error } = await deleteTeacher(teacherId);
        if (error) {
            showError('فشل حذف المعلم');
        } else {
            success('تم حذف المعلم بنجاح');
        }
    };

    return (
        <div className="admin-page animate-fadeIn">
            <header className="page-header">
                <div>
                    <h1 className="page-title">
                        <GraduationCap size={26} />
                        إدارة المعلمين
                    </h1>
                    <p className="page-subtitle">إجمالي {teachers.length} معلم</p>
                </div>
                <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
                    <Plus size={18} />
                    إضافة معلم
                </button>
            </header>

            <div className="card">
                {isLoading ? (
                    <div className="admin-empty-state">جاري التحميل...</div>
                ) : teachers.length === 0 ? (
                    <div className="admin-empty-state">لا يوجد معلمون بعد</div>
                ) : (
                    <div className="admin-table-wrapper">
                        <table className="admin-table">
                            <thead>
                                <tr>
                                    <th>الاسم</th>
                                    <th>رقم الهاتف</th>
                                    <th>الحالة</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {teachers.map((teacher) => (
                                    <tr key={teacher.id}>
                                        <td>{teacher.name}</td>
                                        <td dir="ltr">{teacher.phone || '—'}</td>
                                        <td>
                                            <span className={`badge ${teacher.status === 'active' ? 'badge-confirmed' : 'badge-cancelled'}`}>
                                                {teacher.status === 'active' ? 'نشط' : 'غير نشط'}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="admin-row-actions">
                                                <button
                                                    className="btn btn-sm btn-outline"
                                                    onClick={() => handleToggleStatus(teacher.id, teacher.status)}
                                                >
                                                    {teacher.status === 'active' ? 'تعطيل' : 'تفعيل'}
                                                </button>
                                                <button
                                                    className="btn btn-sm btn-outline"
                                                    onClick={() => handleDelete(teacher.id, teacher.name)}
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

            {isModalOpen && (
                <div className="admin-modal-overlay" onClick={() => { setIsModalOpen(false); resetForm(); }}>
                    <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h2>إضافة معلم جديد</h2>
                            <button className="btn btn-icon" onClick={() => { setIsModalOpen(false); resetForm(); }}>
                                <X size={20} />
                            </button>
                        </div>

                        {formError && <div className="auth-error" style={{ marginBottom: 'var(--space-4)' }}>{formError}</div>}

                        <form onSubmit={handleAddTeacher}>
                            <div className="form-group">
                                <label>الاسم الكامل</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>اسم المستخدم</label>
                                <input
                                    type="text"
                                    className="form-input"
                                    dir="ltr"
                                    value={form.username}
                                    onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>رقم الهاتف</label>
                                <input
                                    type="tel"
                                    className="form-input"
                                    dir="ltr"
                                    value={form.phone}
                                    onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/[^0-9]/g, '') })}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>النوع</label>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                    <button
                                        type="button"
                                        className="form-input"
                                        style={{
                                            cursor: 'pointer',
                                            borderColor: form.gender === 'male' ? '#10b981' : undefined,
                                            fontWeight: form.gender === 'male' ? 700 : 400,
                                        }}
                                        onClick={() => setForm({ ...form, gender: 'male' })}
                                    >
                                        ذكر
                                    </button>
                                    <button
                                        type="button"
                                        className="form-input"
                                        style={{
                                            cursor: 'pointer',
                                            borderColor: form.gender === 'female' ? '#10b981' : undefined,
                                            fontWeight: form.gender === 'female' ? 700 : 400,
                                        }}
                                        onClick={() => setForm({ ...form, gender: 'female' })}
                                    >
                                        أنثى
                                    </button>
                                </div>
                            </div>
                            <div className="form-group">
                                <label>البريد الإلكتروني (اختياري - لاسترجاع كلمة المرور)</label>
                                <input
                                    type="email"
                                    className="form-input"
                                    dir="ltr"
                                    value={form.recoveryEmail}
                                    onChange={(e) => setForm({ ...form, recoveryEmail: e.target.value })}
                                />
                            </div>
                            <div className="form-group">
                                <label>كلمة المرور المبدئية</label>
                                <input
                                    type="password"
                                    className="form-input"
                                    dir="ltr"
                                    value={form.password}
                                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                                    required
                                />
                            </div>

                            <div className="admin-modal-actions">
                                <button type="button" className="btn btn-outline" onClick={() => { setIsModalOpen(false); resetForm(); }}>
                                    إلغاء
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                                    {isSubmitting ? 'جاري الإضافة...' : 'إضافة المعلم'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default React.memo(AdminTeachersPage);
