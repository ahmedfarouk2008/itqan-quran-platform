import React, { useState } from 'react';
import { Mail, Send } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Lets a user add or change the recovery email their account is registered
// under in Firebase Auth — the only thing that makes "forgot password" work,
// since the account's default email is a synthetic, undeliverable
// "username@itqan.local" placeholder. Shared across Student/Teacher/Admin
// settings pages since the flow is identical for every role.
const RecoveryEmailCard: React.FC = () => {
    const { profile, changeRecoveryEmail } = useAuth();
    const { success, error: showError } = useToast();

    const hasRealEmail = !!profile?.email && !profile.email.toLowerCase().endsWith('@itqan.local');

    const [newEmail, setNewEmail] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!EMAIL_REGEX.test(newEmail.trim())) {
            showError('صيغة البريد الإلكتروني غير صحيحة');
            return;
        }
        if (!currentPassword) {
            showError('الرجاء إدخال كلمة المرور الحالية للتأكيد');
            return;
        }

        setIsSubmitting(true);
        const { error } = await changeRecoveryEmail(newEmail.trim(), currentPassword);
        setIsSubmitting(false);

        if (error) {
            showError(error.message);
            return;
        }

        success('تم إرسال رابط تأكيد إلى بريدك الجديد. افتحه لتفعيل البريد كوسيلة لاسترجاع كلمة المرور.');
        setNewEmail('');
        setCurrentPassword('');
    };

    return (
        <div className="settings-card card">
            <div className="card-header">
                <h3>البريد الإلكتروني لاسترجاع كلمة المرور</h3>
            </div>
            <div className="card-body">
                {hasRealEmail ? (
                    <p style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '1rem' }}>
                        بريدك الحالي المسجل للاسترجاع: <strong dir="ltr">{profile?.email}</strong>
                    </p>
                ) : (
                    <p style={{ color: '#6b7280', fontSize: '0.9rem', marginBottom: '1rem' }}>
                        مفيش بريد إلكتروني حقيقي مسجل لحسابك — لو نسيت كلمة المرور مش هتقدر تسترجعها بنفسك.
                        أضف بريدك عشان تقدر تسترجع كلمة المرور في أي وقت.
                    </p>
                )}

                <form onSubmit={handleSubmit} className="settings-form">
                    <div className="form-group">
                        <label>{hasRealEmail ? 'بريد إلكتروني جديد' : 'البريد الإلكتروني'}</label>
                        <div className="input-icon-wrapper">
                            <Mail size={18} className="input-icon" />
                            <input
                                type="email"
                                className="form-input"
                                dir="ltr"
                                value={newEmail}
                                onChange={(e) => setNewEmail(e.target.value)}
                                placeholder="example@email.com"
                            />
                        </div>
                    </div>

                    <div className="form-group">
                        <label>كلمة المرور الحالية (للتأكيد)</label>
                        <div className="input-icon-wrapper">
                            <input
                                type="password"
                                className="form-input"
                                dir="ltr"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                            />
                        </div>
                    </div>

                    <button type="submit" className="btn btn-secondary w-full" disabled={isSubmitting}>
                        <Send size={18} />
                        <span>{isSubmitting ? 'جاري الإرسال...' : 'إرسال رابط التأكيد'}</span>
                    </button>
                </form>
            </div>
        </div>
    );
};

export default React.memo(RecoveryEmailCard);
