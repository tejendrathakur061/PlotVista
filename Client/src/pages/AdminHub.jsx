import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useOutletContext } from 'react-router';
import {
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Camera,
  ClipboardCheck,
  Copy,
  FileText,
  Flag,
  Gavel,
  Handshake,
  LoaderCircle,
  LogOut,
  Mail,
  Megaphone,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  ToggleLeft,
  Users,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const CROP_OUTPUT_SIZE = 512;
const ALLOWED_AVATAR_TYPES = new Set([
  'image/avif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const GROUPS = [
  {
    label: 'Insights',
    icon: BarChart3,
    sections: [
      {
        title: 'Platform Analytics',
        description: 'Listings, agents, leads and search trends across the platform.',
        to: '/admin/analytics',
        icon: BarChart3,
      },
    ],
  },
  {
    label: 'Moderation',
    icon: ShieldAlert,
    sections: [
      {
        title: 'Listing Review',
        description: 'Approve or reject listings that are waiting for moderation.',
        to: '/admin/listings',
        icon: ClipboardCheck,
      },
      {
        title: 'Reports',
        description: 'Open user reports and their status.',
        to: '/admin/reports',
        icon: Flag,
      },
      {
        title: 'Moderation Queue',
        description: 'Work through reports and listings that need a decision.',
        to: '/admin/moderation/queue',
        icon: ShieldAlert,
      },
      {
        title: 'Duplicate Suggestions',
        description: 'Review listings that look like duplicates and merge or dismiss them.',
        to: '/admin/duplicates',
        icon: Copy,
      },
      {
        title: 'Deals & Disputes',
        description: 'See disputed deals and their current state.',
        to: '/admin/deals',
        icon: Handshake,
      },
      {
        title: 'Decision Log',
        description: 'Every moderation decision and the reason behind it.',
        to: '/admin/decisions',
        icon: Gavel,
      },
    ],
  },
  {
    label: 'People',
    icon: Users,
    sections: [
      {
        title: 'Users Management',
        description: 'Search users, review accounts, ban or reactivate them.',
        to: '/admin/users',
        icon: Users,
      },
      {
        title: 'Agent Verifications',
        description: 'Approve sellers before they can submit listings.',
        to: '/admin/agents',
        icon: BadgeCheck,
      },
    ],
  },
  {
    label: 'Operations',
    icon: ToggleLeft,
    sections: [
      {
        title: 'Enquiries',
        description: 'Messages sent from the home page enquiry form.',
        to: '/admin/enquiries',
        icon: Mail,
      },
      {
        title: 'Audit Trail',
        description: 'The full log of admin actions with filters and export.',
        to: '/admin/audit',
        icon: ScrollText,
      },
      {
        title: 'Feature Flags',
        description: 'Turn platform features on or off.',
        to: '/admin/feature-flags',
        icon: ToggleLeft,
      },
      {
        title: 'Announcements',
        description: 'Publish and edit messages for users.',
        to: '/admin/announcements',
        icon: Megaphone,
      },
      {
        title: 'Site Content',
        description: 'Edit the text shown on public pages.',
        to: '/admin/content',
        icon: FileText,
      },
    ],
  },
];

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export default function AdminHub() {
  const { user, setUser } = useOutletContext();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [cropPreviewUrl, setCropPreviewUrl] = useState(null);
  const [cropImage, setCropImage] = useState(null);
  const [cropFile, setCropFile] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [cropViewportSize, setCropViewportSize] = useState(320);
  const avatarInputRef = useRef(null);
  const cropViewportRef = useRef(null);
  const dragStartRef = useRef(null);

  useEffect(() => {
    if (!cropPreviewUrl) return undefined;
    return () => URL.revokeObjectURL(cropPreviewUrl);
  }, [cropPreviewUrl]);

  useEffect(() => {
    if (!cropDialogOpen || !cropImage || !cropViewportRef.current) return;

    const size = cropViewportRef.current.clientWidth;
    if (!size) return;
    setCropViewportSize(size);

    const scale =
      Math.max(size / cropImage.naturalWidth, size / cropImage.naturalHeight) *
      cropZoom;
    setCropOffset({
      x: (size - cropImage.naturalWidth * scale) / 2,
      y: (size - cropImage.naturalHeight * scale) / 2,
    });
  }, [cropDialogOpen, cropImage, cropZoom]);

  if (user && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const handleAvatarChange = (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      showToast({
        type: 'error',
        title: 'Unsupported image',
        description: 'Choose an AVIF, JPEG, PNG, or WebP image.',
      });
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      showToast({
        type: 'error',
        title: 'Image is too large',
        description: 'Choose an image that is 5 MB or smaller.',
      });
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setCropFile(file);
      setCropImage(image);
      setCropPreviewUrl(previewUrl);
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
      setCropDialogOpen(true);
    };
    image.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      showToast({
        type: 'error',
        title: 'Could not open image',
        description: 'Choose a valid image file and try again.',
      });
    };
    image.src = previewUrl;
  };

  const closeCropDialog = () => {
    setCropDialogOpen(false);
    setCropPreviewUrl(null);
    setCropImage(null);
    setCropFile(null);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    dragStartRef.current = null;
  };

  const getRenderedImageSize = () => {
    if (!cropImage) return { width: 0, height: 0 };
    const scale =
      Math.max(
        cropViewportSize / cropImage.naturalWidth,
        cropViewportSize / cropImage.naturalHeight,
      ) * cropZoom;
    return {
      width: cropImage.naturalWidth * scale,
      height: cropImage.naturalHeight * scale,
    };
  };

  const clampCropOffset = (x, y) => {
    const renderedSize = getRenderedImageSize();
    return {
      x: Math.min(0, Math.max(cropViewportSize - renderedSize.width, x)),
      y: Math.min(0, Math.max(cropViewportSize - renderedSize.height, y)),
    };
  };

  const handleCropPointerDown = (event) => {
    if (!cropImage) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStartRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      offset: cropOffset,
    };
  };

  const handleCropPointerMove = (event) => {
    const dragStart = dragStartRef.current;
    if (!dragStart) return;
    setCropOffset(
      clampCropOffset(
        dragStart.offset.x + event.clientX - dragStart.pointerX,
        dragStart.offset.y + event.clientY - dragStart.pointerY,
      ),
    );
  };

  const handleCropPointerUp = () => {
    dragStartRef.current = null;
  };

  const handleCropAndUpload = async () => {
    if (!cropImage || !cropFile) return;

    setUploadingAvatar(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = CROP_OUTPUT_SIZE;
      canvas.height = CROP_OUTPUT_SIZE;
      const context = canvas.getContext('2d');
      if (!context) {
        throw new Error('Unable to prepare the cropped image.');
      }

      context.fillStyle = '#fff';
      context.fillRect(0, 0, CROP_OUTPUT_SIZE, CROP_OUTPUT_SIZE);
      const scale =
        Math.max(
          cropViewportSize / cropImage.naturalWidth,
          cropViewportSize / cropImage.naturalHeight,
        ) * cropZoom;
      const sourceX = -cropOffset.x / scale;
      const sourceY = -cropOffset.y / scale;
      const sourceSize = cropViewportSize / scale;
      context.drawImage(
        cropImage,
        sourceX,
        sourceY,
        sourceSize,
        sourceSize,
        0,
        0,
        CROP_OUTPUT_SIZE,
        CROP_OUTPUT_SIZE,
      );

      const croppedBlob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.92),
      );
      if (!croppedBlob) {
        throw new Error('Unable to prepare the cropped image.');
      }

      const croppedFile = new File(
        [croppedBlob],
        `${cropFile.name.replace(/\.[^.]+$/, '') || 'avatar'}.jpg`,
        { type: 'image/jpeg', lastModified: Date.now() },
      );
      const formData = new FormData();
      formData.append('avatar', croppedFile);
      const { data } = await api.post('/users/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (typeof data?.avatarUrl !== 'string' || !data.avatarUrl) {
        throw new Error('The server did not return an avatar URL.');
      }
      setUser((currentUser) => ({
        ...currentUser,
        avatarUrl: data.avatarUrl,
      }));
      showToast({
        type: 'success',
        title: 'Profile photo updated',
        description: 'Your new profile photo is now visible.',
      });
      closeCropDialog();
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not update photo',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to update your profile photo.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await api.post('/auth/logout');
    } catch {
      // Sign out locally even if the request fails.
    } finally {
      setUser?.(null);
      setSigningOut(false);
      navigate('/login', { replace: true });
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-24 pt-28 sm:px-8 lg:px-12"
      >
        <header className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white px-6 py-8 shadow-sm sm:px-10 sm:py-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-sky-100/70 blur-3xl"
          />
          <div className="relative">
            <div className="flex items-center justify-between gap-3">
              <p className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] text-neutral-600 sm:px-3 sm:text-[11px] sm:tracking-[0.18em]">
                <ShieldCheck size={13} aria-hidden="true" className="shrink-0 text-sky-600" />
                Admin workspace
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleLogout}
                disabled={signingOut}
                className="h-10 shrink-0 gap-2 rounded-full border-neutral-300 bg-white px-4 text-sm sm:h-11 sm:px-5"
              >
                <LogOut size={15} aria-hidden="true" />
                {signingOut ? 'Logging out…' : 'Logout'}
              </Button>
            </div>
            <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-[2.5rem] sm:leading-tight">
              Admin Panel
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-500 sm:mt-3 sm:text-base">
              Review listings, manage people, and keep the platform healthy.
            </p>
          </div>

          {user && (
            <div className="relative mt-6 flex flex-col gap-4 border-t border-neutral-200/80 pt-5 sm:mt-7 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:pt-6">
              <div className="flex items-center gap-4 sm:gap-6">
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sky-50 font-serif text-xl font-semibold text-sky-700 ring-4 ring-sky-50/70 sm:size-24 sm:text-3xl">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={`${user.name || 'Admin'} profile`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initials(user.name) || 'A'
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="truncate font-serif text-2xl font-semibold text-neutral-900 sm:text-3xl">
                    {user.name || 'Admin'}
                  </p>
                  {user.userName && (
                    <p className="truncate text-sm text-neutral-500">
                      @{user.userName}
                    </p>
                  )}
                  <p>
                    <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700">
                      Administrator
                    </span>
                  </p>
                  {user.email && (
                    <p className="truncate text-sm text-neutral-500">
                      {user.email}
                    </p>
                  )}
                </div>
              </div>
              <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 self-start rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 sm:self-center">
                {uploadingAvatar ? (
                  <LoaderCircle
                    size={15}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Camera size={15} aria-hidden="true" />
                )}
                {uploadingAvatar ? 'Uploading photo...' : 'Change profile photo'}
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/avif,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label="Choose a profile photo"
                  disabled={uploadingAvatar}
                  onChange={handleAvatarChange}
                />
              </label>
            </div>
          )}
        </header>

        <div className="mt-10 space-y-12">
          {GROUPS.map((group) => {
            const GroupIcon = group.icon;
            return (
              <section key={group.label} aria-label={group.label}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                      <GroupIcon size={20} strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-500">
                        Section
                      </p>
                      <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                        {group.label}
                      </h2>
                    </div>
                  </div>
                  <span className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-600">
                    {group.sections.length}{' '}
                    {group.sections.length === 1 ? 'tool' : 'tools'}
                  </span>
                </div>

                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {group.sections.map((section) => {
                    const Icon = section.icon;
                    return (
                      <Link
                        key={section.to}
                        to={section.to}
                        className="group relative flex flex-col rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-sky-200 hover:shadow-[0_18px_40px_-20px_rgb(2_132_199/0.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 sm:p-6"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 transition-colors duration-200 group-hover:bg-sky-600 group-hover:text-white">
                            <Icon size={21} strokeWidth={1.75} aria-hidden="true" />
                          </span>
                          <span className="flex size-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-400 transition-all duration-200 group-hover:border-neutral-900 group-hover:bg-neutral-900 group-hover:text-white">
                            <ArrowUpRight size={17} aria-hidden="true" />
                          </span>
                        </div>
                        <h3 className="mt-5 font-serif text-xl font-semibold text-neutral-900">
                          {section.title}
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-neutral-500">
                          {section.description}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </main>

      {cropDialogOpen && cropImage && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-neutral-950/55 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-avatar-crop-title"
            className="w-full max-w-md space-y-5 rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-7 max-h-[90vh] overflow-y-auto"
          >
            <div className="space-y-1">
              <h2
                id="admin-avatar-crop-title"
                className="font-serif text-2xl font-semibold text-neutral-900"
              >
                Crop profile photo
              </h2>
              <p className="text-sm text-neutral-500">
                Drag to position the image, then adjust the zoom.
              </p>
            </div>

            <div
              ref={cropViewportRef}
              className="relative mx-auto aspect-square w-full max-w-xs touch-none cursor-move overflow-hidden rounded-full bg-neutral-100 ring-1 ring-neutral-200"
              onPointerDown={handleCropPointerDown}
              onPointerMove={handleCropPointerMove}
              onPointerUp={handleCropPointerUp}
              onPointerCancel={handleCropPointerUp}
              onLostPointerCapture={handleCropPointerUp}
            >
              <img
                src={cropPreviewUrl}
                alt="Crop preview"
                draggable="false"
                className="pointer-events-none absolute left-0 top-0 max-w-none select-none"
                style={{
                  width: getRenderedImageSize().width,
                  height: getRenderedImageSize().height,
                  transform: `translate(${cropOffset.x}px, ${cropOffset.y}px)`,
                }}
              />
              <div className="pointer-events-none absolute inset-0 rounded-full border border-white/80" />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="admin-avatar-zoom"
                className="text-sm font-medium text-neutral-900"
              >
                Zoom
              </label>
              <input
                id="admin-avatar-zoom"
                type="range"
                min="1"
                max="3"
                step="0.01"
                value={cropZoom}
                onChange={(event) => setCropZoom(Number(event.target.value))}
                className="w-full accent-sky-600"
              />
            </div>

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={uploadingAvatar}
                onClick={closeCropDialog}
                className="h-10 rounded-full border-neutral-300 px-5 text-neutral-700"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={uploadingAvatar}
                onClick={handleCropAndUpload}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
              >
                {uploadingAvatar ? 'Uploading...' : 'Crop and upload'}
              </Button>
            </div>
          </section>
        </div>
      )}

      <Footer />
    </div>
  );
}
