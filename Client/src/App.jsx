import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router';
const Login = lazy(() => import('@/pages/Login'));
const Signup = lazy(() => import('@/pages/Signup'));
const VerifyEmail = lazy(() => import('@/pages/VerifyEmail'));
const Home = lazy(() => import('@/pages/Home'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const RenewListing = lazy(() => import('@/pages/RenewListing'));
const Profile = lazy(() => import('@/pages/Profile'));
const NotificationPreferences = lazy(() => import('@/pages/NotificationPreferences'));
const NotFound = lazy(() => import('@/pages/NotFound'));
import ProtectedRoute from '@/components/ProtectedRoute';
import FeatureRoute from '@/components/FeatureRoute';
import { ToastProvider } from '@/components/shared/ToastProvider';
import Navbar from '@/components/layout/Navbar';
import { FeatureFlagsProvider } from '@/components/FeatureFlagsProvider';
import { useAuth } from '@/components/AuthProvider';
import { CurrencyProvider } from '@/components/CurrencyProvider';
import JsonLd from '@/components/shared/JsonLd';
import { SiteContentProvider } from '@/components/SiteContentProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { SavedProvider } from '@/components/SavedProvider';
import { ComparisonProvider } from '@/components/shared/ComparisonProvider';
import ComparisonBar from '@/components/shared/ComparisonBar';
const Agents = lazy(() => import('@/pages/Agents'));
const Journal = lazy(() => import('@/pages/Journal'));
const About = lazy(() => import('@/pages/About'));
const Contact = lazy(() => import('@/pages/Contact'));
const Faq = lazy(() => import('@/pages/Faq'));
const Help = lazy(() => import('@/pages/Help'));
const Privacy = lazy(() => import('@/pages/Privacy'));
const Terms = lazy(() => import('@/pages/Terms'));
const Cookies = lazy(() => import('@/pages/Cookies'));
const AgentProfile = lazy(() => import('@/pages/AgentProfile'));
const ReviewNew = lazy(() => import('@/pages/ReviewNew'));
const MyReviews = lazy(() => import('@/pages/MyReviews'));
const ListingWizard = lazy(() => import('@/pages/ListingWizard/ListingWizard'));
const MyListings = lazy(() => import('@/pages/MyListings'));
const AdminHub = lazy(() => import('@/pages/AdminHub'));
const AdminListings = lazy(() => import('@/pages/AdminListings'));
const AdminAgents = lazy(() => import('@/pages/AdminAgents'));
const AdminReports = lazy(() => import('@/pages/AdminReports'));
const AdminEnquiries = lazy(() => import('@/pages/AdminEnquiries'));
const AdminDuplicates = lazy(() => import('@/pages/AdminDuplicates'));
const AdminAnalytics = lazy(() => import('@/pages/AdminAnalytics'));
const AdminDecisions = lazy(() => import('@/pages/AdminDecisions'));
const AdminAudit = lazy(() => import('@/pages/AdminAudit'));
const AdminFeatureFlags = lazy(() => import('@/pages/AdminFeatureFlags'));
const AdminAnnouncements = lazy(() => import('@/pages/AdminAnnouncements'));
const AdminContent = lazy(() => import('@/pages/AdminContent'));
const AdminUsers = lazy(() => import('@/pages/AdminUsers'));
const AdminModeration = lazy(() => import('@/pages/AdminModeration'));
const AdminUserDetail = lazy(() => import('@/pages/AdminUserDetail'));
const Search = lazy(() => import('@/pages/Search'));
const ListingDetail = lazy(() => import('@/pages/ListingDetail'));
const AgentOffers = lazy(() => import('@/pages/AgentOffers'));
const AgentOfferDetail = lazy(() => import('@/pages/AgentOfferDetail'));
const Offers = lazy(() => import('@/pages/Offers'));
const OfferDetail = lazy(() => import('@/pages/OfferDetail'));
const DealDetail = lazy(() => import('@/pages/DealDetail'));
const Deals = lazy(() => import('@/pages/Deals'));
const AgentDeals = lazy(() => import('@/pages/AgentDeals'));
const AdminDeals = lazy(() => import('@/pages/AdminDeals'));
const AppointmentDetail = lazy(() => import('@/pages/AppointmentDetail'));
const Appointments = lazy(() => import('@/pages/Appointments'));
const AgentAppointments = lazy(() => import('@/pages/AgentAppointments'));
const Inbox = lazy(() => import('@/pages/Inbox'));
const AgentLeads = lazy(() => import('@/pages/AgentLeads'));
const AgentAvailability = lazy(() => import('@/pages/AgentAvailability'));
const AgentAnalytics = lazy(() => import('@/pages/AgentAnalytics'));
const AgentListingAnalytics = lazy(() => import('@/pages/AgentListingAnalytics'));
const SavedListings = lazy(() => import('@/pages/SavedListings'));
const SavedSearches = lazy(() => import('@/pages/SavedSearches'));
const SharedCollection = lazy(() => import('@/pages/SharedCollection'));
const Compare = lazy(() => import('@/pages/Compare'));

function BackGuard() {
  const { user } = useAuth();
  const location = useLocation();
  useEffect(() => {
    if (!user || location.pathname !== '/') return undefined;
    const blockBack = () => {
      window.history.pushState(null, '', window.location.href);
    };
    window.history.pushState(null, '', window.location.href);
    window.addEventListener('popstate', blockBack);
    return () => window.removeEventListener('popstate', blockBack);
  }, [user, location.pathname]);
  return null;
}

function NavbarGate() {
  const location = useLocation();
  const hideNavbar =
    location.pathname === '/login' ||
    location.pathname === '/signup' ||
    location.pathname === '/verify-email' ||
    location.pathname === '/forgot-password' ||
    location.pathname === '/reset-password';
  if (hideNavbar) return null;
  return <Navbar />;
}

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-sky-600" />
    </div>
  );
}

