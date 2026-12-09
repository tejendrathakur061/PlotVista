import { BrowserRouter, Routes, Route } from 'react-router';
import Login from '@/pages/Login';
import Signup from '@/pages/Signup';
import VerifyEmail from '@/pages/VerifyEmail';
import Home from '@/pages/Home';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import RenewListing from '@/pages/RenewListing';
import Profile from '@/pages/Profile';
import NotFound from '@/pages/NotFound';
import ProtectedRoute from '@/components/ProtectedRoute';
import { ToastProvider } from '@/components/shared/ToastProvider';
import Agents from '@/pages/Agents';
import ListingWizard from '@/pages/ListingWizard/ListingWizard';
import MyListings from '@/pages/MyListings';
import AdminListings from '@/pages/AdminListings';
import Search from '@/pages/Search';
import ListingDetail from '@/pages/ListingDetail';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/listings/:id/renew" element={<RenewListing />} />
          <Route path="/search" element={<Search />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route element={<ProtectedRoute />}>
            <Route index element={<Home />} />
            <Route path="profile" element={<Profile />} />
            {/* <Route path="/properties" element={<Properties />} /> */}
            <Route path="/agents" element={<Agents />} />
            <Route path="/listings/new" element={<ListingWizard />} />
            <Route path="/listings/:id/edit" element={<ListingWizard />} />
            <Route path="/my-listings" element={<MyListings />} />
            <Route path="/admin/listings" element={<AdminListings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  );
}
