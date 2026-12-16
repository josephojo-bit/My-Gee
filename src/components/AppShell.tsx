import type {ReactNode} from 'react';
import {Bell, HeartHandshake, User, Users} from 'lucide-react';
import {Link, useLocation, useNavigate} from 'react-router-dom';
import {BrandMark} from './UiPrimitives';

interface AppShellProps {
  unreadCount: number;
  pageTitle?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

export function AppShell({unreadCount, pageTitle, headerRight, children}: AppShellProps) {
  const {pathname} = useLocation();
  const navigate = useNavigate();

  const activeTab = pathname.startsWith('/circles')
    ? 'circles'
    : pathname.startsWith('/reminders')
      ? 'reminders'
      : pathname.startsWith('/profile')
        ? 'profile'
        : 'home';

  const navItems = [
    {id: 'home' as const, label: 'Home', path: '/', icon: HeartHandshake},
    {id: 'circles' as const, label: 'Circles', path: '/circles', icon: Users},
    {id: 'reminders' as const, label: 'Reminders', path: '/reminders', icon: Bell},
    {id: 'profile' as const, label: 'Profile', path: '/profile', icon: User},
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] pb-24 md:pb-12">
      {/* Compact Sticky Top Bar (< 56px on mobile, 3-zone contract on desktop) */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16 md:gap-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex min-h-[44px] items-center gap-2.5 text-left whitespace-nowrap shrink-0 rounded-xl"
          >
            <BrandMark className="h-8 w-auto" />
            <span className="text-lg font-bold tracking-tight text-[var(--text)]">
              {pageTitle ? <span className="md:hidden">{pageTitle}</span> : null}
              <span className={pageTitle ? 'hidden md:inline' : ''}>My Gee</span>
            </span>
          </button>

          {/* Desktop Navigation (3-zone contract: clean text links) */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--text-2)]"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`relative min-h-[44px] px-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'font-semibold text-[var(--link)]'
                      : 'text-[var(--text-2)] hover:text-[var(--text)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {item.label}
                    {item.id === 'reminders' && unreadCount > 0 ? (
                      <span className="text-xs font-bold text-[var(--orange-text)] tabular-nums">
                        ({unreadCount > 99 ? '99+' : unreadCount})
                      </span>
                    ) : null}
                  </span>
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[11px] h-0.5 rounded-full bg-[var(--link)]"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Right Action Zone */}
          <div className="flex items-center gap-2 shrink-0">
            {headerRight ?? (
              <button
                type="button"
                onClick={() => navigate('/circles')}
                className="hidden md:inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--primary-hover)] whitespace-nowrap shrink-0"
              >
                My Circles
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 md:pt-8">{children}</main>

      {/* Footer */}
      <footer className="mx-auto mt-10 w-full max-w-5xl px-4 pb-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-[var(--border)] pt-5 text-xs text-[var(--text-2)]">
          <Link to="/privacy" className="font-medium hover:text-[var(--text)] hover:underline">
            Privacy notice
          </Link>
          <span aria-hidden="true" className="text-[var(--border-strong)]">
            ·
          </span>
          <Link to="/terms" className="font-medium hover:text-[var(--text)] hover:underline">
            Terms
          </Link>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border)] bg-[var(--nav-bg)] backdrop-blur-md md:hidden pb-safe"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-4 items-center px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[var(--link)]'
                    : 'text-[var(--text-2)] hover:text-[var(--text)]'
                }`}
              >
                <span className="relative">
                  <Icon
                    className="h-[22px] w-[22px]"
                    strokeWidth={isActive ? 2.4 : 1.9}
                    aria-hidden="true"
                  />
                  {item.id === 'reminders' && unreadCount > 0 ? (
                    <span
                      aria-label={`${unreadCount} unread reminders`}
                      className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--orange)] px-1 text-[10px] font-bold text-[var(--on-orange)] tabular-nums"
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`text-[11px] leading-none tracking-tight ${
                    isActive ? 'font-bold text-[var(--link)]' : 'font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
