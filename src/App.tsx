import React, { Suspense, lazy, useEffect } from 'react';
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    useNavigate,
    useLocation,
    useParams,
} from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { TourProvider } from './contexts/TourContext';

// Pages — lazy-loaded so each route's bundle is only fetched when it's visited
const LandingPage = lazy(() => import('./pages/Landing/LandingPage'));
const LoginPage = lazy(() => import('./pages/Auth/LoginPage'));
const SignupPage = lazy(() => import('./pages/Auth/SignupPage'));
const OnboardingPage = lazy(() => import('./pages/Auth/OnboardingPage'));
const StudentDashboard = lazy(() => import('./pages/Student/StudentDashboard'));
const SessionsPage = lazy(() => import('./pages/Student/SessionsPage'));
const LearningPage = lazy(() => import('./pages/Student/LearningPage'));
const HomeworkPage = lazy(() => import('./pages/Student/HomeworkPage'));
const StudentProfileSettings = lazy(() => import('./pages/Student/StudentProfileSettings'));

const TeacherDashboard = lazy(() => import('./pages/Teacher/TeacherDashboard'));
const TeacherStudentsPage = lazy(() => import('./pages/Teacher/TeacherStudentsPage'));
const TeacherSessionsPage = lazy(() => import('./pages/Teacher/TeacherSessionsPage'));
const TeacherHomeworkPage = lazy(() => import('./pages/Teacher/TeacherHomeworkPage'));

import AppLayout from './components/Layout/AppLayout';

// Styles
import './styles/globals.css';

// ==============================================
// App Component with Firebase Auth + React Router
// ==============================================

const PageLoader: React.FC = () => (
    <div className="loading-screen">
        <div className="loading-content">
            <div className="loading-spinner" />
            <span>جاري التحميل...</span>
        </div>
    </div>
);

const DEFAULT_TAB = 'dashboard';

