import { useEffect, useState } from 'react';
import { ArrowLeft, Bell, Mail, SlidersHorizontal } from 'lucide-react';
import { useNavigate, useOutletContext } from 'react-router';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

export default function NotificationPreferences() {
  const { user, setUser } = useOutletContext();
  const navigate = useNavigate();
  const { showToast, dismissToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [masterEnabled, setMasterEnabled] = useState(true);
  const [preferences, setPreferences] = useState([]);
  const [busyKey, setBusyKey] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/notifications/preferences')
      .then(({ data }) => {
        if (!active) return;
        setMasterEnabled(Boolean(data.emailNotificationsEnabled));
        setPreferences(Array.isArray(data.preferences) ? data.preferences : []);
        setError('');
      })
      .catch((requestError) => {
        if (!active) return;
        setError(
          requestError.response?.data?.message ||
            requestError.message ||
            'Unable to load notification preferences.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const patchPreference = async (eventType, field, value) => {
    const key = `${eventType}:${field}`;
    setBusyKey(key);
    dismissToast();
    // Optimistic update.
    setPreferences((current) =>
      current.map((pref) =>
        pref.eventType === eventType ? { ...pref, [field]: value } : pref,
      ),
    );
    try {
      const { data } = await api.patch('/notifications/preferences', {
        eventType,
        [field]: value,
      });
      setMasterEnabled(Boolean(data.emailNotificationsEnabled));
      setPreferences(Array.isArray(data.preferences) ? data.preferences : preferences);
    } catch (requestError) {
      // Revert on failure.
      setPreferences((current) =>
        current.map((pref) =>
          pref.eventType === eventType ? { ...pref, [field]: !value } : pref,
        ),
      );
      showToast({
        type: 'error',
        title: 'Could not update preference',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to save this preference.',
      });
    } finally {
      setBusyKey('');
    }
  };

  const toggleMaster = async () => {
    const next = !masterEnabled;
    setBusyKey('master');
    dismissToast();
    setMasterEnabled(next);
    try {
      const { data } = await api.patch('/notifications/preferences', {
        emailNotificationsEnabled: next,
      });
      setMasterEnabled(Boolean(data.emailNotificationsEnabled));
      if (Array.isArray(data.preferences)) setPreferences(data.preferences);
      if (setUser) {
        setUser((current) => ({ ...current, emailNotificationsEnabled: next }));
      }
    } catch (requestError) {
      setMasterEnabled(!next);
      showToast({
        type: 'error',
        title: 'Could not update email setting',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to save this setting.',
      });
    } finally {
      setBusyKey('');
    }
  };

  const Toggle = ({ checked, onChange, disabled, label }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={`inline-flex h-6 w-11 items-center rounded-full border transition-colors disabled:opacity-50 ${
        checked
          ? 'border-sky-600 bg-sky-600'
          : 'border-stone-300 bg-stone-100'
      }`}
    >
      <span
        className={`inline-block size-4 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-1'
        }`}
      />
    </button>
  );

  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-20 pt-28 sm:px-8 lg:px-12"
      >
        <header className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-sky-100/70 blur-3xl"
          />
          <div className="relative max-w-2xl">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-600">
              <Bell size={13} aria-hidden="true" className="text-sky-600" />
              Account
            </p>
            <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-[2.5rem] sm:leading-tight">
              Notification preferences
            </h1>
            <p className="mt-3 text-sm leading-6 text-neutral-500 sm:text-base">
              Choose how you hear about changes to your saved listings.
            </p>
          </div>
        </header>

        <section className="mt-6 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <Mail size={22} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Email delivery
                </h2>
                <p className="max-w-xl text-sm leading-6 text-neutral-500">
                  Turn off all notification emails at once. In-app notices still
                  follow the toggles below.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-3 self-start rounded-full border border-neutral-200 bg-neutral-50 py-1.5 pl-4 pr-2 sm:self-center">
              <span
                className={`text-xs font-semibold uppercase tracking-[0.14em] ${
                  masterEnabled ? 'text-sky-700' : 'text-neutral-500'
                }`}
              >
                {masterEnabled ? 'On' : 'Off'}
              </span>
              <Toggle
                checked={masterEnabled}
                onChange={toggleMaster}
                disabled={busyKey === 'master'}
                label="Disable all notification emails"
              />
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
              <SlidersHorizontal size={22} strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                Event preferences
              </h2>
              <p className="max-w-xl text-sm leading-6 text-neutral-500">
                Control in-app and email delivery for each notification type.
              </p>
            </div>
          </div>

          {error && (
            <p
              className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              {error}
            </p>
          )}

          {loading ? (
            <div
              role="status"
              aria-label="Loading notification preferences"
              className="mt-6 space-y-3"
            >
              {[0, 1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-100 bg-neutral-50/60 px-4 py-4"
                >
                  <div className="flex-1 space-y-2">
                    <div className="pv-shimmer h-4 w-40 max-w-full rounded" />
                    <div className="pv-shimmer h-3 w-24 rounded" />
                  </div>
                  <div className="pv-shimmer h-6 w-11 rounded-full" />
                  <div className="pv-shimmer h-6 w-11 rounded-full" />
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200">
              <table className="w-full min-w-[460px] text-sm">
                <thead className="bg-neutral-50 text-neutral-600">
                  <tr>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">
                      Event
                    </th>
                    <th className="px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Bell size={14} aria-hidden="true" className="text-sky-600" />
                        In-app
                      </span>
                    </th>
                    <th className="px-4 py-3.5 text-center text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail size={14} aria-hidden="true" className="text-sky-600" />
                        Email
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {preferences.map((pref) => (
                    <tr
                      key={pref.eventType}
                      className="transition-colors hover:bg-sky-50/40"
                    >
                      <td className="px-5 py-4">
                        <p className="font-medium text-neutral-900">
                          {pref.label}
                        </p>
                        <p className="mt-1 inline-flex rounded-md bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] text-neutral-500">
                          {pref.eventType}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="inline-flex">
                          <Toggle
                            checked={pref.inApp}
                            onChange={() =>
                              patchPreference(
                                pref.eventType,
                                'inApp',
                                !pref.inApp,
                              )
                            }
                            disabled={busyKey === `${pref.eventType}:inApp`}
                            label={`Toggle in-app for ${pref.label}`}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <div className="inline-flex">
                          <Toggle
                            checked={pref.email}
                            onChange={() =>
                              patchPreference(pref.eventType, 'email', !pref.email)
                            }
                            disabled={busyKey === `${pref.eventType}:email`}
                            label={`Toggle email for ${pref.label}`}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="mt-8">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/profile')}
            className="h-11 gap-2 rounded-full border-neutral-300 bg-white px-5"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            Back to profile
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
