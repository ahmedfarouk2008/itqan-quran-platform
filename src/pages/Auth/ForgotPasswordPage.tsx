import React, { useState } from 'react';
import { BookOpen, ChevronLeft, MailCheck } from 'lucide-react';
import '../../styles/pages/auth.css';

interface ForgotPasswordPageProps {
    onRequestReset: (identifier: string) => Promise<void>;
    onBack: () => void;
}

const ForgotPasswordPage: React.FC<ForgotPasswordPageProps> = ({ onRequestReset, onBack }) => {
    const [identifier, setIdentifier] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSent, setIsSent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (!identifier.trim()) {
            setError('برجاء إدخال اسم المستخدم أو رقم الهاتف');
            return;
        }

        setIsLoading(true);
        try {
            await onRequestReset(identifier.trim());
            setIsSent(true);
        } catch (err: any) {
            setError(err?.message || 'حدث خطأ، حاول مرة أخرى');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-container">
                <button className="auth-back-btn" onClick={onBack}>
                    <ChevronLeft size={20} />
                    <span>العودة لتسجيل الدخول</span>
                </button>

                <div className="auth-logo">
                    <div className="auth-logo-icon">
                        <BookOpen size={28} />
                    </div>
                    <span className="auth-logo-text">إتقان</span>
                </div>

                {isSent ? (
                    <div className="auth-header" style={{ textAlign: 'center' }}>
                        <MailCheck size={48} style={{ margin: '0 auto 1rem', color: '#10b981' }} />
                        <h1 className="auth-title">تحقق من بريدك الإلكتروني</h1>
                        <p className="auth-subtitle">
                            لو الحساب مرتبط ببريد إلكتروني حقيقي، هيوصلك لينك لاسترجاع كلمة المرور خلال دقائق.
                            لو الحساب مش مرتبط بإيميل، تواصل مع الأدمن.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="auth-header">
                            <h1 className="auth-title">نسيت كلمة المرور؟</h1>
                            <p className="auth-subtitle">
                                أدخل اسم المستخدم أو رقم الهاتف بتاعك وهنبعتلك لينك استرجاع على بريدك المسجل
                            </p>
                        </div>

                        <form className="auth-form" onSubmit={handleSubmit}>
                            {error && <div className="auth-error">{error}</div>}

                            <div className="form-group">
                                <label className="form-label" htmlFor="identifier">اسم المستخدم أو رقم الهاتف</label>
                                <input
                                    id="identifier"
                                    type="text"
                                    className="form-input"
                                    placeholder="اسم المستخدم أو رقم الهاتف"
                                    value={identifier}
                                    onChange={(e) => setIdentifier(e.target.value)}
                                    dir="ltr"
                                />
                            </div>

                            <button type="submit" className="btn-primary" disabled={isLoading}>
                                {isLoading ? 'جاري الإرسال...' : 'إرسال لينك الاسترجاع'}
                            </button>
                        </form>
                    </>
                )}
            </div>
        </div>
    );
};

export default React.memo(ForgotPasswordPage);
