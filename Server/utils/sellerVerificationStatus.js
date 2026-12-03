export const getSellerVerificationStatus = (verification) => {
  if (!verification) return null;
  if (verification.status === 'rejected') return 'rejected';
  if (verification.isVerified === true) return 'approved';
  return verification.status || null;
};
