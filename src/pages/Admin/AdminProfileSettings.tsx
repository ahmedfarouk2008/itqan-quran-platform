import React, { useState } from 'react';
import { User, Mail, Phone, Lock, Save } from 'lucide-react';
import { updatePassword as firebaseUpdatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { useAuth } from '../../contexts/AuthContext';
import { isPasswordValid, PASSWORD_HINT } from '../../utils/passwordPolicy';
import { useToast } from '../../contexts/ToastContext';
import RecoveryEmailCard from '../Shared/RecoveryEmailCard';
import '../../styles/pages/profile-settings.css';

const AdminProfileSettings: React.FC = () => {
    const { user, profile, updateProfile } = useAuth();
    const { success, error: showError } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

    const [name, setName] = useState(profile?.name || '');
    const [email] = useState(profile?.email || '');
    const [phone, setPhone] = useState(profile?.phone || '');

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const handleSaveProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        const { error } = await updateProfile({ name, phone });

        if (error) {
            showError('حدث خطأ أثناء تحديث البيانات');
        } else {
            success('تم تحديث البيانات بنجاح');
        }
        setIsSaving(false);
    };

    const handleUpdatePassword = async (e: React.FormEvent) => {
        e.preventDefault();

        if (newPassword !== confirmPassword) {
            showError('كلمة المرور غير متطابقة');
            return;
        }
        if (!currentPassword) {
            showError('الرجاء إدخال كلمة المرور الحالية');
            return;
        }
        if (!isPasswordValid(newPassword)) {
            showError(`كلمة المرور الجديدة يجب أن تكون ${PASSWORD_HINT}`);
            return;
        }
        if (!user || !user.email) return;

        setIsUpdatingPassword(true);
        try {
            const credential = EmailAuthProvider.credential(user.email, currentPassword);
            await reauthenticateWithCredential(user, credential);
            await firebaseUpdatePassword(user, newPassword);

            success('تم تحديث كلمة المرور بنجاح');
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (err: unknown) {
            const firebaseError = err as { code?: string };
            if (firebaseError.code === 'auth/wrong-password' || firebaseError.code === 'auth/invalid-credential') {
                showError('كلمة المرور الحالية غير صحيحة');
            } else if (firebaseError.code === 'auth/too-many-requests') {
                showError('تم تجاوز عدد المحاولات المسموح بها. حاول لاحقاً');
            } else {
                showError('حدث خطأ أثناء تحديث كلمة المرور');
            }
        }
        setIsUpdatingPassword(false);
    };

    return (
        <div className="profile-settings-page animate-fadeIn">
            <header className="page-header">
                <h1 className="page-title">إعدادات الحساب</h1>
                <p className="page-subtitle">إدارة بيانات حساب الأدمن وكلمة المرور</p>
            </header>

            <div className="settings-grid">
                {/* Profile Info */}
                <div className="settings-card card">
                    <div className="card-header">
                        <h3>البيانات الشخصية</h3>
                    </div>
                    <div className="card-body">
                        <form onSubmit={handleSaveProfile} className="settings-form">
                            <div className="form-group">
                                <label>الاسم الكامل</label>
                                <div className="input-icon-wrapper">
                                    <User size={18} className="input-icon" />
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>البريد الإلكتروني</label>
                                <div className="input-icon-wrapper">
                                    <Mail size={18} className="input-icon" />
                                    <input
                                        type="email"
                                        className="form-input"
                                        value={email}
                                        disabled
                                    />
                                </div>
                                <span className="form-hint">لا يمكن تغيير البريد الإلكتروني</span>
                            </div>

                            <div className="form-group">
                                <label>رقم الهاتف</label>
                                <div className="input-icon-wrapper">
                                    <Phone size={18} className="input-icon" />
                                    <input
                                        type="tel"
                                        className="form-input"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
                                    />
                                </div>
                            </div>

                            <button type="submit" className="btn btn-primary w-full" disabled={isSaving}>
                                <Save size={18} />
                                <span>{isSaving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
                            </button>
                        </form>
                    </div>
                </div>

                {/* Security */}
                <div className="settings-card card">
                    <div className="card-header">
                        <h3>الأمان وكلمة المرور</h3>
                    </div>
                    <div className="card-body">
                        <form onSubmit={handleUpdatePassword} className="settings-form">
                            <div className="form-group">
                                <label>كلمة المرور الحالية</label>
                                <div className="input-icon-wrapper">
                                    <Lock size={18} className="input-icon" />
                                    <input
                                        type="password"
                                        className="form-input"
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>كلمة المرور الجديدة</label>
                                <div className="input-icon-wrapper">
                                    <Lock size={18} className="input-icon" />
                                    <input
                                        type="password"
                                        className="form-input"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                    />
                                </div>
                                <small style={{ color: 'var(--color-neutral-500)' }}>{PASSWORD_HINT}</small>
                            </div>

                            <div className="form-group">
                                <label>تأكيد كلمة المرور</label>
                                <div className="input-icon-wrapper">
                                    <Lock size={18} className="input-icon" />
                                    <input
                                        type="password"
                                        className="form-input"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                    />
                                </div>
                            </div>

                            <button type="submit" className="btn btn-secondary w-full" disabled={isUpdatingPassword}>
                                <Save size={18} />
                                <span>{isUpdatingPassword ? 'جاري التحديث...' : 'تحديث كلمة المرور'}</span>
                            </button>
                        </form>
                    </div>
                </div>

                <RecoveryEmailCard />
            </div>
        </div>
    );
};

export default React.memo(AdminProfileSettings);
