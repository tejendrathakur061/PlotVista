import cloudinary, { uploadBufferToCloudinary } from '../config/cloudinary.js';
import SellerVerification from '../models/SellerVerification.js';
import AdminDecision from '../models/AdminDecision.js';
import { getSellerVerificationStatus } from '../utils/sellerVerificationStatus.js';

const DOCUMENT_TYPES = new Set([
  'license',
  'agency_registration',
  'id_proof',
  'other',
]);

const toPublicVerification = (verification) => ({
  license: verification.license,
  agencyName: verification.agencyName,
  documentType: verification.documentType,
  uploadedAt: verification.uploadedAt,
  updatedAt: verification.updatedAt,
  isVerified: verification.isVerified,
  verifiedAt: verification.verifiedAt,
});

const toPublicVerificationDetails = (verification) => ({
  ...toPublicVerification(verification),
  status: getSellerVerificationStatus(verification),
  rejectionReason: verification.rejectionReason,
  submittedAt: verification.createdAt,
  reviewedAt: verification.reviewedAt,
});

const getVerificationDetails = (body) => {
  const fields =
    body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const license =
    typeof fields.license === 'string' ? fields.license.trim() : '';
  const agencyName =
    typeof fields.agencyName === 'string' ? fields.agencyName.trim() : '';
  const documentType =
    typeof fields.documentType === 'string'
      ? fields.documentType.trim()
      : '';

  if (!license || license.length > 120) {
    return { error: 'License must be between 1 and 120 characters.' };
  }
  if (!agencyName || agencyName.length > 160) {
    return { error: 'Agency name must be between 1 and 160 characters.' };
  }
  if (!DOCUMENT_TYPES.has(documentType)) {
    return { error: 'A valid document type is required.' };
  }

  return { license, agencyName, documentType };
};

const uploadVerificationDocument = async (file) => {
  try {
    const uploaded = await uploadBufferToCloudinary(file.buffer, {
      folder: 'plotvista/seller-documents',
      resource_type: 'auto',
    });
    if (!uploaded.secure_url || !uploaded.public_id) {
      console.error(
        'Cloudinary seller document response is missing its URL or public ID.',
      );
      if (uploaded.public_id) {
        await cloudinary.uploader.destroy(uploaded.public_id, {
          resource_type: uploaded.resource_type || 'image',
        });
      }
      return {
        error: {
          status: 502,
          message: 'Cloudinary did not return a valid document.',
        },
      };
    }

    return { uploaded };
  } catch (error) {
    console.error('Cloudinary seller document upload failed:', error.message);
    const invalidFile = error.http_code === 400;
    return {
      error: {
        status: invalidFile ? 400 : 502,
        message: invalidFile
          ? 'The uploaded document is not valid.'
          : 'Failed to upload verification document.',
      },
    };
  }
};

const removeUploadedDocument = async (publicId, resourceType) => {
  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType || 'image',
    });
  } catch (error) {
    console.error(
      'Failed to clean up seller verification document:',
      error.message,
    );
  }
};

export const getMySellerVerification = async (req, res) => {
  try {
    const verification = await SellerVerification.findOne({
      userId: req.user._id,
    }).lean();

    if (!verification) {
      return res.status(200).json({
        success: true,
        submitted: false,
      });
    }

    return res.status(200).json({
      success: true,
      submitted: true,
      verification: toPublicVerificationDetails(verification),
    });
  } catch (error) {
    console.error('Failed to load seller verification:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load seller verification.',
    });
  }
};

export const submitMySellerVerification = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can submit verification.',
    });
  }

  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'Verification document is required.',
    });
  }

  const details = getVerificationDetails(req.body);
  if (details.error) {
    return res.status(400).json({
      success: false,
      message: details.error,
    });
  }

  try {
    const existing = await SellerVerification.exists({ userId: req.user._id });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Seller verification is already submitted.',
      });
    }

    const uploadResult = await uploadVerificationDocument(req.file);
    if (uploadResult.error) {
      return res.status(uploadResult.error.status).json({
        success: false,
        message: uploadResult.error.message,
      });
    }
    const { uploaded } = uploadResult;

    let verification;
    try {
      verification = await SellerVerification.create({
        userId: req.user._id,
        ...details,
        documentUrl: uploaded.secure_url,
        documentPublicId: uploaded.public_id,
        documentResourceType: uploaded.resource_type,
        uploadedAt: new Date(),
        isVerified: false,
      });
    } catch (error) {
      console.error('Failed to save seller verification:', error.message);
      await removeUploadedDocument(uploaded.public_id, uploaded.resource_type);

      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'Seller verification is already submitted.',
        });
      }

      return res.status(500).json({
        success: false,
        message: 'Failed to save seller verification.',
      });
    }

    return res.status(201).json({
      success: true,
      verification: toPublicVerification(verification),
    });
  } catch (error) {
    console.error('Seller verification submission failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to submit seller verification.',
    });
  }
};

/**
 * GET /api/users/admin/seller-verifications
 * Admin queue. `?status=pending|approved|rejected` narrows the list.
 */
