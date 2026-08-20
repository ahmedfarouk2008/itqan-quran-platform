import React, { useState } from 'react';
import {
    BookOpen,
    LayoutDashboard,
    Calendar,
    GraduationCap,
    ClipboardCheck,
    LogOut,
    Menu,
    Settings,
    Users,
    Activity,
    BookMarked,
    X
} from 'lucide-react';
import { UserRole, User as UserType } from '../../types';
import NotificationDropdown from '../Notifications/NotificationDropdown';
import InstallPrompt from '../PWA/InstallPrompt';
import { getAvatarFallbackUrl } from '../../pages/Shared/avatarFallback';
import { getRoleLabel } from '../../pages/Shared/roleLabel';
import '../../styles/layout.css';

// ==============================================
// App Layout - التخطيط الرئيسي
// ==============================================

interface AppLayoutProps {
    children: React.ReactNode;
    user: UserType;
    activeTab: string;
    onTabChange: (tab: string) => void;
    onLogout: () => void;
}

const AppLayout: React.FC<AppLayoutProps> = ({
    children,
    user,
    activeTab,
    onTabChange,
    onLogout
}) => {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    // Navigation items based on role
    interface NavItem {
        id: string;
        label: string;
        icon: React.ElementType;
        badge?: number;
    }

    const getNavItems = (): NavItem[] => {
        if (user.role === UserRole.ADMIN) {
            return [
                { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
                { id: 'admin-teachers', label: 'المعلمون', icon: GraduationCap },
                { id: 'admin-students', label: 'الطلاب', icon: Users },
                { id: 'admin-monitoring', label: 'المتابعة', icon: Activity },
                { id: 'admin-calendar', label: 'التقويم', icon: Calendar },
                { id: 'quran', label: 'المصحف', icon: BookMarked },
                { id: 'settings', label: 'الإعدادات', icon: Settings },
            ];
        }
        if (user.role === UserRole.TEACHER) {
            return [
                { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
                { id: 'sessions', label: 'الجلسات', icon: Calendar },
                { id: 'students', label: 'الطلاب', icon: GraduationCap },
                { id: 'homework', label: 'الواجبات', icon: ClipboardCheck },
                { id: 'quran', label: 'المصحف', icon: BookMarked },
                { id: 'settings', label: 'الإعدادات', icon: Settings },
            ];
        }
        return [
            { id: 'dashboard', label: 'الرئيسية', icon: LayoutDashboard },
            { id: 'sessions', label: 'الجلسات', icon: Calendar },
            { id: 'learning', label: 'التعلّم', icon: BookOpen },
            { id: 'homework', label: 'الواجب', icon: ClipboardCheck },
            { id: 'quran', label: 'المصحف', icon: BookMarked },
            { id: 'settings', label: 'الإعدادات', icon: Settings },
        ];
    };

    // Mobile bottom nav — shows every item; scrolls horizontally if it doesn't fit
    // (see .bottom-nav's overflow-x in layout.css) rather than silently hiding tabs.
    const getMobileNavItems = () => getNavItems();

    const navItems = getNavItems();
    const mobileNavItems = getMobileNavItems();

    const handleNavClick = (tabId: string) => {
        onTabChange(tabId);
        setIsSidebarOpen(false);
    };

    return (
        <div className="app-layout">
            {/* Mobile Header */}
            <header className="mobile-header">
                <div className="mobile-header-logo">
                    <BookOpen size={28} />
                    <span>إتقان</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <NotificationDropdown onNavigate={onTabChange} />
                    <button
                        className="mobile-menu-btn"
                        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                    >
                        {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>
            </header>

            {/* Sidebar Overlay (Mobile) */}
            <div
                className={`sidebar-overlay ${isSidebarOpen ? 'open' : ''}`}
                onClick={() => setIsSidebarOpen(false)}
            />

            {/* Sidebar */}
            <aside className={`sidebar ${isSidebarOpen ? 'open' : ''}`}>
                {/* Sidebar Header */}
                <div className="sidebar-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <BookOpen size={32} className="sidebar-logo" />
                        <span className="sidebar-title">إتقان</span>
                    </div>
                    {/* Only show on desktop sidebar here, mobile header has its own */}
                    <div className="desktop-notification">
                        <NotificationDropdown onNavigate={onTabChange} />
                    </div>
                </div>

                {/* Navigation */}
                <nav className="sidebar-nav">
                    {navItems.map(item => (
                        <button
                            key={item.id}
                            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                            onClick={() => handleNavClick(item.id)}
                        >
                            <item.icon className="nav-item-icon" size={20} />
                            <span className="nav-item-label">{item.label}</span>
                            {item.badge && (
                                <span className="nav-item-badge">{item.badge}</span>
                            )}
                        </button>
                    ))}
                </nav>

                {/* Sidebar Footer */}
                <div className="sidebar-footer">
                    <div className="sidebar-user">
                        <img
                            src={user.avatar || getAvatarFallbackUrl(user.name)}
                            alt={user.name}
                            className="sidebar-user-avatar"
                            loading="lazy"
                        />
                        <div className="sidebar-user-info">
                            <span className="sidebar-user-name">{user.name}</span>
                            <span className="sidebar-user-role">
                                {getRoleLabel(user.role, user.gender)}
                            </span>
                        </div>
                    </div>
                    <button className="logout-btn" onClick={onLogout}>
                        <LogOut size={18} />
                        <span>تسجيل الخروج</span>
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="main-content">
                {children}
            </main>

            {/* Bottom Navigation (Mobile) */}
            <nav className="bottom-nav">
                {mobileNavItems.map(item => (
                    <button
                        key={item.id}
                        className={`bottom-nav-item ${activeTab === item.id ? 'active' : ''}`}
                        onClick={() => handleNavClick(item.id)}
                    >
                        <item.icon className="bottom-nav-item-icon" size={22} />
                        <span className="bottom-nav-item-label">{item.label}</span>
                    </button>
                ))}
            </nav>

            {/* PWA Install Prompt */}
            <InstallPrompt />
        </div>
    );
};

export default AppLayout;
