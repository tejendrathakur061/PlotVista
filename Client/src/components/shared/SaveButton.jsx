import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Heart } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useSaved } from '@/components/shared/useSaved';
import { useToast } from '@/components/shared/useToast';
import SaveToCollectionDialog from '@/components/shared/SaveToCollectionDialog';

/**
 * Heart button for one listing. `icon` floats over a card photo; `detail` is
 * the full-width button on the listing detail page.
 *
 * A signed-in click opens the collection picker. A guest gets a sign-in toast
 * and is sent to the login page.
 */
export default function SaveButton({
  listingId,
  title = 'listing',
  variant = 'icon',
  className = '',
}) {
  const { user } = useAuth();
  const { isSaved } = useSaved();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [pickerOpen, setPickerOpen] = useState(false);
  const saved = isSaved(listingId);
  const label = saved
    ? `Edit saved collections for ${title}`
    : `Save ${title}`;

  const openPicker = () => {
    if (!user) {
      try {
        sessionStorage.setItem(
          'plotvista:pendingSave',
          JSON.stringify({ listingId: String(listingId), title }),
        );
      } catch {
        // Storage can be unavailable; the user can still save after signing in.
      }
      showToast({
        type: 'info',
        title: 'Sign in to save listings',
        description:
          'Sign in or create an account. We will save this listing for you right after.',
      });
      navigate('/login');
      return;
    }
    setPickerOpen(true);
  };

  return (
    <>
      {variant === 'detail' ? (
        <button
          type="button"
          onClick={openPicker}
          aria-pressed={saved}
          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 ${
            saved
              ? 'border-sky-600 bg-sky-600 text-white hover:bg-sky-700'
              : 'border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50'
          } ${className}`}
        >
          <Heart
            size={17}
            aria-hidden="true"
            className={saved ? 'fill-current' : ''}
          />
          {saved ? 'Saved' : 'Save listing'}
        </button>
      ) : (
        <button
          type="button"
          onClick={openPicker}
          aria-pressed={saved}
          aria-label={label}
          title={label}
          className={`grid size-9 place-items-center rounded-full border border-neutral-200 bg-white/95 text-neutral-900 shadow-sm backdrop-blur transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 ${className}`}
        >
          <Heart
            size={17}
            aria-hidden="true"
            className={saved ? 'fill-neutral-900' : ''}
          />
        </button>
      )}

      {pickerOpen && (
        <SaveToCollectionDialog
          listingId={listingId}
          title={title}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}
