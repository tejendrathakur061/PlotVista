import { useCallback, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';

const MAX_SIZE_MB = 50;
const RESUMABLE_THRESHOLD_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['video/mp4', 'video/webm']);
const isActive = (upload) =>
  ['queued', 'uploading'].includes(upload.status);

const createUploadId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function VideoUploader({
  listingId,
  videoCount,
  disabled,
  onUploaded,
  onQueueBusyChange,
  maxCount = 1,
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

  const uploadSimple = async (upload, controller, setProgress) => {
    const formData = new FormData();
    formData.append('video', upload.file, upload.file.name);
    const { data } = await api.post(`/properties/${listingId}/video`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      signal: controller.signal,
      onUploadProgress: (event) => {
        const progress = event.total
          ? Math.round((event.loaded / event.total) * 100)
          : 0;
        setProgress(progress);
      },
    });
    return data;
  };

  const uploadResumable = async (upload, controller, setProgress) => {
    let state = upload.resumeState || null;
    if (!state) {
      const { data: init } = await api.post(
        `/properties/${listingId}/video/upload-init`,
        {},
        { signal: controller.signal },
      );
      state = {
        init,
        start: 0,
        uniqueUploadId: init.uniqueUploadId,
        result: null,
      };
    }

    const total = upload.file.size;
    const chunkSize = state.init.chunkSize;
    let start = state.start;
    let result = state.result;

    while (start < total) {
      const end = Math.min(start + chunkSize, total) - 1;
      const chunk = upload.file.slice(start, end + 1);
      const formData = new FormData();
      formData.append('file', chunk, upload.file.name);
      formData.append('api_key', state.init.apiKey);
      formData.append('timestamp', state.init.timestamp);
      formData.append('signature', state.init.signature);
      formData.append('folder', state.init.folder);

      let success = false;
      let lastError;
      for (let retry = 0; retry < 3; retry++) {
        try {
          const response = await fetch(state.init.uploadUrl, {
            method: 'POST',
            headers: {
              'Content-Range': `bytes ${start}-${end}/${total}`,
              'X-Unique-Upload-Id': state.uniqueUploadId,
            },
            body: formData,
            signal: controller.signal,
          });
          const data = await response.json();
          if (!response.ok) {
            throw new Error(
              data?.error?.message || 'Chunk upload failed.',
            );
          }
          if (data?.public_id && data?.secure_url) {
            result = data;
          }
          success = true;
          break;
        } catch (error) {
          if (controller.signal.aborted) throw error;
          lastError = error;
          if (retry < 2) {
            await new Promise((resolve) =>
              setTimeout(resolve, 1000 * (retry + 1)),
            );
          }
        }
      }
      if (!success) throw lastError;

      start = end + 1;
      setProgress(Math.round((start / total) * 100));
      state.start = start;
      state.result = result;
      upload.resumeState = state;
    }

    if (!result?.public_id || !result?.secure_url) {
      throw new Error('Resumable upload did not finish.');
    }

    const { data } = await api.post(
      `/properties/${listingId}/video/upload-complete`,
      {
        publicId: result.public_id,
        secureUrl: result.secure_url,
        url: result.url,
        duration: result.duration,
        bytes: result.bytes,
        format: result.format,
        mimeType: upload.file.type,
      },
      { signal: controller.signal },
    );
    upload.resumeState = null;
    return data;
  };

  const uploadOne = useCallback(
    async (upload) => {
      if (disabled || !listingId) {
        updateUploads((current) =>
          current.map((item) =>
            item.id === upload.id ? { ...item, status: 'cancelled' } : item,
          ),
        );
        return;
      }

      const controller = new AbortController();
      abortControllersRef.current.set(upload.id, controller);
      updateUploads((current) =>
        current.map((item) =>
          item.id === upload.id
            ? { ...item, status: 'uploading', progress: 0, error: '' }
            : item,
        ),
      );

      const setProgress = (progress) =>
        updateUploads((current) =>
          current.map((item) =>
            item.id === upload.id ? { ...item, progress } : item,
          ),
        );

      try {
        const data =
          upload.file.size >= RESUMABLE_THRESHOLD_BYTES
            ? await uploadResumable(upload, controller, setProgress)
            : await uploadSimple(upload, controller, setProgress);

        await onUploaded(data);
        updateUploads((current) =>
          current.filter((item) => item.id !== upload.id),
        );
      } catch (error) {
        const cancelled =
          controller.signal.aborted ||
          error.name === 'AbortError' ||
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
                  resumeState: cancelled ? null : item.resumeState,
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
  const atLimit = videoCount + activeCount >= maxCount;

  const handleFileSelection = (event) => {
    if (disabled || !listingId) {
      event.target.value = '';
      return;
    }

    const selectedFiles = Array.from(event.target.files || []).filter((file) =>
      ALLOWED_TYPES.has(file.type),
    );
    const queuedCount = uploadsRef.current.filter(isActive).length;
    const availableSlots = Math.max(
      0,
      maxCount - videoCount - queuedCount,
    );
    const filesToQueue = selectedFiles.slice(0, availableSlots);

    setLimitExceeded(
      filesToQueue.length < (event.target.files?.length || 0),
    );
    if (filesToQueue.length > 0) {
      const newUploads = filesToQueue.map((file) => ({
        id: createUploadId(),
        file,
        status: 'queued',
        progress: 0,
        error: '',
        resumeState: null,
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
    if (disabled || !listingId || videoCount + activeCount >= maxCount) return;
    void uploadOne({ ...upload, status: 'queued' });
  };

  const removeUpload = (uploadId) => {
    updateUploads((current) =>
      current.filter((item) => item.id !== uploadId),
    );
  };

  return (
    <section className="space-y-4" aria-label="Upload listing video">
      <label
        className={`group flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-colors ${
          disabled || atLimit
            ? 'cursor-not-allowed border-neutral-200 bg-neutral-50 opacity-60'
            : 'cursor-pointer border-sky-200 bg-sky-50/40 hover:border-sky-400 hover:bg-sky-50'
        }`}
      >
        <span className="grid size-11 place-items-center rounded-full bg-white text-sky-600 shadow-sm ring-1 ring-sky-100">
          <Film size={20} aria-hidden="true" />
        </span>
        <span className="font-medium text-neutral-900">Choose video</span>
        <span className="text-sm text-neutral-500">
          MP4 or WebM, up to {MAX_SIZE_MB} MB.
        </span>
        <span className="mt-1 inline-flex h-8 items-center rounded-full bg-sky-600 px-4 text-xs font-medium text-white transition-colors group-hover:bg-sky-700">
          Browse video
        </span>
        <input
          className="sr-only"
          type="file"
          accept="video/mp4,video/webm"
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
        <ul className="space-y-3" aria-label="Video upload queue">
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
                    {upload.status === 'uploading' && `${upload.progress}%`}
                    {upload.status === 'failed' && 'Upload failed'}
                    {upload.status === 'cancelled' && 'Cancelled'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {upload.status === 'uploading' ? (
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