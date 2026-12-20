import { useState } from 'react';
import { Flag, MessageSquare } from 'lucide-react';
import ReviewStars from './ReviewStars';
import RespondModal from './RespondModal';
import ReportModal from '@/components/shared/ReportModal';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

const reviewerLabel = (review) => {
  const name = review.reviewerId?.name || review.reviewerName || '';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return 'Anonymous';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1].charAt(0)}.`;
};

const formatDate = (value) =>
  value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)) : '';

export default function ReviewCard({ review, onUpdated }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [respondOpen, setRespondOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [current, setCurrent] = useState(review);
  const [editing, setEditing] = useState(false);
  const [editRating, setEditRating] = useState(review.rating);
  const [editBody, setEditBody] = useState(review.body);
  const [saving, setSaving] = useState(false);

  const isAgentOwner =
    !!user && String(current.agentId?._id || current.agentId) === String(user._id);
  const canEditReview =
    !!user && String(current.reviewerId?._id || current.reviewerId) === String(user._id);

  const handleResponded = (updated) => {
    if (updated) setCurrent(updated);
    onUpdated?.(updated);
  };

  const handleSaveEdit = async () => {
    if (!editBody.trim()) return;
    setSaving(true);
    try {
      const { data } = await api.patch(`/reviews/${current._id || current.id}`, {
        rating: editRating,
        body: editBody.trim(),
      });
      setCurrent(data.review);
      setEditing(false);
      showToast({ type: 'success', title: 'Review updated' });
      onUpdated?.(data.review);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not update',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this review?')) return;
    try {
      await api.delete(`/reviews/${current._id || current.id}`);
      showToast({ type: 'success', title: 'Review removed' });
      onUpdated?.({ ...current, status: 'removed' });
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not delete',
        description: error.response?.data?.message || error.message,
      });
    }
  };

  if (current.status === 'removed') return null;

  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-neutral-900">{reviewerLabel(current)}</p>
          <p className="text-xs text-neutral-500">{formatDate(current.createdAt)}</p>
        </div>
        {editing ? (
          <ReviewStars value={editRating} onChange={setEditRating} />
        ) : (
          <ReviewStars value={current.rating} />
        )}
      </div>
      {current.status === 'flagged' && (
        <p className="mt-2 text-xs font-medium text-amber-600">Flagged for review</p>
      )}
      {editing ? (
        <div className="mt-3 space-y-2">
          <textarea
            value={editBody}
            onChange={(event) => setEditBody(event.target.value)}
            maxLength={2000}
            rows={4}
            className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveEdit}
              disabled={saving || !editBody.trim()}
              className="h-9 rounded-full bg-sky-600 px-4 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setEditRating(current.rating);
                setEditBody(current.body);
              }}
              className="h-9 rounded-full border border-neutral-300 px-4 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-neutral-700">{current.body}</p>
      )}

      {current.agentResponse && (
        <div className="mt-4 ml-4 rounded-xl border border-neutral-100 bg-neutral-50 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-500">Agent response</p>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-neutral-700">
            {current.agentResponse.body}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {formatDate(current.agentResponse.respondedAt)}
          </p>
          {isAgentOwner && (
            <button
              type="button"
              onClick={() => setRespondOpen(true)}
              className="mt-2 text-xs font-medium text-neutral-600 underline-offset-2 hover:underline"
            >
              Edit response
            </button>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
        {isAgentOwner && !current.agentResponse && (
          <button
            type="button"
            onClick={() => setRespondOpen(true)}
            className="inline-flex items-center gap-1 font-medium text-neutral-700 hover:text-neutral-900"
          >
            <MessageSquare size={13} /> Respond
          </button>
        )}
        {canEditReview && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="font-medium text-neutral-600 hover:text-neutral-900"
          >
            Edit
          </button>
        )}
        {canEditReview && (
          <button
            type="button"
            onClick={handleDelete}
            className="font-medium text-neutral-600 hover:text-neutral-900"
          >
            Delete
          </button>
        )}
        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="inline-flex items-center gap-1 font-medium text-neutral-500 hover:text-neutral-900"
        >
          <Flag size={13} /> Report
        </button>
      </div>

      <RespondModal
        open={respondOpen}
        onClose={() => setRespondOpen(false)}
        reviewId={current._id || current.id}
        initialBody={current.agentResponse?.body || ''}
        onResponded={handleResponded}
      />
      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="review"
        targetId={current._id || current.id}
      />
    </article>
  );
}