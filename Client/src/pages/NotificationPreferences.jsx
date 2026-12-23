import { useEffect, useState } from 'react';
import { Bell, Mail } from 'lucide-react';
import { useNavigate, useOutletContext } from 'react-router';
import Navbar from '@/components/layout/Navbar';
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
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-4xl px-4 sm:px-6 pb-20 pt-32 lg:px-10">
        <div className="mb-10 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-600">
            Account
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
            Notification preferences
          </h1>
          <p className="text-sm text-neutral-500">
            Choose how you hear about changes to your saved listings.
          </p>
        </div>

        <section className="mb-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                Email delivery
              </h2>
              <p className="text-sm text-neutral-500">
                Turn off all notification emails at once. In-app notices still
                follow the toggles below.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-neutral-700">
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

        <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="space-y-1">
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              Event preferences
            </h2>
            <p className="text-sm text-neutral-500">
              Control in-app and email delivery for each notification type.
            </p>
          </div>

          {error && (
            <p className="mt-4 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}

          {loading ? (
            <p className="mt-6 text-sm text-neutral-500">Loading…</p>
          ) : (
            <div className="mt-6 overflow-x-auto rounded-xl border border-neutral-200">
              <table className="w-full min-w-[420px] text-sm">
                <thead className="bg-neutral-50 text-neutral-600">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium">Event</th>
                    <th className="px-4 py-3 text-center font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Bell size={14} aria-hidden="true" /> In-app
                      </span>
                    </th>
                    <th className="px-4 py-3 text-center font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail size={14} aria-hidden="true" /> Email
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {preferences.map((pref) => (
                    <tr key={pref.eventType}>
                      <td className="px-4 py-4 text-neutral-900">
                        {pref.label}
                        <p className="mt-0.5 text-xs text-neutral-500">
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
            className="h-11 rounded-full"
          >
            Back to profile
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}
