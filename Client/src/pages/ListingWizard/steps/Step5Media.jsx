import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import { lazy, Suspense } from 'react';
const PhotoGrid = lazy(() => import('../components/PhotoGrid'));
const PhotoUploader = lazy(() => import('../components/PhotoUploader'));
import VideoUploader from '../components/VideoUploader';

const photoCategory = (photo) => (photo?.category === 'floorplan' ? 'floorplan' : 'photo');

export default function Step5Media({
  listingId,
  photos,
  videos,
  tour360,
  onPhotosChange,
  onVideosChange,
  onTour360Change,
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
  const [videoCaptionDraft, setVideoCaptionDraft] = useState(
    videoItems[0]?.caption || '',
  );
  useEffect(() => {
    setVideoCaptionDraft(videoItems[0]?.caption || '');
  }, [videoItems]);
  const canWrite = Boolean(listingId && isDraft && !disabled);

  const photoItems = (photos || []).filter((photo) => photoCategory(photo) === 'photo');
  const floorPlanItems = (photos || []).filter(
    (photo) => photoCategory(photo) === 'floorplan',
  );
  const videoItems = Array.isArray(videos) ? videos : [];
  const [tourUrl, setTourUrl] = useState(tour360?.embedUrl || '');
  const [tourProvider, setTourProvider] = useState(
    tour360?.provider || 'matterport',
  );
  const [tourCaption, setTourCaption] = useState(tour360?.caption || '');
  const [tourError, setTourError] = useState('');
  useEffect(() => {
    setTourUrl(tour360?.embedUrl || '');
    setTourProvider(tour360?.provider || 'matterport');
    setTourCaption(tour360?.caption || '');
  }, [tour360]);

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

  const applyVideoResponse = useCallback(
    (data) => {
      if (!canWrite) return;
      if (!Array.isArray(data?.videos)) {
        throw new Error('The server did not return the updated video list.');
      }
      onVideosChange(data.videos);
    },
    [canWrite, onVideosChange],
  );

  const handleUploadSuccess = useCallback(
    (data) => {
      if (!canWrite) {
        throw new Error('Uploads are only available for draft listings.');
      }
      applyPhotoResponse(data);
    },
    [applyPhotoResponse, canWrite],
  );

  const handleVideoUploadSuccess = useCallback(
    (data) => {
      if (!canWrite) {
        throw new Error('Uploads are only available for draft listings.');
      }
      applyVideoResponse(data);
    },
    [applyVideoResponse, canWrite],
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

  const runVideoMutation = useCallback(
    async (request, fallbackMessage) => {
      if (!canWrite || mutationBusy) return false;
      setMutationBusy(true);
      setActionError('');
      try {
        const { data } = await request();
        applyVideoResponse(data);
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
    [applyVideoResponse, canWrite, mutationBusy],
  );

  const saveCaption = (photoId, caption) =>
    runPhotoMutation(
      () =>
        api.patch(`/properties/${listingId}/photos/${photoId}`, {
          caption,
        }),
      'Unable to save the caption.',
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
      'Unable to delete the media item.',
    );

  const reorderPhotos = (orderedIds) =>
    runPhotoMutation(
      () =>
        api.patch(`/properties/${listingId}/photos/reorder`, {
          orderedIds,
        }),
      'Unable to reorder photos.',
    );

  const reorderFloorPlans = (orderedIds) =>
    runPhotoMutation(
      () =>
        api.patch(`/properties/${listingId}/photos/reorder`, {
          orderedIds,
        }),
      'Unable to reorder floor plans.',
    );

  const deleteVideo = (videoId) =>
    runVideoMutation(
      () => api.delete(`/properties/${listingId}/video/${videoId}`),
      'Unable to delete the video.',
    );

  const saveVideoCaption = (videoId, caption) =>
    runVideoMutation(
      () =>
        api.patch(`/properties/${listingId}/video/${videoId}`, {
          caption,
        }),
      'Unable to save the video caption.',
    );

  const saveTour = async () => {
    if (!canWrite || mutationBusy) return;
    if (!/^https?:\/\//i.test(tourUrl.trim())) {
      setTourError('Enter a valid http or https URL.');
      return;
    }
    setMutationBusy(true);
    setActionError('');
    setTourError('');
    try {
      const { data } = await api.put(`/properties/${listingId}/tour360`, {
        embedUrl: tourUrl.trim(),
        provider: tourProvider,
        caption: tourCaption.trim() || null,
      });
      onTour360Change(data.tour360);
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to save the 360 tour.',
      );
    } finally {
      setMutationBusy(false);
    }
  };

  const deleteTour = async () => {
    if (!canWrite || mutationBusy || !tour360) return;
    if (!window.confirm('Delete this 360 tour?')) return;
    setMutationBusy(true);
    setActionError('');
    try {
      await api.delete(`/properties/${listingId}/tour360`);
      onTour360Change(null);
    } catch (requestError) {
      setActionError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to delete the 360 tour.',
      );
    } finally {
      setMutationBusy(false);
    }
  };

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

      <Suspense fallback={null}>
        <PhotoUploader
        listingId={listingId}
        photoCount={photoItems.length}
        disabled={!canWrite || mutationBusy}
        onUploaded={handleUploadSuccess}
        onQueueBusyChange={setUploadBusy}
        category="photo"
        maxCount={20}
      />
      </Suspense>


      <Suspense fallback={null}>
        <PhotoGrid
        photos={photoItems}
        disabled={!canWrite || mutationBusy || uploadBusy}
        onReorder={reorderPhotos}
        onCaptionSave={saveCaption}
        onSetCover={setCover}
        onDelete={deletePhoto}
        allowCover
        emptyMessage="No photos yet. Adding photos is optional."
      />
      </Suspense>

      <header className="space-y-2 pt-4">
        <h2 className="font-heading text-2xl text-neutral-950">Floor Plans</h2>
        <p className="text-sm text-neutral-600">
          Add up to 5 floor plans. Floor plans are optional.
        </p>
      </header>

      <Suspense fallback={null}>
        <PhotoUploader
        listingId={listingId}
        photoCount={floorPlanItems.length}
        disabled={!canWrite || mutationBusy}
        onUploaded={handleUploadSuccess}
        onQueueBusyChange={setUploadBusy}
                category="floorplan"
        maxCount={5}
      />
      </Suspense>


      <Suspense fallback={null}>
        <PhotoGrid
        photos={floorPlanItems}
        disabled={!canWrite || mutationBusy || uploadBusy}
        onReorder={reorderFloorPlans}
        onCaptionSave={saveCaption}
        onSetCover={() => {}}
        onDelete={deletePhoto}
        allowCover={false}
        emptyMessage="No floor plans yet. Floor plans are optional."
      />
      </Suspense>

      <header className="space-y-2 pt-4">
        <h2 className="font-heading text-2xl text-neutral-950">Video</h2>
        <p className="text-sm text-neutral-600">
          Add one video up to 50 MB (MP4 or WebM). Video is optional.
        </p>
      </header>

      <VideoUploader
        listingId={listingId}
        videoCount={videoItems.length}
        disabled={!canWrite || mutationBusy}
        onUploaded={handleVideoUploadSuccess}
        onQueueBusyChange={setUploadBusy}
        maxCount={1}
      />

      {videoItems.map((video) => (
        <article
          key={video.id}
          className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4"
        >
          {video.thumbnailUrl && (
            <img
              src={video.thumbnailUrl}
              alt={video.caption || 'Video poster'}
              className="aspect-video w-full rounded-lg object-cover"
            />
          )}
          <video
            src={video.url}
            poster={video.thumbnailUrl}
            controls
            className="aspect-video w-full rounded-lg bg-black"
          />
          <div className="flex gap-2">
            <Input
              aria-label="Video caption"
              value={videoCaptionDraft}
              maxLength={300}
              placeholder="Add a caption"
              disabled={!canWrite || mutationBusy}
              onChange={(event) => setVideoCaptionDraft(event.target.value)}
              className="h-9 min-w-0 rounded-lg"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!canWrite || mutationBusy}
              onClick={() => saveVideoCaption(video.id, videoCaptionDraft)}
            >
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Delete video"
              disabled={!canWrite || mutationBusy}
              onClick={() => deleteVideo(video.id)}
            >
              Delete
            </Button>
          </div>
        </article>
      ))}

      <header className="space-y-2 pt-4">
        <h2 className="font-heading text-2xl text-neutral-950">
          360° Virtual Tour
        </h2>
        <p className="text-sm text-neutral-600">
          Add one embeddable 360° tour (Matterport, Kuula, or YouTube).
        </p>
      </header>

      <div className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4">
        <Input
          aria-label="360 tour URL"
          value={tourUrl}
          placeholder="https://..."
          disabled={!canWrite || mutationBusy}
          onChange={(event) => setTourUrl(event.target.value)}
          className="h-9 rounded-lg"
        />
        <select
          aria-label="360 tour provider"
          value={tourProvider}
          disabled={!canWrite || mutationBusy}
          onChange={(event) => setTourProvider(event.target.value)}
          className="h-9 w-full rounded-lg border border-neutral-300 px-3 text-sm"
        >
          <option value="matterport">Matterport</option>
          <option value="kuula">Kuula</option>
          <option value="youtube">YouTube</option>
        </select>
        <Input
          aria-label="360 tour caption"
          value={tourCaption}
          maxLength={300}
          placeholder="Add a caption (optional)"
          disabled={!canWrite || mutationBusy}
          onChange={(event) => setTourCaption(event.target.value)}
          className="h-9 rounded-lg"
        />
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!canWrite || mutationBusy || !tourUrl.trim()}
            onClick={saveTour}
          >
            {tour360 ? 'Update tour' : 'Save tour'}
          </Button>
          {tour360 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!canWrite || mutationBusy}
              onClick={deleteTour}
            >
              Delete
            </Button>
          )}
          {tour360 && (
            <span className="text-sm font-medium text-neutral-700">
              360° tour added
            </span>
          )}
        </div>
        {tourError && (
          <p className="text-sm text-red-700" role="alert">
            {tourError}
          </p>
        )}
      </div>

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