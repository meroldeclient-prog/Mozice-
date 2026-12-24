import React from 'react';
import { Navigate, Route, BrowserRouter as Router, Routes } from 'react-router-dom';
import IntersectObserver from '@/components/common/IntersectObserver';
import { RoleGuard } from '@/components/common/RoleGuard';
import { RouteGuard } from '@/components/common/RouteGuard';
import { ScrollToTop } from '@/components/common/ScrollToTop';
import { AdminShell } from '@/components/layouts/AdminShell';
import { ProShell } from '@/components/layouts/ProShell';
import { PublicLayout } from '@/components/layouts/PublicLayout';
import { Toaster } from '@/components/ui/sonner';
import { AuthProvider } from '@/contexts/AuthContext';
import AdminBusinessesPage from '@/pages/admin/AdminBusinessesPage';
import AdminDashboardPage from '@/pages/admin/AdminDashboardPage';
import AdminListingsPage from '@/pages/admin/AdminListingsPage';
import AdminNotificationsPage from '@/pages/admin/AdminNotificationsPage';
import AdminPaymentsPage from '@/pages/admin/AdminPaymentsPage';
import AdminReviewsPage from '@/pages/admin/AdminReviewsPage';
import AdminSecurityPage from '@/pages/admin/AdminSecurityPage';
import AdminSettingsPage from '@/pages/admin/AdminSettingsPage';
import AdminStatsPage from '@/pages/admin/AdminStatsPage';
import AdminSubscriptionsPage from '@/pages/admin/AdminSubscriptionsPage';
import AdminUsersPage from '@/pages/admin/AdminUsersPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import ProGalleryPage from '@/pages/pro/ProGalleryPage';
import ProListingFormPage from '@/pages/pro/ProListingFormPage';
import ProListingsPage from '@/pages/pro/ProListingsPage';
import ProMessagesPage from '@/pages/pro/ProMessagesPage';
import ProNotificationsPage from '@/pages/pro/ProNotificationsPage';
import ProOverviewPage from '@/pages/pro/ProOverviewPage';
import ProPaymentsPage from '@/pages/pro/ProPaymentsPage';
import ProProfilePage from '@/pages/pro/ProProfilePage';
import ProReviewsPage from '@/pages/pro/ProReviewsPage';
import ProSecurityPage from '@/pages/pro/ProSecurityPage';
import ProSettingsPage from '@/pages/pro/ProSettingsPage';
import ProStatsPage from '@/pages/pro/ProStatsPage';
import ProSubscriptionPage from '@/pages/pro/ProSubscriptionPage';
import FavoritesPage from '@/pages/public/FavoritesPage';
import BusinessProfilePage from '@/pages/public/BusinessProfilePage';
import HomePage from '@/pages/public/HomePage';
import LegalPage from '@/pages/public/LegalPage';
import ListingDetailPage from '@/pages/public/ListingDetailPage';
import NearbyPage from '@/pages/public/NearbyPage';
import SearchPage from '@/pages/public/SearchPage';
import VideosPage from '@/pages/public/VideosPage';

const App: React.FC = () => {
  return (
    <Router basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <RouteGuard>
          <ScrollToTop />
          <IntersectObserver />
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/hotels" element={<SearchPage category="hotel" />} />
              <Route path="/apartments" element={<SearchPage category="apartment" />} />
              <Route path="/restaurants" element={<SearchPage category="restaurant" />} />
              <Route path="/cars" element={<SearchPage category="car_rental" />} />
              <Route path="/nearby" element={<NearbyPage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/business/:id" element={<BusinessProfilePage />} />
              <Route path="/listing/:id" element={<ListingDetailPage />} />
              <Route path="/legal" element={<LegalPage />} />
            </Route>

            <Route path="/videos" element={<VideosPage />} />

            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            <Route
              path="/pro"
              element={
                <RoleGuard require="pro">
                  <ProShell />
                </RoleGuard>
              }
            >
              <Route index element={<ProOverviewPage />} />
              <Route path="profile" element={<ProProfilePage />} />
              <Route path="listings" element={<ProListingsPage />} />
              <Route path="listings/new" element={<ProListingFormPage />} />
              <Route path="listings/:id/edit" element={<ProListingFormPage />} />
              <Route path="gallery" element={<ProGalleryPage />} />
              <Route path="messages" element={<ProMessagesPage />} />
              <Route path="reviews" element={<ProReviewsPage />} />
              <Route path="stats" element={<ProStatsPage />} />
              <Route path="subscription" element={<ProSubscriptionPage />} />
              <Route path="payments" element={<ProPaymentsPage />} />
              <Route path="notifications" element={<ProNotificationsPage />} />
              <Route path="settings" element={<ProSettingsPage />} />
              <Route path="security" element={<ProSecurityPage />} />
            </Route>

            <Route
              path="/admin"
              element={
                <RoleGuard require="admin">
                  <AdminShell />
                </RoleGuard>
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="businesses" element={<AdminBusinessesPage />} />
              <Route path="listings" element={<AdminListingsPage />} />
              <Route path="reviews" element={<AdminReviewsPage />} />
              <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
              <Route path="payments" element={<AdminPaymentsPage />} />
              <Route path="stats" element={<AdminStatsPage />} />
              <Route path="notifications" element={<AdminNotificationsPage />} />
              <Route path="security" element={<AdminSecurityPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster />
        </RouteGuard>
      </AuthProvider>
    </Router>
  );
};

export default App;
