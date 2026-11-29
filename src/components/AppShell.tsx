import type {ReactNode} from 'react';
import {Bell, HeartHandshake, User, Users} from 'lucide-react';
import {useLocation, useNavigate} from 'react-router-dom';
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
    <div className="min-h-screen bg-[#F8F7F4] text-stone-900 pb-24 md:pb-12">
      {/* Compact Sticky Top Bar (< 56px on mobile, 3-zone contract on desktop) */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#F8F7F4]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6 md:h-16 md:gap-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex min-h-[44px] items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-xl"
          >
            <BrandMark className="h-8 w-8" />
            <span className="text-lg font-bold tracking-tight text-stone-900">
              {pageTitle ? <span className="md:hidden">{pageTitle}</span> : null}
              <span className={pageTitle ? 'hidden md:inline' : ''}>My Gee</span>
            </span>
          </button>

          {/* Desktop Navigation (3-zone contract: clean text links) */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600"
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
                      ? 'font-semibold text-teal-800'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {item.label}
                    {item.id === 'reminders' && unreadCount > 0 ? (
                      <span className="text-xs font-bold text-amber-700 tabular-nums">
                        ({unreadCount > 99 ? '99+' : unreadCount})
                      </span>
                    ) : null}
                  </span>
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[11px] h-0.5 rounded-full bg-teal-700"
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
                className="hidden md:inline-flex min-h-[40px] items-center justify-center rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                My Circles
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 md:pt-8">{children}</main>

      {/* Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200/90 bg-white/95 backdrop-blur-md md:hidden pb-safe"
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
                  isActive ? 'text-teal-800' : 'text-stone-500 hover:text-stone-800'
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
                      className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-stone-950 tabular-nums"
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`text-[11px] leading-none tracking-tight ${
                    isActive ? 'font-bold text-teal-800' : 'font-medium'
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
