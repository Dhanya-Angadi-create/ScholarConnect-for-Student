import React, { useState } from 'react';
import {
  Bell,
  BookmarkCheck,
  Compass,
  FileText,
  FolderLock,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Scale,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { AppView, NotificationItem } from '../types/scholarship';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView, anchorId?: string) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onOpenBot: () => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: number) => void;
  onMarkAllRead: () => void;
  compareCount: number;
}

export function Navbar({
  activeView,
  onNavigate,
  onOpenAuth,
  onOpenBot,
  notifications,
  onMarkNotificationRead,
  onMarkAllRead,
  compareCount,
}: NavbarProps) {
  const { user, theme, toggleTheme, language, setLanguage, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const isLandingMode = !user && activeView === 'landing';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate(user ? 'dashboard' : 'landing')}
          className="text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-bold">
            SC
          </span>
          <span>ScholarConnect</span>
        </button>

        {/* Zone 2: Navigation Links */}
        {isLandingMode ? (
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => onNavigate('landing', 'hero')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Find Scholarships
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing', 'how-it-works')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing', 'categories')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Scholarship Categories
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing', 'about')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sanctuary')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              3D Observatory
            </button>
          </nav>
        ) : (
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300 overflow-x-auto">
            {user && (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeView === 'dashboard'
                    ? 'border-blue-600 text-slate-900 dark:text-white font-semibold'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('match')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'match'
                  ? 'border-blue-600 text-slate-900 dark:text-white font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Find for Me
            </button>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'discover'
                  ? 'border-blue-600 text-slate-900 dark:text-white font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Explore All
            </button>
            {user && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('documents')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    activeView === 'documents'
                      ? 'border-blue-600 text-slate-900 dark:text-white font-semibold'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Documents
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('applications')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    activeView === 'applications'
                      ? 'border-blue-600 text-slate-900 dark:text-white font-semibold'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Applications
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    activeView === 'profile'
                      ? 'border-blue-600 text-slate-900 dark:text-white font-semibold'
                      : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Profile
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onNavigate('sanctuary')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeView === 'sanctuary'
                  ? 'border-blue-600 text-slate-900 dark:text-white font-semibold'
                  : 'border-transparent hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              3D Observatory
            </button>
            {compareCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors tabular-nums ${
                  activeView === 'compare'
                    ? 'border-blue-600 text-slate-900 dark:text-white font-semibold'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Compare ({compareCount})
              </button>
            )}
            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  activeView === 'admin'
                    ? 'border-indigo-600 text-indigo-700 dark:text-indigo-400 font-semibold'
                    : 'border-transparent text-indigo-600 dark:text-indigo-400 hover:text-indigo-800'
                }`}
              >
                Admin Console
              </button>
            )}
          </nav>
        )}

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'kn' : 'en')}
            title="Switch Language (English / Kannada)"
            className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {language === 'en' ? 'EN / ಕನ್ನಡ' : 'ಕನ್ನಡ / EN'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenBot}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>ScholarBot</span>
          </button>

          {user ? (
            <>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        Deadline & Status Alerts
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={onMarkAllRead}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                          No notifications yet. Save scholarships to receive deadline alerts.
                        </div>
                      ) : (
                        notifications.slice(0, 12).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => onMarkNotificationRead(n.id)}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors ${
                              !n.isRead ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {n.title}
                              </p>
                              {!n.isRead && (
                                <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                              {n.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={logout}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Sign Up
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((m) => !m)}
            aria-label="Toggle Menu"
            className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-2">
          {user ? (
            <>
              <MobileNavBtn icon={LayoutDashboard} label="Dashboard" active={activeView === 'dashboard'} onClick={() => { onNavigate('dashboard'); setMobileOpen(false); }} />
              <MobileNavBtn icon={Sparkles} label="Find Scholarships for Me" active={activeView === 'match'} onClick={() => { onNavigate('match'); setMobileOpen(false); }} />
              <MobileNavBtn icon={Compass} label="Explore Scholarships" active={activeView === 'discover'} onClick={() => { onNavigate('discover'); setMobileOpen(false); }} />
              <MobileNavBtn icon={FolderLock} label="Document Organizer" active={activeView === 'documents'} onClick={() => { onNavigate('documents'); setMobileOpen(false); }} />
              <MobileNavBtn icon={BookmarkCheck} label="Application Tracker" active={activeView === 'applications'} onClick={() => { onNavigate('applications'); setMobileOpen(false); }} />
              <MobileNavBtn icon={UserCheck} label="Student Profile" active={activeView === 'profile'} onClick={() => { onNavigate('profile'); setMobileOpen(false); }} />
              <MobileNavBtn icon={Compass} label="3D Observatory" active={activeView === 'sanctuary'} onClick={() => { onNavigate('sanctuary'); setMobileOpen(false); }} />
              {compareCount > 0 && (
                <MobileNavBtn icon={Scale} label={`Compare (${compareCount})`} active={activeView === 'compare'} onClick={() => { onNavigate('compare'); setMobileOpen(false); }} />
              )}
              {user.role === 'admin' && (
                <MobileNavBtn icon={ShieldCheck} label="Admin Console" active={activeView === 'admin'} onClick={() => { onNavigate('admin'); setMobileOpen(false); }} />
              )}
              <MobileNavBtn icon={MessageSquare} label="ScholarBot Assistant" active={false} onClick={() => { onOpenBot(); setMobileOpen(false); }} />
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setLanguage(language === 'en' ? 'kn' : 'en')}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  {language === 'en' ? 'Switch to ಕನ್ನಡ' : 'Switch to English'}
                </button>
                <button
                  type="button"
                  onClick={() => { logout(); setMobileOpen(false); }}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-800 text-white"
                >
                  Logout
                </button>
              </div>
            </>
          ) : (
            <>
              <MobileNavBtn icon={Compass} label="Home" active={activeView === 'landing'} onClick={() => { onNavigate('landing', 'hero'); setMobileOpen(false); }} />
              <MobileNavBtn icon={FileText} label="Find Scholarships" active={activeView === 'discover'} onClick={() => { onNavigate('discover'); setMobileOpen(false); }} />
              <MobileNavBtn icon={Sparkles} label="How It Works" active={false} onClick={() => { onNavigate('landing', 'how-it-works'); setMobileOpen(false); }} />
              <MobileNavBtn icon={Compass} label="3D Observatory" active={activeView === 'sanctuary'} onClick={() => { onNavigate('sanctuary'); setMobileOpen(false); }} />
              <MobileNavBtn icon={MessageSquare} label="ScholarBot Assistant" active={false} onClick={() => { onOpenBot(); setMobileOpen(false); }} />
              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => { onOpenAuth('login'); setMobileOpen(false); }}
                  className="flex-1 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => { onOpenAuth('signup'); setMobileOpen(false); }}
                  className="flex-1 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white"
                >
                  Sign Up
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </header>
  );
}

function MobileNavBtn({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
        active
          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </button>
  );
}
