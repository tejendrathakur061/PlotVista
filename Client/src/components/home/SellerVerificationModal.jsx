import { useEffect } from 'react';
import { Link } from 'react-router';
import { Clock3, ShieldCheck, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function SellerVerificationModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-neutral-950/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="seller-modal-title"
        aria-describedby="seller-modal-description"
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl shadow-black/20 max-h-[90vh] overflow-y-auto"
      >
        <div className="relative overflow-hidden bg-neutral-950 px-6 pb-7 pt-6 text-white sm:px-8">
          <div className="absolute -right-10 -top-20 size-56 rounded-full bg-white/10 blur-3xl" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/85">
              <Sparkles size={14} aria-hidden="true" />
              A quick step to build trust
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close verification prompt"
              className="rounded-full p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X size={18} />
            </button>
          </div>
          <div className="relative mt-7 flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-white ring-1 ring-white/15">
              <ShieldCheck size={24} aria-hidden="true" />
            </span>
            <div className="space-y-2">
              <h2
                id="seller-modal-title"
                className="font-serif text-3xl font-semibold tracking-tight"
              >
                Get verified.
                <br />
                Stand out with confidence.
              </h2>
              <p
                id="seller-modal-description"
                className="max-w-sm text-sm leading-6 text-white/70"
              >
                Add your agency details and license so buyers can feel
                confident reaching out about your listings.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6 px-6 py-6 sm:px-8">
          <div className="flex items-center gap-3 rounded-2xl bg-neutral-50 px-4 py-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-white text-neutral-600 shadow-sm">
              <Clock3 size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium text-neutral-900">
                Takes about 2 minutes
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">
                Your information is reviewed securely by our team.
              </p>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-11 rounded-full border-neutral-200 px-5"
            >
              Remind me later
            </Button>
            <Link
              to="/profile#seller-verification"
              onClick={onClose}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-sky-600 px-6 text-sm font-medium text-white transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
            >
              Start verification
              <ShieldCheck size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
