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

        <Card className="space-y-6 p-6 sm:p-7">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--orange-tint-bg)] text-[var(--orange-text)]">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text)]">Terms of use</h1>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-2)]">
            By using My Gee you agree to these terms. If you do not agree, please do not use the
            app.
          </p>

          <div className="space-y-5 text-sm leading-relaxed text-[var(--text-2)]">
            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text)]">Using My Gee</h2>
              <p>
                My Gee is run by Legacy Energies LTD. It helps small groups of people, called
                Circles, stay in touch through regular check-ins called Gees. Each cycle, the app
                pairs you with other members to call, chat with, send a voice or video message to,
                or meet.
              </p>
              <p>
                You must be 18 or older to use My Gee. You may create or join Circles only with
                people you know or who invited you. A Circle admin controls the Circle&apos;s
                settings, members and invite code.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text)]">
                Your account and other members&apos; details
              </h2>
              <p>
                Keep your sign-in details private and give true information, including a WhatsApp
                number that belongs to you. You are responsible for what happens under your account.
              </p>
              <p>
                When you are paired with someone, you may see their WhatsApp number. Use it only to
                complete your Gee with that person. Do not share, copy, export, sell or use it for
                anything else.
              </p>
              <p>
                Be respectful. Do not harass, threaten, pressure or spam anyone, and do not use My
                Gee for anything unlawful. A Circle admin may remove a member who breaks these
                rules, and we may suspend or remove accounts that put others at risk.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text)]">
                Notifications, availability and liability
              </h2>
              <p>
                Reminders and notifications are optional. You can choose Full, Essential or Off in
                your Profile, or block notifications in your phone or browser.
              </p>
              <p>
                We work to keep My Gee running, but we do not promise it will always be available or
                error-free. Reminders can be late or missed, so do not rely on them for anything
                urgent.
              </p>
              <p>
                My Gee is provided as it is. To the extent the law allows, Legacy Energies LTD is
                not responsible for what members say or do, for conversations between members, or for
                losses caused by the app being unavailable. Nothing in these terms limits rights you
                have under Nigerian law that cannot be limited.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text)]">
                Ending your use, changes, governing law and contact
              </h2>
              <p>
                You can pause, leave a Circle, or permanently delete your account at any time from
                your Profile. How we handle your data is explained in the{' '}
                <Link
                  to="/privacy"
                  className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
                >
                  Privacy notice
                </Link>
                .
              </p>
              <p>
                We may change these terms. If a change matters, we will tell you in the app before
                it applies; continuing to use My Gee after that means you accept the change.
              </p>
              <p>
                These terms are governed by the laws of the Federal Republic of Nigeria. Questions:{' '}
                <a
                  href="mailto:info@legacyenergies.com.ng"
                  className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
                >
                  info@legacyenergies.com.ng
                </a>
                .
              </p>
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--text-2)]">
            <Link
              to="/privacy"
              className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
            >
              Read Privacy notice
            </Link>
            <span>Last updated: 16 December 2026</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
