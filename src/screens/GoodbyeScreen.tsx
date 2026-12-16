import {CheckCircle2} from 'lucide-react';
import {useNavigate} from 'react-router-dom';
import {BrandMark, Button, Card} from '../components/UiPrimitives';

export function GoodbyeScreen() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        <div className="flex flex-col items-center text-center">
          <BrandMark className="w-16 h-auto" />
          <span className="mt-3 text-lg font-bold tracking-tight text-[var(--text)]">My Gee</span>
        </div>

        <Card className="p-6 text-center sm:p-7">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--green-tint-bg)] text-[var(--green)]">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-[var(--text)]">
            Your account has been deleted
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-2)]">
            Your account, WhatsApp number, Circle memberships, Gees, and local data on this device
            have been removed. Thank you for spending time on My Gee.
          </p>

          <Button
            fullWidth
            className="mt-6 min-h-[50px]"
            onClick={() => navigate('/welcome', {replace: true})}
          >
            Back to My Gee
          </Button>
        </Card>
      </div>
    </div>
  );
}
