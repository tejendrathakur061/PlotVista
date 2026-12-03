import { useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import PhotoGrid from '../components/PhotoGrid';
import PhotoUploader from '../components/PhotoUploader';

export default function Step5Media({
  listingId,
  photos,
  onPhotosChange,
  isDraft,
  disabled,
  saving,
  error,
  onBack,
  onNext,
}) {
  const { showToast } = useToast();
  const [mutationBusy, setMutationBusy] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const canWrite = Boolean(listingId && isDraft && !disabled);

  const applyPhotoResponse = useCallback(
    (data) => {
      if (!canWrite) return;
      if (!Array.isArray(data?.photos)) {
        throw new Error('The server did not return the updated photo list.');
      }

      onPhotosChange(data.photos);
      if (
        data.autoCoverSet ||
        (data.photos.length > 0 && !data.photos.some((photo) => photo.isCover))
      ) {
        showToast({
          type: 'success',
          title: 'First photo set as cover',
          description: 'The first listing photo is now the cover.',
        });
      }
    },
    [canWrite, onPhotosChange, showToast],
  );

  const handleUploadSuccess = useCallback(
    (data) => {
      if (!canWrite) {
        throw new Error('Photo uploads are only available for draft listings.');
      }
      applyPhotoResponse(data);
    },
    [applyPhotoResponse, canWrite],
  );

  const runPhotoMutation = useCallback(
    async (request, fallbackMessage) => {
      if (!canWrite || mutationBusy) return false;
      setMutationBusy(true);
      setActionError('');
      try {
        const { data } = await request();
        applyPhotoResponse(data);
        return true;
      } catch (requestError) {
        setActionError(
          requestError.response?.data?.message ||
            requestError.message ||
            fallbackMessage,
        );
        return false;
      } finally {
        setMutationBusy(false);
      }
    },
    [applyPhotoResponse, canWrite, mutationBusy],
  );

  const saveCaption = (photoId, caption) =>
    runPhotoMutation(
      () =>
        api.patch(`/properties/${listingId}/photos/${photoId}`, {
          caption,
        }),
      'Unable to save the photo caption.',
    );

  const setCover = (photoId) =>
    runPhotoMutation(
      () =>
        api.patch(`/properties/${listingId}/photos/${photoId}`, {
          isCover: true,
        }),
      'Unable to set the cover photo.',
    );

  const deletePhoto = (photoId) =>
    runPhotoMutation(
      () => api.delete(`/properties/${listingId}/photos/${photoId}`),
      'Unable to delete the photo.',
    );

  const reorderPhotos = (orderedIds) =>
    runPhotoMutation(
      () =>
        api.patch(`/properties/${listingId}/photos/reorder`, {
          orderedIds,
        }),
      'Unable to reorder photos.',
    );

  const handleNext = () => {
    if (!canWrite || mutationBusy || uploadBusy) return;
    onNext();
  };

  return (
    <section className="space-y-7" aria-labelledby="media-step-title">
      <header className="space-y-2">
        <h2
          id="media-step-title"
          className="font-heading text-2xl text-neutral-950"
        >
          Photos
        </h2>
        <p className="text-sm text-neutral-600">
          Add and arrange up to 20 photos. Photos are optional.
        </p>
      </header>

      <PhotoUploader
        listingId={listingId}
        photoCount={photos.length}
        disabled={!canWrite || mutationBusy}
        onUploaded={handleUploadSuccess}
        onQueueBusyChange={setUploadBusy}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {['Video', '360°', 'Floor Plan'].map((mediaType) => (
          <span key={mediaType} title="Coming soon">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled
              aria-label={`${mediaType}, coming soon`}
            >
              {mediaType} · Coming soon
            </Button>
          </span>
        ))}
      </div>

      <PhotoGrid
        photos={photos}
        disabled={!canWrite || mutationBusy || uploadBusy}
        onReorder={reorderPhotos}
        onCaptionSave={saveCaption}
        onSetCover={setCover}
        onDelete={deletePhoto}
      />

      {(error || actionError) && (
        <p className="text-sm text-red-700" role="alert">
          {actionError || error}
        </p>
      )}

      <div className="flex justify-between border-t border-neutral-200 pt-5">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={disabled || saving || mutationBusy || uploadBusy}
        >
          Back
        </Button>
        <Button
          type="button"
          size="lg"
          onClick={handleNext}
          disabled={!canWrite || saving || mutationBusy || uploadBusy}
        >
          {saving ? 'Saving…' : 'Continue'}
        </Button>
      </div>
    </section>
  );
}
