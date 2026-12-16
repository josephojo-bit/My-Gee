import {ArrowLeft, FileText} from 'lucide-react';
import {Link, useNavigate} from 'react-router-dom';
import {useAuth} from '../components/AuthContext';
import {BrandMark, Card} from '../components/UiPrimitives';

export function TermsScreen() {
  const navigate = useNavigate();
  const {user} = useAuth();

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(user ? '/profile' : '/welcome', {replace: true});
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-6 text-[var(--text)] sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-1 text-sm font-semibold text-[var(--link)] hover:opacity-80"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>

          <Link
            to={user ? '/' : '/welcome'}
            className="flex items-center gap-2 rounded-xl focus-visible:outline-2"
          >
            <BrandMark className="h-7 w-auto" />
            <span className="text-sm font-bold tracking-tight text-[var(--text)]">My Gee</span>
          </Link>
        </div>

        <Card className="space-y-5 p-6 sm:p-7">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--orange-tint-bg)] text-[var(--orange-text)]">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text)]">Terms</h1>
              <p className="mt-0.5 text-xs text-[var(--text-2)]">
                Placeholder terms of use — replace with your final text before launch.
              </p>
            </div>
          </div>

          <div className="space-y-4 text-sm leading-relaxed text-[var(--text-2)]">
            <section className="space-y-1.5">
              <h2 className="text-sm font-bold text-[var(--text)]">1. Using My Gee</h2>
              <p>
                My Gee helps small Circles stay connected through scheduled check-ins. Please treat
                other members and their contact details with respect.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-sm font-bold text-[var(--text)]">2. Respecting member details</h2>
              <p>
                Only use another member&apos;s WhatsApp number to complete your assigned Gee
                check-ins. Do not share or export another member&apos;s contact information.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-sm font-bold text-[var(--text)]">3. Leaving or deleting</h2>
              <p>
                You can pause your participation in any Circle, leave a Circle, or delete your
                account permanently at any time from your Profile page.
              </p>
            </section>
          </div>

          <div className="border-t border-[var(--border)] pt-4 text-xs text-[var(--text-2)]">
            <Link
              to="/privacy"
              className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
            >
              Read Privacy notice
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
