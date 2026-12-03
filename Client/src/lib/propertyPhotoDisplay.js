export const getPropertyDisplayPhotos = (property) => {
  const uploadedPhotos = Array.isArray(property?.photos)
    ? property.photos
        .map((photo, index) => ({
          id: photo.id || photo._id || photo.publicId || photo.url || index,
          url: photo.cardUrl || photo.thumbnailUrl || photo.url,
          isCover: Boolean(photo.isCover),
        }))
        .filter((photo) => photo.url)
    : [];

  if (uploadedPhotos.length > 0) return uploadedPhotos;

  const legacyImages = Array.isArray(property?.images)
    ? property.images
        .map((image, index) => ({
          id: image.publicId || image.url || index,
          url: image.url,
          isCover: index === 0,
        }))
        .filter((image) => image.url)
    : [];

  if (legacyImages.length > 0) return legacyImages;
  return property?.image ? [{ id: 'featured-image', url: property.image }] : [];
};

export const getPropertyCoverPhoto = (property) => {
  const photos = getPropertyDisplayPhotos(property);
  return photos.find((photo) => photo.isCover) || photos[0] || null;
};
