import React from 'react';
import { Link } from 'react-router-dom';
import {
    Award,
    BookOpen,
    CalendarDays,
    Check,
    ChevronLeft,
    Clock,
    MessageCircle,
    MessageSquareText,
    Search,
    Video,
} from 'lucide-react';
import quranHero from '../../assets/quran-hero.png';
import { PLAN_QUOTAS } from '../../utils/subscriptionQuota';
import { landingContent, whatsappUrl, type LandingContent } from './landingContent';
import '../../styles/pages/landing.css';

// ==============================================
// Landing Page - الصفحة الرئيسية
// ==============================================

const WEEKDAYS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];

const toArabicDigits = (value: number) => value.toLocaleString('ar-EG');

const STEPS = [
    {
        title: 'أنشئ حسابك',
        description: 'باسمك ورقم هاتفك. البريد الإلكتروني اختياري، ويفيدك في استرجاع كلمة المرور.',
    },
    {
        title: 'نحدد معلمك وباقتك',
        description: 'تختار الإدارة لك معلماً أو معلمة، وتثبّت معك أيام الجلسات وموعدها.',
    },
    {
        title: 'ابدأ بحصة تعارف مجانية',
        description: 'تتعرف فيها على معلمك، ثم تنضم إلى جلساتك الأسبوعية من الرابط الظاهر في حسابك.',
    },
    {
        title: 'تابع تقدّمك',
        description: 'حضورك وموضع حفظك وملاحظات معلمك محفوظة في حسابك، ترجع إليها متى شئت.',
    },
];

const PLANS = [
    { id: 'plan_4' as const, title: 'يوم واحد أسبوعياً', days: [1] },
    { id: 'plan_8' as const, title: 'يومان أسبوعياً', days: [1, 4] },
];

const FAQ = [
    {
        question: 'هل حصة التعارف مجانية؟',
        answer: 'نعم، تبدأ رحلتك بحصة تعارف مجانية بينك وبين معلمك، ولا تُحسب من جلسات باقتك.',
    },
    {
        question: 'كيف تتم الجلسات التعليمية؟',
        answer: 'مكالمة فيديو مباشرة بينك وبين معلمك. يضيف المعلم أو الإدارة رابط الجلسة، ويظهر لك في صفحة «الجلسات» داخل حسابك.',
    },
    {
        question: 'من يحدد مواعيد الجلسات؟',
        answer: 'تُحدَّد أيام الجلسات وموعدها مع باقتك، ثم يضيفها المعلم أو الإدارة إلى حسابك، فتجد القادم منها والسابق في مكان واحد.',
    },
    {
        question: 'ما مدة الجلسة الواحدة؟',
        answer: 'مدة الجلسة ساعة واحدة.',
    },
    {
        question: 'هل يمكنني تغيير موعد الجلسة؟',
        answer: 'نعم، تواصل مع معلمك قبل الموعد بوقت كافٍ، وسيعدّل الموعد من حسابه ليظهر لك الموعد الجديد.',
    },
    {
        question: 'ماذا يحدث عند انتهاء جلسات الشهر؟',
        answer: 'يظهر في حسابك أن جلسات الشهر انتهت، وتُفعَّل باقتك من جديد بعد تأكيد الإدارة للتجديد.',
    },
    {
        question: 'من يرى بياناتي؟',
        answer: 'ملفك وجلساتك لا تظهر للزوار ولا لبقية الطلاب. يطّلع عليها فريق المنصة، من الإدارة والمعلمين، لمتابعة تعليمك.',
    },
];

// A month drawn as the student actually lives it: same weekdays, every week.
const MonthRhythm: React.FC<{ days: number[]; label: string }> = ({ days, label }) => (
    <div className="month" role="img" aria-label={label}>
        {WEEKDAYS.map((day) => <span key={day} className="month-weekday">{day}</span>)}
        {Array.from({ length: 28 }, (_, i) => (
            <span key={i} className={`month-day${days.includes(i % 7) ? ' is-session' : ''}`} />
        ))}
    </div>
);

