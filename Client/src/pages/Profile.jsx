import { useEffect, useRef, useState } from 'react';
import { Camera, LogOut, Monitor, Save } from 'lucide-react';
import { useNavigate, useOutletContext } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SellerVerificationSection from '@/components/profile/SellerVerificationSection';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const CROP_OUTPUT_SIZE = 512;
const allowedAvatarTypes = new Set([
  'image/avif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const hasProfileChanges = (form, user) => {
  if (
    form.name.trim() !== (user.name || '') ||
    form.userName.trim() !== (user.userName || '')
  ) {
    return true;
  }

  if (user.role !== 'buyer') return false;

  const preferences = user.preferences || {};
  const optionalNumber = (value) =>
    value === '' || value == null ? null : Number(value);

  return (
    form.location.trim() !== (preferences.location || '') ||
    optionalNumber(form.minPrice) !== (preferences.minPrice ?? null) ||
    optionalNumber(form.maxPrice) !== (preferences.maxPrice ?? null) ||
    optionalNumber(form.minBeds) !== (preferences.minBeds ?? null)
  );
};

export default function Profile() {
  const { user, setUser } = useOutletContext();
  const navigate = useNavigate();
  const { showToast, dismissToast } = useToast();
  const [form, setForm] = useState({
    name: user.name || '',
    userName: user.userName || '',
    location: user.preferences?.location || '',
    minPrice: user.preferences?.minPrice ?? '',
    maxPrice: user.preferences?.maxPrice ?? '',
    minBeds: user.preferences?.minBeds ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropDialogOpen, setCropDialogOpen] = useState(false);
  const [cropPreviewUrl, setCropPreviewUrl] = useState(null);
  const [cropImage, setCropImage] = useState(null);
  const [cropFile, setCropFile] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [cropViewportSize, setCropViewportSize] = useState(320);
  const [sessions, setSessions] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState('');
  const [sessionAction, setSessionAction] = useState('');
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

  useEffect(() => {
    let active = true;
    api
      .get('/users/me/sessions')
      .then(({ data }) => {
        if (!active) return;
        if (!Array.isArray(data.sessions)) {
          throw new Error('The server returned an invalid session list.');
        }
        setSessions(data.sessions);
        setSessionsError('');
      })
      .catch((requestError) => {
        if (!active) return;
        setSessionsError(
          requestError.response?.data?.message ||
            requestError.message ||
            'Unable to load signed-in devices.',
        );
      })
      .finally(() => {
        if (active) setSessionsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!window.location.hash) return;
    const id = window.location.hash.slice(1);
    const timer = setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (saving || !hasProfileChanges(form, user)) return;

    setSaving(true);
    dismissToast();

    const profile = {
      name: form.name,
      userName: form.userName,
    };

    if (user.role === 'buyer') {
      profile.preferences = {
        location: form.location,
        minPrice: form.minPrice === '' ? null : Number(form.minPrice),
        maxPrice: form.maxPrice === '' ? null : Number(form.maxPrice),
        minBeds: form.minBeds === '' ? null : Number(form.minBeds),
      };
    }

    try {
      const { data } = await api.patch('/users/me/profile', profile);
      setUser(data.user);
      setForm((current) => ({
        ...current,
        name: data.user.name,
        userName: data.user.userName,
      }));
      showToast({
        type: 'success',
        title: 'Profile updated',
        description: 'Your account details have been saved.',
      });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not save profile',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to save profile changes.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    dismissToast();
    if (!allowedAvatarTypes.has(file.type)) {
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

    setUploading(true);
    dismissToast();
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
      if (typeof data.avatarUrl !== 'string' || !data.avatarUrl) {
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
      setUploading(false);
    }
  };

  const handleSignOutSession = async (session) => {
    setSessionAction(session.id);
    setSessionsError('');
    dismissToast();
    try {
      const { data } = await api.delete(`/users/me/sessions/${session.id}`);
      if (data.currentSession) {
        showToast({
          type: 'success',
          title: 'Signed out',
          description: 'This device has been signed out.',
        });
        navigate('/login', { replace: true });
        return;
      }

      setSessions((currentSessions) =>
        currentSessions.filter((current) => current.id !== session.id),
      );
      showToast({
        type: 'success',
        title: 'Device signed out',
        description: 'That device can no longer access your account.',
      });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not sign out device',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to sign out that device.',
      });
    } finally {
      setSessionAction('');
    }
  };

  const handleSignOutOtherSessions = async () => {
    setSessionAction('others');
    setSessionsError('');
    dismissToast();
    try {
      const { data } = await api.post('/users/me/sessions/revoke-others');
      setSessions((currentSessions) =>
        currentSessions.filter((session) => session.isCurrent),
      );
      showToast({
        type: 'success',
        title:
          data.revokedCount > 0
            ? 'Other devices signed out'
            : 'No other active devices',
        description:
          data.revokedCount > 0
            ? `Signed out ${data.revokedCount} other device${data.revokedCount === 1 ? '' : 's'}.`
            : 'There were no other devices signed in.',
      });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not sign out devices',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to sign out other devices.',
      });
    } finally {
      setSessionAction('');
    }
  };

  const initials =
    user.name
      ?.trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'U';

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="mx-auto max-w-5xl px-6 pb-20 pt-32 lg:px-10">
        <div className="mb-10 space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-400">
            Account
          </p>
          <h1 className="font-serif text-4xl font-semibold text-neutral-900">
            Your profile
          </h1>
          <p className="text-sm text-neutral-500">
            Manage your account details and home search preferences.
          </p>
        </div>

        <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-100 font-serif text-3xl font-semibold text-neutral-700">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={`${user.name}'s profile`}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="space-y-2">
              <p className="font-serif text-2xl font-semibold text-neutral-900">
                {user.name}
              </p>
              <p className="text-sm text-neutral-500">
                @{user.userName} · {user.role}
              </p>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50">
                <Camera size={16} aria-hidden="true" />
                {uploading ? 'Uploading photo...' : 'Change profile photo'}
                <input
                  type="file"
                  accept="image/avif,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label="Choose a profile photo"
                  disabled={uploading}
                  onChange={handleAvatarChange}
                />
              </label>
            </div>
          </div>
        </section>

        <form onSubmit={handleSave} className="space-y-8">
          <section className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                Personal details
              </h2>
              <p className="text-sm text-neutral-500">
                Your email and account type are kept read-only.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="profile-name">Full name</Label>
                <Input
                  id="profile-name"
                  name="name"
                  autoComplete="name"
                  maxLength={80}
                  required
                  value={form.name}
                  onChange={updateForm}
                  className="h-11 bg-white"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-username">Username</Label>
                <Input
                  id="profile-username"
                  name="userName"
                  autoComplete="username"
                  minLength={3}
                  maxLength={30}
                  pattern="(?:[A-Za-z0-9._]|-){3,30}"
                  required
                  value={form.userName}
                  onChange={updateForm}
                  className="h-11 bg-white"
                />
                <p className="text-xs text-neutral-500">
                  Use 3-30 letters, numbers, dots, underscores, or hyphens.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-email">Email</Label>
                <Input
                  id="profile-email"
                  type="email"
                  value={user.email}
                  readOnly
                  className="h-11 bg-neutral-50 text-neutral-500"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="profile-role">Account type</Label>
                <Input
                  id="profile-role"
                  value={user.role === 'buyer' ? 'Buyer' : 'Seller'}
                  readOnly
                  className="h-11 bg-neutral-50 capitalize text-neutral-500"
                />
              </div>
            </div>
          </section>

          {user.role === 'buyer' && (
            <section className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Home preferences
                </h2>
                <p className="text-sm text-neutral-500">
                  Set the locations, budget, and bedroom count you prefer.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="preferred-location">Preferred location</Label>
                  <Input
                    id="preferred-location"
                    name="location"
                    value={form.location}
                    onChange={updateForm}
                    maxLength={100}
                    placeholder="City, neighborhood, or ZIP"
                    className="h-11 bg-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="minimum-budget">Minimum budget ($)</Label>
                  <Input
                    id="minimum-budget"
                    name="minPrice"
                    type="number"
                    min="0"
                    step="1"
                    value={form.minPrice}
                    onChange={updateForm}
                    className="h-11 bg-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="maximum-budget">Maximum budget ($)</Label>
                  <Input
                    id="maximum-budget"
                    name="maxPrice"
                    type="number"
                    min="0"
                    step="1"
                    value={form.maxPrice}
                    onChange={updateForm}
                    className="h-11 bg-white"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="minimum-bedrooms">Minimum bedrooms</Label>
                  <Input
                    id="minimum-bedrooms"
                    name="minBeds"
                    type="number"
                    min="0"
                    max="20"
                    step="1"
                    value={form.minBeds}
                    onChange={updateForm}
                    className="h-11 bg-white"
                  />
                </div>
              </div>
            </section>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={saving || !hasProfileChanges(form, user)}
              className="h-11 gap-2 rounded-full bg-neutral-900 px-6 hover:bg-neutral-800"
            >
              <Save size={16} aria-hidden="true" />
              {saving ? 'Saving changes...' : 'Save changes'}
            </Button>
          </div>
        </form>

        {user.role === 'seller' && (
          <div className="mt-8">
            <SellerVerificationSection />
          </div>
        )}

        <section className="mt-8 space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                Signed-in devices
              </h2>
              <p className="text-sm text-neutral-500">
                {sessionsLoading
                  ? 'Loading active sessions...'
                  : `${sessions.length} active session${sessions.length === 1 ? '' : 's'}. Each login is listed separately.`}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={
                sessionsLoading ||
                sessionAction !== '' ||
                sessions.filter((session) => !session.isCurrent).length === 0
              }
              onClick={handleSignOutOtherSessions}
              className="shrink-0"
            >
              {sessionAction === 'others'
                ? 'Signing out...'
                : 'Sign out other devices'}
            </Button>
          </div>

          {sessionsError && (
            <p className="text-sm text-destructive" role="alert">
              {sessionsError}
            </p>
          )}
          {!sessionsLoading && sessions.length > 0 && (
            <ul className="divide-y divide-neutral-100 border-t border-neutral-100">
              {sessions.map((session) => (
                <li
                  key={session.id}
                  className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-700">
                      <Monitor size={18} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <p className="font-medium text-neutral-900">
                        {session.deviceName || 'Browser on this device'}
                        {session.isCurrent && (
                          <span className="ml-2 inline-flex rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-600">
                            This device
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-neutral-500">
                        Signed in{' '}
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(session.createdAt))}
                      </p>
                      <p className="text-sm text-neutral-500">
                        Last active{' '}
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(session.lastSeenAt))}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={sessionAction !== ''}
                    onClick={() => handleSignOutSession(session)}
                    className="gap-2 sm:shrink-0"
                  >
                    <LogOut size={16} aria-hidden="true" />
                    {sessionAction === session.id
                      ? 'Signing out...'
                      : session.isCurrent
                        ? 'Sign out this device'
                        : 'Sign out'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {cropDialogOpen && cropImage && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="avatar-crop-title"
              className="w-full max-w-md space-y-5 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl"
            >
              <div className="space-y-1">
                <h2
                  id="avatar-crop-title"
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
                className="relative mx-auto aspect-square w-full max-w-xs touch-none cursor-move overflow-hidden rounded-full bg-neutral-100"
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
                <Label htmlFor="avatar-zoom">Zoom</Label>
                <input
                  id="avatar-zoom"
                  type="range"
                  min="1"
                  max="3"
                  step="0.01"
                  value={cropZoom}
                  onChange={(event) => setCropZoom(Number(event.target.value))}
                  className="w-full accent-neutral-900"
                />
              </div>

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={uploading}
                  onClick={closeCropDialog}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={uploading}
                  onClick={handleCropAndUpload}
                  className="bg-neutral-900 hover:bg-neutral-800"
                >
                  {uploading ? 'Uploading...' : 'Crop and upload'}
                </Button>
              </div>
            </section>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
