import { useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, ImageOff, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function SortablePhoto({
  photo,
  disabled,
  captionValue,
  onCaptionChange,
  onCaptionSave,
  onSetCover,
  onDelete,
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: photo.id, disabled });
  const captionChanged = captionValue !== (photo.caption || '');

  return (
    <article
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.55 : 1,
      }}
      className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
    >
      <div className="relative aspect-4/3 bg-neutral-100">
        <img
          src={photo.cardUrl || photo.url}
          alt={photo.caption || 'Property photo'}
          className="h-full w-full object-cover"
        />
        {photo.isCover && (
          <span className="absolute left-3 top-3 rounded-full bg-sky-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
            Cover
          </span>
        )}
        <button
          type="button"
          className="absolute right-2 top-2 rounded-full bg-white/95 p-2 text-neutral-700 shadow-sm transition hover:bg-white hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-50"
          aria-label={`Drag to reorder ${photo.caption || 'photo'}`}
          title="Drag to reorder"
          disabled={disabled}
          {...attributes}
          {...listeners}
        >
          <GripVertical size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="space-y-3 p-3.5">
        <div className="flex gap-2">
          <Input
            aria-label="Photo caption"
            value={captionValue}
            maxLength={300}
            placeholder="Add a caption"
            disabled={disabled}
            onChange={(event) => onCaptionChange(event.target.value)}
            className="h-9 min-w-0 rounded-full border-neutral-300 bg-white px-3.5 text-sm"
          />
          <Button
            type="button"
            variant="outline"
            disabled={disabled || !captionChanged}
            onClick={() => onCaptionSave(photo.id, captionValue)}
            className="h-9 shrink-0 rounded-full border-neutral-300 px-3.5 text-xs text-neutral-700"
          >
            Save
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {allowCover && (
            <Button
              type="button"
              variant="outline"
              disabled={disabled || photo.isCover}
              onClick={() => onSetCover(photo.id)}
              className={`h-8 rounded-full px-3.5 text-xs ${
                photo.isCover
                  ? 'border-sky-200 bg-sky-50 text-sky-700'
                  : 'border-neutral-300 text-neutral-700'
              }`}
            >
              {photo.isCover ? 'Cover photo' : 'Set as cover'}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            aria-label="Delete photo"
            disabled={disabled}
            onClick={() => onDelete(photo.id)}
            className="h-8 rounded-full px-3 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 size={14} aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>
    </article>
  );
}

export default function PhotoGrid({
  photos,
  disabled,
  onReorder,
  onCaptionSave,
  onSetCover,
  onDelete,
  allowCover = true,
  emptyMessage = 'No photos yet. Adding photos is optional.',
}) {
  const [captionDrafts, setCaptionDrafts] = useState({});
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const oldIndex = photos.findIndex((photo) => photo.id === active.id);
    const newIndex = photos.findIndex((photo) => photo.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(arrayMove(photos, oldIndex, newIndex).map((photo) => photo.id));
  };

  const handleCaptionSave = async (photoId, caption) => {
    const saved = await onCaptionSave(photoId, caption);
    if (saved) {
      setCaptionDrafts((current) => {
        const next = { ...current };
        delete next[photoId];
        return next;
      });
    }
  };

  const handleDelete = (photoId) => {

    onDelete(photoId);
    setCaptionDrafts((current) => {
      const next = { ...current };
      delete next[photoId];
      return next;
    });
  };

  if (photos.length === 0) {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50/60 px-4 text-center text-sm text-neutral-500">
        <ImageOff size={20} aria-hidden="true" />
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={photos.map((photo) => photo.id)}
        strategy={rectSortingStrategy}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo) => (
            <SortablePhoto
              key={photo.id}
              photo={photo}
              disabled={disabled}
              captionValue={
                Object.hasOwn(captionDrafts, photo.id)
                  ? captionDrafts[photo.id]
                  : photo.caption || ''
              }
              onCaptionChange={(value) =>
                setCaptionDrafts((current) => ({
                  ...current,
                  [photo.id]: value,
                }))
              }
              onCaptionSave={handleCaptionSave}
              onSetCover={onSetCover}
              onDelete={handleDelete}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
