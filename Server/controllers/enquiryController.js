import Enquiry from '../models/Enquiry.js';
import AdminDecision from '../models/AdminDecision.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const clean = (value) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';

// POST /api/enquiries — public home page enquiry form.
export const createEnquiry = async (req, res) => {
  try {
    const name = clean(req.body?.name);
    const email = clean(req.body?.email).toLowerCase();
    const phone = clean(req.body?.phone);
    const message =
      typeof req.body?.message === 'string' && req.body.message.trim()
        ? req.body.message.trim()
        : null;

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'Name must be 2 to 100 characters.',
      });
    }
    if (!EMAIL_RE.test(email) || email.length > 200) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid email address.',
      });
    }
    const digits = phone.replace(/\D/g, '');
    if (
      phone.length < 7 ||
      phone.length > 30 ||
      digits.length < 7 ||
      digits.length > 15 ||
      !/^[\d\s()+-]+$/.test(phone)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid phone number.',
      });
    }
    if (message && message.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Message must be at most 2000 characters.',
      });
    }

    const enquiry = await Enquiry.create({
      name,
      email,
      phone,
      message,
      source: clean(req.body?.source).slice(0, 50) || 'home',
    });

    return res.status(201).json({
      success: true,
      message: 'Thanks! Our team will contact you soon.',
      enquiry: {
        id: String(enquiry._id),
        createdAt: enquiry.createdAt,
      },
    });
  } catch (error) {
    console.error('createEnquiry failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Could not send your enquiry. Please try again.',
    });
  }
};

const STATUSES = ['new', 'contacted', 'closed'];

// GET /api/admin/enquiries
export const listEnquiries = async (req, res) => {
  try {
    const { status, q } = req.query || {};
    const page = Math.max(1, Number(req.query?.page) || 1);
    const limit = 20;
    const filter = {};
    if (status && STATUSES.includes(status)) filter.status = status;
    if (typeof q === 'string' && q.trim()) {
      const rx = new RegExp(
        q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i',
      );
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }

    const [enquiries, total, newCount] = await Promise.all([
      Enquiry.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Enquiry.countDocuments(filter),
      Enquiry.countDocuments({ status: 'new' }),
    ]);

    return res.status(200).json({
      success: true,
      enquiries,
      total,
      newCount,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error('listEnquiries failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load enquiries.',
    });
  }
};

// PATCH /api/admin/enquiries/:id — { status }
export const updateEnquiryStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Enquiry not found.' });
    }
    const previousStatus = enquiry.status;
    enquiry.status = status;
    await enquiry.save();

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'enquiry_status',
      targetType: 'enquiry',
      targetId: enquiry._id,
      note: null,
      meta: { previousStatus, status },
    }).catch(() => undefined);

    return res.status(200).json({ success: true, enquiry });
  } catch (error) {
    console.error('updateEnquiryStatus failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update enquiry.',
    });
  }
};

// DELETE /api/admin/enquiries/:id
export const deleteEnquiry = async (req, res) => {
  try {
    const enquiry = await Enquiry.findByIdAndDelete(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Enquiry not found.' });
    }
    await AdminDecision.create({
      actorId: req.user._id,
      action: 'enquiry_deleted',
      targetType: 'enquiry',
      targetId: enquiry._id,
      note: null,
      meta: { name: enquiry.name, email: enquiry.email },
    }).catch(() => undefined);
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('deleteEnquiry failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete enquiry.',
    });
  }
};
