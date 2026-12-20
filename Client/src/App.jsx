import { BrowserRouter, Routes, Route } from 'react-router';
import Login from '@/pages/Login';
import Signup from '@/pages/Signup';
import VerifyEmail from '@/pages/VerifyEmail';
import Home from '@/pages/Home';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import RenewListing from '@/pages/RenewListing';
import Profile from '@/pages/Profile';
import NotificationPreferences from '@/pages/NotificationPreferences';
import NotFound from '@/pages/NotFound';
import ProtectedRoute from '@/components/ProtectedRoute';
import FeatureRoute from '@/components/FeatureRoute';
import { ToastProvider } from '@/components/shared/ToastProvider';
import { FeatureFlagsProvider } from '@/components/FeatureFlagsProvider';
import { CurrencyProvider } from '@/components/CurrencyProvider';
import JsonLd from '@/components/shared/JsonLd';
import { SiteContentProvider } from '@/components/SiteContentProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { SavedProvider } from '@/components/SavedProvider';
import { ComparisonProvider } from '@/components/shared/ComparisonProvider';
import ComparisonBar from '@/components/shared/ComparisonBar';
import Agents from '@/pages/Agents';
import Journal from '@/pages/Journal';
import About from '@/pages/About';
import Careers from '@/pages/Careers';
import Contact from '@/pages/Contact';
import Help from '@/pages/Help';
import Privacy from '@/pages/Privacy';
import Terms from '@/pages/Terms';
import Cookies from '@/pages/Cookies';
import AgentProfile from '@/pages/AgentProfile';
import ReviewNew from '@/pages/ReviewNew';
import MyReviews from '@/pages/MyReviews';
import ListingWizard from '@/pages/ListingWizard/ListingWizard';
import MyListings from '@/pages/MyListings';
import AdminListings from '@/pages/AdminListings';
import AdminAgents from '@/pages/AdminAgents';
import AdminReports from '@/pages/AdminReports';
import AdminDuplicates from '@/pages/AdminDuplicates';
import AdminAnalytics from '@/pages/AdminAnalytics';
import AdminDecisions from '@/pages/AdminDecisions';
import AdminAudit from '@/pages/AdminAudit';
import AdminFeatureFlags from '@/pages/AdminFeatureFlags';
import AdminAnnouncements from '@/pages/AdminAnnouncements';
import AdminContent from '@/pages/AdminContent';
import AdminUsers from '@/pages/AdminUsers';
import AdminModeration from '@/pages/AdminModeration';
import AdminUserDetail from '@/pages/AdminUserDetail';
import Search from '@/pages/Search';
import ListingDetail from '@/pages/ListingDetail';
import AgentOffers from '@/pages/AgentOffers';
import AgentOfferDetail from '@/pages/AgentOfferDetail';
import Offers from '@/pages/Offers';
import OfferDetail from '@/pages/OfferDetail';
import DealDetail from '@/pages/DealDetail';
import Deals from '@/pages/Deals';
import AgentDeals from '@/pages/AgentDeals';
import AdminDeals from '@/pages/AdminDeals';
import AppointmentDetail from '@/pages/AppointmentDetail';
import Appointments from '@/pages/Appointments';
import AgentAppointments from '@/pages/AgentAppointments';
import Inbox from '@/pages/Inbox';
import AgentLeads from '@/pages/AgentLeads';
import AgentAvailability from '@/pages/AgentAvailability';
import AgentAnalytics from '@/pages/AgentAnalytics';
import AgentListingAnalytics from '@/pages/AgentListingAnalytics';
import SavedListings from '@/pages/SavedListings';
import SavedSearches from '@/pages/SavedSearches';
import SharedCollection from '@/pages/SharedCollection';
import Compare from '@/pages/Compare';

export default function App() {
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
                        <Route path="/agents" element={<Agents />} />
                        <Route path="/journal" element={<Journal />} />
                        <Route path="/about" element={<About />} />
                        <Route path="/careers" element={<Careers />} />
                        <Route path="/contact" element={<Contact />} />
                        <Route path="/help" element={<Help />} />
                        <Route path="/privacy" element={<Privacy />} />
                        <Route path="/terms" element={<Terms />} />
                        <Route path="/cookies" element={<Cookies />} />
                        <Route path="/agents/:id" element={<AgentProfile />} />
                        <Route
                          path="/listings/new"
                          element={<ListingWizard />}
                        />
                        <Route
                          path="/listings/:id/edit"
                          element={<ListingWizard />}
                        />
                        <Route path="/my-listings" element={<MyListings />} />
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
                        <Route path="*" element={<NotFound />} />
                      </Route>
                    </Routes>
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
