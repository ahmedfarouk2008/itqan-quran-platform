import React, { useState } from 'react';
import {
    User,
    Mail,
    Phone,
    Lock,
    Save,
    Camera,
    BookOpen
} from 'lucide-react';
import { updatePassword as firebaseUpdatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import { useAuth } from '../../contexts/AuthContext';
import { isPasswordValid, PASSWORD_HINT } from '../../utils/passwordPolicy';
import { useToast } from '../../contexts/ToastContext';
import { getAvatarFallbackUrl } from '../Shared/avatarFallback';
import RecoveryEmailCard from '../Shared/RecoveryEmailCard';
import '../../styles/pages/profile-settings.css';

const TeacherProfileSettings: React.FC = () => {
    const { user, profile, updateProfile } = useAuth();
    const { success, error: showError } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

    const [formData, setFormData] = useState({
        name: profile?.name || '',
        email: profile?.email || '',
        phone: profile?.phone || '',
        bio: profile?.bio || '',
    });

    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        const { error } = await updateProfile({
            name: formData.name,
            phone: formData.phone,
            bio: formData.bio
        });

        if (error) {
            showError('حدث خطأ أثناء تحديث الملف الشخصي');
        } else {
            success('تم تحديث الملف الشخصي بنجاح');
        }
        setIsSaving(false);
    };

    const handleUpdatePassword = async (e: React.FormEvent) => {
        e.preventDefault();

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            showError('كلمة المرور غير متطابقة');
            return;
        }

        if (!passwordData.currentPassword) {
            showError('الرجاء إدخال كلمة المرور الحالية');
            return;
        }

        if (!isPasswordValid(passwordData.newPassword)) {
            showError(`كلمة المرور الجديدة يجب أن تكون ${PASSWORD_HINT}`);
            return;
        }

        if (!user || !user.email) return;

        setIsUpdatingPassword(true);
        try {
            // Re-authenticate the user before changing password
            const credential = EmailAuthProvider.credential(user.email, passwordData.currentPassword);
            await reauthenticateWithCredential(user, credential);

            // Now update the password
            await firebaseUpdatePassword(user, passwordData.newPassword);
            success('تم تحديث كلمة المرور بنجاح');
            setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (error: unknown) {
            const firebaseError = error as { code?: string };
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
                <h1 className="page-title">الإعدادات</h1>
                <p className="page-subtitle">إدارة ملفك الشخصي وإعدادات الحساب</p>
            </header>

            <div className="settings-grid">
                {/* Profile Information */}
                <div className="settings-card card">
                    <div className="card-header">
                        <h3>المعلومات الشخصية</h3>
                    </div>
                    <div className="card-body">
                        <div className="profile-avatar-section">
                            <div className="avatar-wrapper">
                                <img
                                    src={profile?.avatar_url || getAvatarFallbackUrl(profile?.name || '')}
                                    alt="Profile"
                                    className="profile-avatar"
                                    loading="lazy"
                                />
                                <button type="button" className="change-avatar-btn">
                                    <Camera size={16} />
                                </button>
                            </div>
                        </div>

                        <form onSubmit={handleUpdateProfile} className="settings-form">
                            <div className="form-group">
                                <label>الاسم الكامل</label>
                                <div className="input-icon-wrapper">
                                    <User size={18} className="input-icon" />
                                    <input
                                        type="text"
                                        className="form-input"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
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
                                        value={formData.email}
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
                                        value={formData.phone}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value.replace(/[^0-9]/g, '') })}
                                    />
                                </div>
                            </div>

                            <div className="form-group">
                                <label>نبذة تعريفية</label>
                                <div className="input-icon-wrapper">
                                    <BookOpen size={18} className="input-icon" />
                                    <textarea
                                        className="form-input"
                                        value={formData.bio}
                                        onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                                        placeholder="اكتب نبذة قصيرة عن مؤهلاتك وخبرتك..."
                                        rows={3}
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

                {/* Security Settings */}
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
                                        value={passwordData.currentPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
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
                                        value={passwordData.newPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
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
                                        value={passwordData.confirmPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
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

export default React.memo(TeacherProfileSettings);
