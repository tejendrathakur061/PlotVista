export const DEAL_DOCUMENT_TYPES = Object.freeze([
  'kyc',
  'contract',
  'rental_agreement',
  'id_proof',
  'income_proof',
  'noc',
  'other',
]);

export const REQUIRED_DEAL_DOCUMENTS = Object.freeze({
  sale: Object.freeze(['id_proof', 'contract']),
  rent: Object.freeze(['id_proof', 'rental_agreement']),
});

export const MAX_DEAL_DOCUMENTS = 20;
export const MAX_DEAL_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_DEAL_DOCUMENT_MIME_TYPES = Object.freeze([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const getRequiredDealDocuments = (listingMode) =>
  REQUIRED_DEAL_DOCUMENTS[listingMode] || [];

export const getMissingRequiredDocuments = (deal, uploadedTypes = []) => {
  const required = getRequiredDealDocuments(deal?.listingMode);
  const uploaded = new Set(uploadedTypes);
  return required.filter((type) => !uploaded.has(type));
};