export const listSellerVerifications = async (req, res) => {
  const allowed = ['pending', 'approved', 'rejected'];
  const status = allowed.includes(req.query?.status) ? req.query.status : '';

  try {
    const rows = await SellerVerification.find(status ? { status } : {})
      .sort({ createdAt: 1 })
      .populate('userId', 'name email userName')
      .lean();

    return res.status(200).json({
      success: true,
      items: rows.map((row) => ({
        id: String(row._id),
        agent: {
          id: row.userId?._id ? String(row.userId._id) : null,
          name: row.userId?.name || 'Unknown agent',
          email: row.userId?.email || null,
          userName: row.userId?.userName || null,
        },
        license: row.license,
        agencyName: row.agencyName,
        documentType: row.documentType,
        documentUrl: row.documentUrl,
        status: getSellerVerificationStatus(row),
        rejectionReason: row.rejectionReason || null,
        submittedAt: row.createdAt,
        reviewedAt: row.reviewedAt || null,
        verifiedAt: row.verifiedAt || null,
      })),
    });
  } catch (error) {
    console.error('Failed to load seller verifications:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load agent verifications.',
    });
  }
};

/**
 * PATCH /api/users/admin/seller-verifications/:id
 * Body: { decision: 'approve' | 'reject', reason?: string }
 * One decision per submission; only a pending verification can be decided.
 */
export const decideSellerVerification = async (req, res) => {
  const { decision, reason } = req.body || {};

  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({
      success: false,
      message: 'Decision must be approve or reject.',
    });
  }

  const rejectionReason =
    typeof reason === 'string' ? reason.trim() : '';
  if (decision === 'reject' && (!rejectionReason || rejectionReason.length > 500)) {
    return res.status(400).json({
      success: false,
      message: 'A rejection reason is required (500 characters or fewer).',
    });
  }

  if (!req.params.id || !req.params.id.match(/^[a-f\d]{24}$/i)) {
    return res.status(400).json({
      success: false,
      message: 'A valid verification id is required.',
    });
  }

  try {
    const verification = await SellerVerification.findById(req.params.id);
    if (!verification) {
      return res
        .status(404)
        .json({ success: false, message: 'Verification not found.' });
    }

    if (getSellerVerificationStatus(verification) !== 'pending') {
      return res.status(409).json({
        success: false,
        message: 'Only a pending verification can be decided.',
      });
    }

    const now = new Date();
    verification.status = decision === 'approve' ? 'approved' : 'rejected';
    verification.isVerified = decision === 'approve';
    verification.verifiedAt = decision === 'approve' ? now : null;
    verification.rejectionReason =
      decision === 'reject' ? rejectionReason : null;
    verification.reviewedAt = now;
    verification.reviewedBy = req.user._id;
    await verification.save();

    await AdminDecision.create({
      actorId: req.user._id,
      action: decision === 'approve' ? 'verification_approved' : 'verification_rejected',
      targetType: 'verification',
      targetId: verification._id,
      note: rejectionReason || null,
      meta: { decision, reviewedBy: req.user._id },
    });

    return res.status(200).json({
      success: true,
      verification: {
        id: String(verification._id),
        status: getSellerVerificationStatus(verification),
        rejectionReason: verification.rejectionReason,
        reviewedAt: verification.reviewedAt,
      },
    });
  } catch (error) {
    console.error('Seller verification decision failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save the decision.',
    });
  }
};

export const updateMySellerVerification = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can update verification.',
    });
  }

  const details = getVerificationDetails(req.body);
  if (details.error) {
    return res.status(400).json({
      success: false,
      message: details.error,
    });
  }

  try {
    const verification = await SellerVerification.findOne({
      userId: req.user._id,
    });
    if (!verification) {
      return res.status(404).json({
        success: false,
        message: 'Seller verification has not been submitted.',
      });
    }

    const previousDocument = req.file
      ? {
          publicId: verification.documentPublicId,
          resourceType:
            verification.documentResourceType ||
            (verification.documentUrl?.includes('/image/upload/')
              ? 'image'
              : 'raw'),
        }
      : null;

    let uploaded;
    if (req.file) {
      const uploadResult = await uploadVerificationDocument(req.file);
      if (uploadResult.error) {
        return res.status(uploadResult.error.status).json({
          success: false,
          message: uploadResult.error.message,
        });
      }
      uploaded = uploadResult.uploaded;
    }

    // A resubmission goes back into the admin queue.
    Object.assign(verification, details, {
      isVerified: false,
      verifiedAt: null,
      status: 'pending',
      rejectionReason: null,
      reviewedAt: null,
      reviewedBy: null,
    });
    if (uploaded) {
      verification.documentUrl = uploaded.secure_url;
      verification.documentPublicId = uploaded.public_id;
      verification.documentResourceType = uploaded.resource_type;
      verification.uploadedAt = new Date();
    }

    try {
      await verification.save();
    } catch (error) {
      console.error('Failed to update seller verification:', error.message);
      if (uploaded) {
        await removeUploadedDocument(uploaded.public_id, uploaded.resource_type);
      }
      return res.status(500).json({
        success: false,
        message: 'Failed to update seller verification.',
      });
    }

    if (uploaded && previousDocument?.publicId) {
      await removeUploadedDocument(
        previousDocument.publicId,
        previousDocument.resourceType,
      );
    }

    return res.status(200).json({
      success: true,
      verification: toPublicVerification(verification),
    });
  } catch (error) {
    console.error('Seller verification update failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update seller verification.',
    });
  }
};
