const hasValue = (value) =>
  value !== null &&
  value !== undefined &&
  String(value).trim() !== '';

const hasNonNegativeNumber = (value) =>
  hasValue(value) && Number.isFinite(Number(value)) && Number(value) >= 0;

export const getMissingListingFields = (formState) => {
  const blocking = [];
  const warnings = [];

  if (!formState.title?.trim()) blocking.push('Title');
  if (!formState.propertyType) blocking.push('Property type');
  if (!['sale', 'rent'].includes(formState.listingMode)) {
    blocking.push('Listing mode');
  } else if (formState.listingMode === 'sale') {
    if (!hasNonNegativeNumber(formState.salePrice)) {
      blocking.push('Sale price');
    }
  } else if (!hasNonNegativeNumber(formState.rentAmount)) {
    blocking.push('Rent amount');
  }

  if (!Array.isArray(formState.photos) || formState.photos.length === 0) {
    warnings.push('At least one photo');
  }
  if (!hasValue(formState.bedrooms)) warnings.push('Bedrooms');
  if (!hasValue(formState.bathrooms)) warnings.push('Bathrooms');
  if (!hasValue(formState.area)) warnings.push('Area');
  if (!formState.address?.trim()) warnings.push('Address');

  return { blocking, warnings };
};
