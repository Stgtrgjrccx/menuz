import React, { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { CustomerHomePage } from '../../pages/CustomerHomePage';
import { DinerMenu } from '../../pages/DinerMenu';
import { GoogleReviewGeneratorPage } from '../../pages/GoogleReviewGeneratorPage';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { PwaInstallModal } from '../../components/PwaInstallModal';
import { CustomerNavbar } from './CustomerNavbar';
import { ScrollToTop } from '../../components/ScrollToTop';
import { cloudSyncManager } from '../../lib/cloudSyncManager';
import { startServerSync } from '../../lib/serverSync';

const CustomerRouteSEOManager: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    let pageTitle = 'Menuz | View the Menu in One Scan or Tap';
    let metaDesc = 'View restaurant menus in one scan or tap. Explore high-definition plating photography, dietary preferences, and prices with zero app downloads.';

    if (path.includes('/menu')) {
      pageTitle = 'Visual Menu Showroom | Menuz';
      metaDesc = 'View the complete restaurant menu with high-definition dish photos, dietary filters, and prices.';
    } else if (path.includes('/review')) {
      pageTitle = 'Google Review Generator | Menuz';
      metaDesc = 'Share your dining feedback and review in 1 tap.';
    }

    document.title = pageTitle;
    let descElement = document.querySelector('meta[name="description"]');
    if (descElement) {
      descElement.setAttribute('content', metaDesc);
    }
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return null;
};

/** The home screen has its own header, so the global navbar is hidden there. */
const ShellNavbar: React.FC = () => {
  const { pathname } = useLocation();
  if (pathname === '/' || pathname === '/customer') return null;
  return <CustomerNavbar />;
};

export const CustomerApp: React.FC = () => {
  useEffect(() => {
    cloudSyncManager.init();
    startServerSync();
  }, []);

  // Anything the guest did that could not reach the server (order, waiter call) is told plainly.
  const [serverMsg, setServerMsg] = React.useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => { setServerMsg(String((e as CustomEvent).detail || '')); window.setTimeout(() => setServerMsg(null), 6000); };
    window.addEventListener('menuz-server-error', on);
    window.addEventListener('menuz-server-info', on);
    return () => { window.removeEventListener('menuz-server-error', on); window.removeEventListener('menuz-server-info', on); };
  }, []);

  return (
    <HashRouter>
      <CustomerRouteSEOManager />
      {serverMsg && <div role="alert" className="fixed left-1/2 -translate-x-1/2 top-[calc(env(safe-area-inset-top,0px)+14px)] z-[90] glass-dark rounded-2xl px-5 py-3 text-[14px] font-medium max-w-[92vw] text-center">{serverMsg}</div>}
      <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-[#FFFFFF] text-[#141414] font-sans antialiased selection:bg-[#F4511E]/30 selection:text-[#141414]">
        <ShellNavbar />
        <ScrollToTop />
        <div className="flex-1">
          <ErrorBoundary>
            <Routes>
              {/* Primary Customer Landing Page */}
              <Route path="/" element={<CustomerHomePage />} />
              <Route path="/customer" element={<CustomerHomePage />} />

              {/* Table QR Menu & Dining Routes */}
              <Route path="/r/:restaurantSlug/menu" element={<DinerMenu />} />
              <Route path="/menu/:restaurantSlug/:tableId" element={<DinerMenu />} />
              <Route path="/menu/:restaurantSlug" element={<DinerMenu />} />
              <Route path="/menu" element={<DinerMenu />} />

              {/* Customer Google Review System */}
              <Route path="/review" element={<GoogleReviewGeneratorPage />} />
              <Route path="/review/:restaurantSlug" element={<GoogleReviewGeneratorPage />} />
              <Route path="/reviews" element={<GoogleReviewGeneratorPage />} />
              <Route path="/google-review" element={<GoogleReviewGeneratorPage />} />

              {/* Any admin or unknown route redirects cleanly to Customer Home */}
              <Route path="/admin" element={<Navigate to="/" replace />} />
              <Route path="/admin/*" element={<Navigate to="/" replace />} />
              <Route path="/hq" element={<Navigate to="/" replace />} />
              <Route path="/hq/*" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </ErrorBoundary>
        </div>
      </div>
    </HashRouter>
  );
};

export default CustomerApp;
