import {ArrowLeft, ShieldCheck} from 'lucide-react';
import {Link, useNavigate} from 'react-router-dom';
import {useAuth} from '../components/AuthContext';
import {BrandMark, Card} from '../components/UiPrimitives';

export function PrivacyScreen() {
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
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--blue-tint-bg)] text-[var(--link)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[var(--text)]">
                Privacy notice
              </h1>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[var(--text-2)]">
            My Gee keeps only what it needs to match you with people, remind you and show whether
            connections happened. It never sells your data and never reads what you say to each
            other.
          </p>

          <div className="space-y-5 text-sm leading-relaxed text-[var(--text-2)]">
            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text)]">Who we are</h2>
              <p>
                My Gee is run by Legacy Energies LTD. Questions about your data go to{' '}
                <a
                  href="mailto:info@legacyenergies.com.ng"
                  className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
                >
                  info@legacyenergies.com.ng
                </a>
                . This notice covers the My Gee web app and its notifications.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-[var(--text)]">What we collect and why</h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <span className="font-semibold text-[var(--text)]">
                    Sign-in details (your email address):
                  </span>{' '}
                  to create and protect your account. Only you and the system can see them.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">
                    Name and optional photo:
                  </span>{' '}
                  so people in your Circle know who you are. Members of your Circles can see them.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">WhatsApp number:</span> so the
                  person assigned to contact you can reach you. Only the person assigned to contact
                  you in the current cycle can see it. Circle admins cannot see it in the report.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">
                    Circle membership (role, status, join date):
                  </span>{' '}
                  to run the Circle and its cycles. Members of that Circle can see it.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">
                    Your Gees (who was assigned to whom, status, how you connected, and times):
                  </span>{' '}
                  to run the cycle and confirm connections. The two people involved can see them.
                  Admins see completion results in their report, not messages.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">Temporary Gee Codes:</span>{' '}
                  to verify a connection when a Circle uses codes. They are stored scrambled
                  (hashed) and nobody can read them.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">
                    Notification settings, push subscription, last-seen time and reminders sent:
                  </span>{' '}
                  to send the reminders you chose, within quiet hours and daily limits. Only you
                  and the system can see them.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">
                    Failed attempts to join a Circle:
                  </span>{' '}
                  to stop people guessing invite codes. Only the system can see them.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">
                    The time you agreed to share your details:
                  </span>{' '}
                  to record your consent. Only the system can see it.
                </li>
              </ul>
              <p>
                We do not read, record or store your calls, chats or voice notes. We use your data
                only to run My Gee, never for advertising, and we do not sell it.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-[var(--text)]">Who else handles your data</h2>
              <p>Three services process data for us, only to run My Gee:</p>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <span className="font-semibold text-[var(--text)]">Supabase</span> stores the
                  database and handles sign-in. Data region: West EU (Ireland). It holds all the
                  account and Circle data above.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">Netlify</span> hosts the web
                  app. It holds standard technical logs such as IP address and browser type.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">OneSignal</span> delivers push
                  notifications to your device. It holds a device token and your user ID.
                </li>
              </ul>
              <p>These providers may process data outside Nigeria.</p>
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text)]">How long we keep it</h2>
              <p>
                We keep your data while your account is open. When you delete your account, your
                profile, WhatsApp number, Circle memberships, Gee records and notification data are
                removed. Gees that involved you are removed from other members&apos; history too.
                Security logs are kept for 90 days.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-sm font-bold text-[var(--text)]">Your rights</h2>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <span className="font-semibold text-[var(--text)]">Download your data:</span>{' '}
                  Profile, then Download my data.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">Correct it:</span> edit your
                  name, photo and WhatsApp number in your Profile.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">Delete it:</span> Profile,
                  then Delete my account. This cannot be undone.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">Stop notifications:</span>{' '}
                  choose Off in your notification settings, or block notifications in your phone.
                </li>
                <li>
                  <span className="font-semibold text-[var(--text)]">Complain:</span> if you are
                  unhappy with how we handle your data, contact us first at{' '}
                  <a
                    href="mailto:info@legacyenergies.com.ng"
                    className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
                  >
                    info@legacyenergies.com.ng
                  </a>
                  . You may also complain to Nigeria&apos;s data protection regulator, the Nigeria
                  Data Protection Commission.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-sm font-bold text-[var(--text)]">Security, age and changes</h2>
              <p>
                Access to data is limited by strict rules in the database, so members only see what
                this notice allows. WhatsApp numbers are stored separately from names, and Gee Codes
                are stored scrambled. No system is perfectly secure; if a breach affects you we will
                tell you and the regulator as the law requires.
              </p>
              <p>My Gee is for people aged 18 and over.</p>
              <p>
                If we change this notice in a way that matters, we will tell you in the app before
                it applies.
              </p>
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4 text-xs text-[var(--text-2)]">
            <Link
              to="/terms"
              className="font-semibold text-[var(--link)] underline underline-offset-2 hover:opacity-80"
            >
              Read Terms of use
            </Link>
            <span>Last updated: 16 December 2026</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
