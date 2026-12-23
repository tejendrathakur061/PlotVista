import { useState } from 'react';
import { X } from 'lucide-react';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

export default function RespondModal({ open, onClose, reviewId, initialBody = '', onResponded }) {
  const { showToast } = useToast();
  const [body, setBody] = useState(initialBody);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setSubmitting(true);
    try {
      const method = initialBody ? 'patch' : 'post';
      const { data } = await api[method](`/reviews/${reviewId}/respond`, {
        body: body.trim(),
      });
      showToast({ type: 'success', title: 'Response saved' });
      onResponded?.(data.review);
      onClose();
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not respond',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to respond.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-serif text-2xl font-semibold text-neutral-900">
            {initialBody ? 'Edit response' : 'Respond to review'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-neutral-500 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={2000}
            rows={4}
            required
            placeholder="Write your response…"
            className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
          <p className="text-xs text-neutral-500">{body.trim().length}/2000</p>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50">
              Cancel
            </button>
            <button type="submit" disabled={submitting || !body.trim()} className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50">
              {submitting ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}