import { useCallback, useRef, useState } from 'react';
import imageCompression from 'browser-image-compression';
import { ImagePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';

const isActive = (upload) =>
  ['queued', 'compressing', 'uploading'].includes(upload.status);

const createUploadId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function PhotoUploader({
  listingId,
  photoCount,
  disabled,
  onUploaded,
  onQueueBusyChange,
  category = 'photo',
  maxCount = 20,
}) {
  const [uploads, setUploads] = useState([]);
  const [limitExceeded, setLimitExceeded] = useState(false);
  const uploadsRef = useRef([]);
  const abortControllersRef = useRef(new Map());
  const processingRef = useRef(false);

  const updateUploads = useCallback(
    (update) => {
      const nextUploads =
        typeof update === 'function' ? update(uploadsRef.current) : update;
      uploadsRef.current = nextUploads;
      setUploads(nextUploads);
      onQueueBusyChange?.(nextUploads.some(isActive));
    },
    [onQueueBusyChange],
  );

  const uploadOne = useCallback(
    async (upload) => {
      if (disabled || !listingId) {
        updateUploads((current) =>
          current.map((item) =>
            item.id === upload.id
              ? { ...item, status: 'cancelled' }
              : item,
          ),
        );
        return;
      }

      const controller = new AbortController();
      abortControllersRef.current.set(upload.id, controller);
      updateUploads((current) =>
        current.map((item) =>
          item.id === upload.id
            ? { ...item, status: 'compressing', progress: 0, error: '' }
            : item,
        ),
      );

      try {
        const compressedFile = await imageCompression(upload.file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1920,
          useWebWorker: true,
          signal: controller.signal,
        });
        if (controller.signal.aborted) {
          throw new DOMException('Upload cancelled.', 'AbortError');
        }

        const formData = new FormData();
        formData.append('photo', compressedFile, compressedFile.name || upload.file.name);
        formData.append('category', category);
        updateUploads((current) =>
          current.map((item) =>
            item.id === upload.id ? { ...item, status: 'uploading' } : item,
          ),
        );

        const { data } = await api.post(
          `/properties/${listingId}/photos`,
          formData,
          {
            headers: { 'Content-Type': 'multipart/form-data' },
            signal: controller.signal,
            onUploadProgress: (event) => {
              const progress = event.total
                ? Math.round((event.loaded / event.total) * 100)
                : 0;
              updateUploads((current) =>
                current.map((item) =>
                  item.id === upload.id ? { ...item, progress } : item,
                ),
              );
            },
          },
        );

        await onUploaded(data);
        updateUploads((current) =>
          current.filter((item) => item.id !== upload.id),
        );
      } catch (error) {
        const cancelled =
          controller.signal.aborted || error.name === 'AbortError' ||
          error.code === 'ERR_CANCELED';
        updateUploads((current) =>
          current.map((item) =>
            item.id === upload.id
              ? {
                  ...item,
                  status: cancelled ? 'cancelled' : 'failed',
                  error: cancelled
                    ? 'Upload cancelled.'
                    : error.response?.data?.message ||
                      error.message ||
                      'Upload failed.',
                }
              : item,
          ),
        );
      } finally {
        abortControllersRef.current.delete(upload.id);
      }
    },
    [disabled, listingId, onUploaded, updateUploads],
  );

  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    try {
      while (true) {
        const nextUpload = uploadsRef.current.find(
          (upload) => upload.status === 'queued',
        );
        if (!nextUpload) break;
        await uploadOne(nextUpload);
      }
    } finally {
      processingRef.current = false;
    }
  }, [uploadOne]);

  const activeCount = uploads.filter(isActive).length;
  const atLimit = photoCount + activeCount >= maxCount;

  const handleFileSelection = (event) => {
    if (disabled || !listingId) {
      event.target.value = '';
      return;
    }

    const selectedFiles = Array.from(event.target.files || []);
    const queuedCount = uploadsRef.current.filter(isActive).length;
    const availableSlots = Math.max(
      0,
      maxCount - photoCount - queuedCount,
    );
    const filesToQueue = selectedFiles.slice(0, availableSlots);

    setLimitExceeded(filesToQueue.length < selectedFiles.length);
    if (filesToQueue.length > 0) {
      const newUploads = filesToQueue.map((file) => ({
        id: createUploadId(),
        file,
        status: 'queued',
        progress: 0,
        error: '',
      }));
      updateUploads((current) => [...current, ...newUploads]);
      void processQueue();
    }
    event.target.value = '';
  };

  const cancelUpload = (upload) => {
    const controller = abortControllersRef.current.get(upload.id);
    if (controller) {
      controller.abort();
      return;
    }
    updateUploads((current) =>
      current.map((item) =>
        item.id === upload.id ? { ...item, status: 'cancelled' } : item,
      ),
    );
  };

  const retryUpload = (upload) => {
            if (disabled || !listingId || photoCount + activeCount >= maxCount) return;
    void uploadOne({ ...upload, status: 'queued' });
  };

  const removeUpload = (uploadId) => {
    updateUploads((current) => current.filter((item) => item.id !== uploadId));
  };

  return (
    <section className="space-y-4" aria-label="Upload listing photos">
      <label
        className={`group flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-colors ${
          disabled || atLimit
            ? 'cursor-not-allowed border-neutral-200 bg-neutral-50 opacity-60'
            : 'cursor-pointer border-sky-200 bg-sky-50/40 hover:border-sky-400 hover:bg-sky-50'
        }`}
      >
        <span className="grid size-11 place-items-center rounded-full bg-white text-sky-600 shadow-sm ring-1 ring-sky-100">
          <ImagePlus size={20} aria-hidden="true" />
        </span>
        <span className="font-medium text-neutral-900">
          {category === 'floorplan' ? 'Choose floor plans' : 'Choose photos'}
        </span>
        <span className="text-sm text-neutral-500">
          JPEG, PNG, or WebP. {category === 'floorplan' ? 'Floor plans' : 'Photos'} are compressed before upload.
        </span>
        <span className="mt-1 inline-flex h-8 items-center rounded-full bg-sky-600 px-4 text-xs font-medium text-white transition-colors group-hover:bg-sky-700">
          {category === 'floorplan' ? 'Browse floor plans' : 'Browse photos'}
        </span>
        <input
          className="sr-only"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled || atLimit}
          onChange={handleFileSelection}
        />
      </label>

      {(atLimit || (limitExceeded && activeCount > 0)) && (
        <p
          className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800"
          role="status"
        >
          Limit reached ({maxCount})
        </p>
      )}

      {uploads.length > 0 && (
        <ul className="space-y-3" aria-label="Photo upload queue">
          {uploads.map((upload) => (
            <li
              key={upload.id}
              className="rounded-2xl border border-neutral-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-900">
                    {upload.file.name}
                  </p>
                  <p className="mt-1 text-xs text-neutral-600">
                    {upload.status === 'queued' && 'Waiting to upload'}
                    {upload.status === 'compressing' && 'Compressing…'}
                    {upload.status === 'uploading' && `${upload.progress}%`}
                    {upload.status === 'failed' && 'Upload failed'}
                    {upload.status === 'cancelled' && 'Cancelled'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {['queued', 'compressing', 'uploading'].includes(
                    upload.status,
                  ) ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => cancelUpload(upload)}
                      disabled={disabled}
                      className="h-8 rounded-full border-neutral-300 px-3.5 text-xs text-neutral-700"
                    >
                      Cancel
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => retryUpload(upload)}
                        disabled={disabled || atLimit}
                        className="h-8 rounded-full border-neutral-300 px-3.5 text-xs text-neutral-700"
                      >
                        Retry
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => removeUpload(upload.id)}
                        className="h-8 rounded-full px-3.5 text-xs text-neutral-600"
                      >
                        Remove
                      </Button>
                    </>
                  )}
                </div>
              </div>
              {upload.status === 'uploading' && (
                <progress
                  className="mt-3 h-2 w-full accent-sky-600"
                  value={upload.progress}
                  max="100"
                  aria-label={`Upload progress for ${upload.file.name}`}
                />
              )}
              {upload.error && (
                <p className="mt-2 text-sm text-red-700" role="alert">
                  {upload.error}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