function useBackendKeepAlive() {
  useEffect(() => {
    const baseUrl = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
    const ping = async () => {
      try {
        const res = await fetch(`${baseUrl}/health`, { cache: 'no-store' });
        if (!res.ok) {
          await fetch(`${baseUrl}/feature-flags/public`, { cache: 'no-store' });
        }
      } catch {
        // Keep-alive pings are silent.
      }
    };
    ping();
    const intervalId = setInterval(ping, 5 * 60 * 1000);
    return () => clearInterval(intervalId);
  }, []);
}

export default function App() {
  useBackendKeepAlive();
  return (
    <BrowserRouter>
      <JsonLd
        data={[
          {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'PropVista',
            url: window.location.origin,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: 'PropVista',
            url: window.location.origin,
            potentialAction: {
              '@type': 'SearchAction',
              target: `${window.location.origin}/search?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ]}
      />
      <a href="#main-content" className="pv-skip-link">
        Skip to main content
      </a>
      <ToastProvider>
        <AuthProvider>
          <FeatureFlagsProvider>
            <CurrencyProvider>
              <SiteContentProvider>
                <SavedProvider>
                  <ComparisonProvider>
                    <NavbarGate />
                    <BackGuard />
                    <Suspense fallback={<PageLoader />}>
                      <Routes>
                      <Route path="/login" element={<Login />} />
                      <Route path="/signup" element={<Signup />} />
                      <Route path="/verify-email" element={<VerifyEmail />} />
                      <Route
                        path="/forgot-password"
                        element={<ForgotPassword />}
                      />
                      <Route
                        path="/reset-password"
                        element={<ResetPassword />}
                      />
                      <Route
                        path="/listings/:id/renew"
                        element={<RenewListing />}
                      />
                      <Route path="/search" element={<Search />} />
                      <Route path="/listings/:id" element={<ListingDetail />} />

                      <Route
                        path="/collections/:shareToken"
                        element={<SharedCollection />}
                      />
                      <Route
                        path="/compare"
                        element={
                          <FeatureRoute flag="enable_comparison">
                            <Compare />
                          </FeatureRoute>
                        }
                      />
                      {/* Public: guests need the home page to see their recently viewed. */}
                      <Route index element={<Home />} />
                      {/* Public static and directory pages: reachable without login. */}
                      <Route path="/agents" element={<Agents />} />
                      <Route path="/agents/:id" element={<AgentProfile />} />
                      <Route path="/journal" element={<Journal />} />
                      <Route path="/about" element={<About />} />
                      <Route path="/contact" element={<Contact />} />
                      <Route path="/faq" element={<Faq />} />
                      <Route path="/help" element={<Help />} />
                      <Route path="/privacy" element={<Privacy />} />
                      <Route path="/terms" element={<Terms />} />
                      <Route path="/cookies" element={<Cookies />} />
                      <Route element={<ProtectedRoute />}>
                        <Route path="profile" element={<Profile />} />
                        <Route
                          path="notification-preferences"
                          element={<NotificationPreferences />}
                        />
                        <Route path="/saved" element={<SavedListings />} />
                        <Route
                          path="/saved-searches"
                          element={
                            <FeatureRoute flag="enable_saved_searches">
                              <SavedSearches />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/offers"
                          element={
                            <FeatureRoute flag="enable_offers">
                              <Offers />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/offers/:id"
                          element={
                            <FeatureRoute flag="enable_offers">
                              <OfferDetail />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/deals"
                          element={
                            <FeatureRoute flag="enable_deal_completion">
                              <Deals />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/deals/:id"
                          element={
                            <FeatureRoute flag="enable_deal_completion">
                              <DealDetail />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/agent/deals"
                          element={
                            <FeatureRoute flag="enable_deal_completion">
                              <AgentDeals />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/admin/deals"
                          element={
                            <FeatureRoute flag="enable_deal_completion">
                              <AdminDeals />
                            </FeatureRoute>
                          }
                        />
                        <Route path="/inbox" element={<Inbox />} />
                        <Route path="/messages" element={<Inbox />} />
                        <Route path="/messages/:id" element={<Inbox />} />
                        <Route path="/agent/messages" element={<Inbox />} />
                        <Route path="/agent/leads" element={<AgentLeads />} />
                        <Route
                          path="/agent/offers"
                          element={
                            <FeatureRoute flag="enable_offers">
                              <AgentOffers />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/agent/offers/:id"
                          element={
                            <FeatureRoute flag="enable_offers">
                              <AgentOfferDetail />
                            </FeatureRoute>
                          }
                        />
                        <Route
                          path="/agent/appointments"
                          element={<AgentAppointments />}
                        />
                        <Route
                          path="/agent/availability"
                          element={<AgentAvailability />}
                        />
                        <Route
                          path="/agent/analytics"
                          element={<AgentAnalytics />}
                        />
                        <Route
                          path="/agent/analytics/listings/:id"
                          element={<AgentListingAnalytics />}
                        />
                        <Route
                          path="/appointments"
                          element={<Appointments />}
                        />
                        <Route
                          path="/appointments/:id"
                          element={<AppointmentDetail />}
                        />
                        <Route path="/reviews/new" element={<ReviewNew />} />
                        <Route path="/my-reviews" element={<MyReviews />} />
                        <Route path="/agent/messages/:id" element={<Inbox />} />
                        <Route
                          path="/listings/new"
                          element={<ListingWizard />}
                        />
                        <Route
                          path="/listings/:id/edit"
                          element={<ListingWizard />}
                        />
                        <Route path="/my-listings" element={<MyListings />} />
                        <Route path="/admin" element={<AdminHub />} />
                        <Route
                          path="/admin/listings"
                          element={<AdminListings />}
                        />
                        <Route path="/admin/agents" element={<AdminAgents />} />
                        <Route
                          path="/admin/reports"
                          element={<AdminReports />}
                        />
                        <Route
                          path="/admin/enquiries"
                          element={<AdminEnquiries />}
                        />
                        <Route
                          path="/admin/duplicates"
                          element={<AdminDuplicates />}
                        />
                        <Route
                          path="/admin/analytics"
                          element={<AdminAnalytics />}
                        />
                        <Route
                          path="/admin/decisions"
                          element={<AdminDecisions />}
                        />
                        <Route path="/admin/audit" element={<AdminAudit />} />
                        <Route
                          path="/admin/feature-flags"
                          element={<AdminFeatureFlags />}
                        />
                        <Route
                          path="/admin/announcements"
                          element={<AdminAnnouncements />}
                        />
                        <Route
                          path="/admin/content"
                          element={<AdminContent />}
                        />
                        <Route path="/admin/users" element={<AdminUsers />} />
                        <Route
                          path="/admin/users/:id"
                          element={<AdminUserDetail />}
                        />
                        <Route
                          path="/admin/moderation"
                          element={<AdminModeration />}
                        />
                        <Route
                          path="/admin/moderation/queue"
                          element={<AdminModeration />}
                        />
                      </Route>
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                    </Suspense>
                    <ComparisonBar />
                  </ComparisonProvider>
                </SavedProvider>
              </SiteContentProvider>
            </CurrencyProvider>
          </FeatureFlagsProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