const AppContent: React.FC = () => {
    const { profile, isLoading, isAuthenticated, signIn, signUp, signOut, completeOnboarding } = useAuth();
    const { success, error: showError } = useToast();
    const navigate = useNavigate();
    const location = useLocation();

    // Redirect based on auth state — mirrors the previous currentView state machine,
    // but now expressed as URL navigation so deep links and the back button work.
    useEffect(() => {
        if (isLoading) return;

        const isAppRoute = location.pathname.startsWith('/app');

        if (isAuthenticated && profile) {
            const isAuthPage = ['/', '/login', '/signup', '/onboarding'].includes(location.pathname);
            if (isAuthPage) {
                navigate(`/app/${DEFAULT_TAB}`, { replace: true });
            }
        } else if (!isAuthenticated && isAppRoute) {
            navigate('/', { replace: true });
        }
    }, [isAuthenticated, profile, isLoading, location.pathname, navigate]);

    // Handle login
    const handleLogin = async (email: string, password: string) => {
        const { error } = await signIn(email, password);
        if (error) {
            showError(error.message || 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
            throw error;
        }
        success('تم تسجيل الدخول بنجاح!');
    };

    // Handle signup
    const handleSignup = async (data: { name: string; username: string; phone?: string; password: string; role: 'student' | 'teacher' }) => {
        const { error } = await signUp({
            name: data.name,
            username: data.username,
            password: data.password,
            role: data.role,
            phone: data.phone,
        });

        if (error) {
            showError(error.message || 'حدث خطأ أثناء إنشاء الحساب');
            throw error;
        }

        success('تم إنشاء الحساب بنجاح!');
        navigate(`/app/${DEFAULT_TAB}`);
    };

    // Handle onboarding complete
    const handleOnboardingComplete = async (goals: string[], level: string) => {
        const { error } = await completeOnboarding(goals, level);
        if (error) {
            showError('حدث خطأ أثناء حفظ البيانات');
            return;
        }
        success('مرحباً بك في إتقان!');
        navigate(`/app/${DEFAULT_TAB}`);
    };

    // Handle logout
    const handleLogout = async () => {
        await signOut();
        navigate('/');
        success('تم تسجيل الخروج');
    };

    // Loading state
    if (isLoading) {
        return <PageLoader />;
    }

    return (
        <Suspense fallback={<PageLoader />}>
            <Routes>
                <Route path="/" element={<LandingPage onGetStarted={() => navigate('/login')} />} />
                <Route
                    path="/login"
                    element={(
                        <LoginPage
                            onLogin={handleLogin}
                            onNavigateToSignup={() => navigate('/signup')}
                            onBack={() => navigate('/')}
                        />
                    )}
                />
                <Route
                    path="/signup"
                    element={(
                        <SignupPage
                            onSignup={handleSignup as any}
                            onNavigateToLogin={() => navigate('/login')}
                            onBack={() => navigate('/')}
                        />
                    )}
                />
                <Route
                    path="/onboarding"
                    element={(
                        <OnboardingPage
                            onComplete={handleOnboardingComplete as any}
                            onBack={() => navigate('/signup')}
                        />
                    )}
                />
                <Route path="/app" element={<Navigate to={`/app/${DEFAULT_TAB}`} replace />} />
                <Route
                    path="/app/:tab"
                    element={profile ? <AppShell profile={profile} onLogout={handleLogout} /> : <PageLoader />}
                />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Suspense>
    );
};

interface AppShellProps {
    profile: NonNullable<ReturnType<typeof useAuth>['profile']>;
    onLogout: () => void;
}

// Renders the authenticated app shell (sidebar/nav + active page) for the current :tab route param
const AppShell: React.FC<AppShellProps> = ({ profile, onLogout }) => {
    const { tab } = useParams<{ tab: string }>();
    const navigate = useNavigate();
    const activeTab = tab || DEFAULT_TAB;
    const onNavigate = (nextTab: string) => navigate(`/app/${nextTab}`);

    const layoutUser = {
        id: profile.id,
        name: profile.name,
        email: profile.email || undefined,
        role: profile.role as any,
        avatar: profile.avatar_url || undefined,
        level: profile.level as any,
        goals: profile.goals as any,
        createdAt: profile.created_at,
        currentSurah: profile.current_surah || undefined,
        currentAyah: profile.current_ayah || undefined,
        totalMemorized: profile.memorized_ayahs || undefined,
    };

    const renderStudentContent = () => {
        switch (activeTab) {
            case 'sessions':
                return <SessionsPage onNavigate={onNavigate} />;
            case 'learning':
                return <LearningPage onNavigate={onNavigate} />;
            case 'homework':
                return <HomeworkPage onNavigate={onNavigate} />;
            case 'settings':
                return <StudentProfileSettings />;
            case 'dashboard':
            default:
                return <StudentDashboard user={layoutUser} onNavigate={onNavigate} />;
        }
    };

    const renderTeacherContent = () => {
        switch (activeTab) {
            case 'teacher-sessions':
            case 'sessions':
                return <TeacherSessionsPage onNavigate={onNavigate} />;
            case 'teacher-students':
            case 'students':
                return <TeacherStudentsPage onNavigate={onNavigate} />;
            case 'teacher-homework':
            case 'homework':
                return <TeacherHomeworkPage onNavigate={onNavigate} />;
            case 'dashboard':
            default:
                return <TeacherDashboard onNavigate={onNavigate} />;
        }
    };

    return (
        <AppLayout
            user={layoutUser as any}
            activeTab={activeTab}
            onTabChange={onNavigate}
            onLogout={onLogout}
        >
            {profile.role === 'teacher' ? renderTeacherContent() : renderStudentContent()}
        </AppLayout>
    );
};

// Main App with Providers
const App: React.FC = () => {
    return (
        <BrowserRouter>
            <AuthProvider>
                <ToastProvider>
                    <TourProvider>
                        <AppContent />
                    </TourProvider>
                </ToastProvider>
            </AuthProvider>
        </BrowserRouter>
    );
};

export default App;