const LandingPage: React.FC<{ content?: LandingContent }> = ({ content = landingContent }) => {
    const { whatsapp, prices, audiences, teacherSelection } = content;

    const whatsappLink = (className: string, label: string, message?: string) => whatsapp && (
        <a className={className} href={whatsappUrl(whatsapp, message)} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={20} aria-hidden="true" />
            <span>{label}</span>
        </a>
    );

    return (
        <div className="landing-page">
            <header className="landing-header">
                <div className="landing-wrap header-row">
                    <a href="#top" className="brand">
                        <span className="brand-icon"><BookOpen size={22} aria-hidden="true" /></span>
                        <span>إتقان</span>
                    </a>
                    <nav className="header-nav" aria-label="أقسام الصفحة">
                        <a href="#how">كيف نعمل</a>
                        <a href="#inside">داخل المنصة</a>
                        <a href="#plans">الباقات</a>
                        <a href="#faq">الأسئلة</a>
                    </nav>
                    <div className="header-actions">
                        <Link to="/login" className="btn btn-ghost btn-sm">تسجيل الدخول</Link>
                        <Link to="/signup" className="btn btn-primary btn-sm header-signup">إنشاء حساب</Link>
                    </div>
                </div>
            </header>

            <main id="top">
                <section className="hero">
                    <div className="landing-wrap hero-grid">
                        <div className="hero-content">
                            <h1 className="hero-title">
                                أتقن القرآن الكريم{' '}
                                <span>مع معلم مجاز يتابع تقدّمك</span>
                            </h1>
                            <p className="hero-subtitle">
                                تحفيظ وتجويد وتفسير أونلاين في جلسات مباشرة بمواعيد ثابتة كل أسبوع،
                                وتبدأ بحصة تعارف مجانية مع معلمك. للأطفال من ٦ سنوات وللكبار.
                            </p>
                            <div className="hero-actions">
                                <Link to="/signup" className="btn btn-primary btn-lg">
                                    <span>أنشئ حسابك</span>
                                    <ChevronLeft size={20} aria-hidden="true" />
                                </Link>
                                {whatsappLink('btn btn-outline btn-lg', 'كلّمنا على واتساب')
                                    || <a href="#how" className="btn btn-outline btn-lg">كيف نعمل؟</a>}
                            </div>
                        </div>

                        <div className="hero-visual">
                            <div className="verse-panel">
                                <img src={quranHero} alt="" width={512} height={512} />
                                <p className="verse" lang="ar">﴿ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا ﴾</p>
                                <p className="verse-source">سورة المزمل، الآية ٤</p>
                            </div>
                            <div className="hero-next-session" aria-hidden="true">
                                <span className="next-session-icon"><Video size={20} /></span>
                                <div>
                                    <strong>الجلسة القادمة: تجويد</strong>
                                    <small><Clock size={14} /> الأحد، ٥ مساءً</small>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {audiences.length > 0 && (
                    <section className="landing-section" id="audiences">
                        <div className="landing-wrap">
                            <h2 className="landing-title">لمن هذه المنصة؟</h2>
                            <div className="audience-grid">
                                {audiences.map((audience) => (
                                    <article key={audience.title} className="audience">
                                        <h3>{audience.title}</h3>
                                        <p>{audience.description}</p>
                                    </article>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                <section className="landing-section section-white" id="how">
                    <div className="landing-wrap">
                        <h2 className="landing-title">رحلتك معنا خطوة بخطوة</h2>
                        <ol className="steps">
                            {STEPS.map((step, i) => (
                                <li key={step.title}>
                                    <span className="step-marker" aria-hidden="true">{toArabicDigits(i + 1)}</span>
                                    <h3>{step.title}</h3>
                                    <p>{step.description}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <section className="landing-section" id="inside">
                    <div className="landing-wrap">
                        <h2 className="landing-title">ماذا ستجد داخل حسابك؟</h2>
                        <p className="landing-lead">البيانات المعروضة هنا أمثلة توضيحية.</p>
                        <div className="inside-grid">
                            <article className="inside-card inside-progress">
                                <div className="inside-copy">
                                    <h3>موضع حفظك وسجل حضورك</h3>
                                    <p>تعرف أين وصلت في السورة، وأي الجلسات حضرت وأيها فاتك.</p>
                                </div>
                                <div className="mock" aria-hidden="true">
                                    <div className="mock-row"><strong>سورة الملك</strong><span>الآية ١٥</span></div>
                                    <div className="attendance">
                                        {['present', 'present', 'late', 'present', 'present', 'absent', 'present', 'present'].map((s, i) => (
                                            <span key={i} className={`att att-${s}`}>{toArabicDigits(i + 1)}</span>
                                        ))}
                                    </div>
                                    <div className="legend">
                                        <span><i className="att-present" />حاضر</span>
                                        <span><i className="att-late" />متأخر</span>
                                        <span><i className="att-absent" />غياب</span>
                                    </div>
                                </div>
                            </article>

                            <article className="inside-card">
                                <div className="inside-copy">
                                    <h3>ملاحظات معلمك</h3>
                                    <p>ما أحسنت فيه وما يحتاج مراجعة، مكتوباً لترجع إليه.</p>
                                </div>
                                <div className="mock mock-note" aria-hidden="true">
                                    <MessageSquareText size={20} />
                                    <span>أحسنت في مخارج الحروف. راجع أحكام النون الساكنة قبل الجلسة القادمة.</span>
                                </div>
                            </article>

                            <article className="inside-card">
                                <div className="inside-copy">
                                    <h3>أوسمة على إنجازك</h3>
                                    <p>يمنحك معلمك وساماً عند إتمام مرحلة من حفظك.</p>
                                </div>
                                <div className="mock mock-award" aria-hidden="true">
                                    <Award size={28} />
                                    <div><strong>حافظ الجزء</strong><small>إتمام جزء كامل</small></div>
                                </div>
                            </article>

                            <article className="inside-card inside-quran">
                                <div className="inside-copy">
                                    <h3>المصحف كاملاً داخل حسابك</h3>
                                    <p>بالنص العثماني، مع البحث عن السورة بالاسم.</p>
                                </div>
                                <div className="mock" aria-hidden="true">
                                    <div className="mock-search"><Search size={16} /> ابحث عن سورة...</div>
                                    <ul className="surahs">
                                        <li><strong>الفاتحة</strong><span>٧ آيات، مكية</span></li>
                                        <li><strong>البقرة</strong><span>٢٨٦ آية، مدنية</span></li>
                                        <li><strong>آل عمران</strong><span>٢٠٠ آية، مدنية</span></li>
                                    </ul>
                                </div>
                            </article>
                        </div>
                    </div>
                </section>

                {teacherSelection.length > 0 && (
                    <section className="landing-section section-white" id="teachers">
                        <div className="landing-wrap">
                            <h2 className="landing-title">كيف نختار المعلمين؟</h2>
                            <ul className="teacher-list">
                                {teacherSelection.map((item) => (
                                    <li key={item.title}>
                                        <Check size={20} aria-hidden="true" />
                                        <div><h3>{item.title}</h3><p>{item.description}</p></div>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </section>
                )}

                <section className="landing-section section-green" id="plans">
                    <div className="landing-wrap">
                        <h2 className="landing-title">اختر إيقاعك الأسبوعي</h2>
                        <p className="landing-lead">أيام ثابتة كل أسبوع، ليصبح القرآن جزءاً من جدولك.</p>
                        <div className="plans">
                            {PLANS.map((plan) => {
                                const quota = toArabicDigits(PLAN_QUOTAS[plan.id]);
                                const price = prices[plan.id];
                                return (
                                    <article key={plan.id} className="plan">
                                        <h3>{plan.title}</h3>
                                        <p className="plan-quota">{quota} جلسات في الشهر</p>
                                        <MonthRhythm days={plan.days} label={`مثال لشهر فيه ${quota} جلسات`} />
                                        {price !== null
                                            ? <p className="plan-price"><strong>{toArabicDigits(price)}</strong> جنيه شهرياً</p>
                                            : whatsappLink('btn btn-outline plan-ask', 'كلّمنا للسعر', `السلام عليكم، أريد معرفة سعر باقة «${plan.title}»`)}
                                    </article>
                                );
                            })}
                        </div>
                        <p className="plans-note">
                            <CalendarDays size={18} aria-hidden="true" />
                            الأيام المظللة مثال، وتُحدَّد أيامك وموعدك مع الإدارة.
                        </p>
                    </div>
                </section>

                <section className="landing-section section-white" id="faq">
                    <div className="landing-wrap faq-layout">
                        <h2 className="landing-title">الأسئلة الشائعة</h2>
                        <div>
                            {FAQ.map((item) => (
                                <details key={item.question} className="faq-item">
                                    <summary>{item.question}</summary>
                                    <p>{item.answer}</p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="landing-section closing">
                    <div className="landing-wrap">
                        <h2 className="landing-title">ابدأ رحلتك مع القرآن</h2>
                        <div className="hero-actions">
                            <Link to="/signup" className="btn btn-primary btn-lg">
                                <span>أنشئ حسابك</span>
                                <ChevronLeft size={20} aria-hidden="true" />
                            </Link>
                            {whatsappLink('btn btn-outline btn-lg', 'كلّمنا على واتساب')}
                        </div>
                    </div>
                </section>
            </main>

            <footer className="landing-footer">
                <div className="landing-wrap footer-row">
                    <span className="brand"><BookOpen size={22} aria-hidden="true" /> إتقان</span>
                    <span>منصة إتقان لتعليم القرآن الكريم © {new Date().getFullYear()}</span>
                    {whatsappLink('footer-link', 'واتساب')}
                </div>
            </footer>
        </div>
    );
};

export default LandingPage;
