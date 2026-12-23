import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../index.css';
import './restaurant.css';
import RestaurantApp from './RestaurantApp';
import { installOverlayScrollLock } from '../../utils/overlayScrollLock';

installOverlayScrollLock();

// Never let an old cached copy of this app (or of another Menuz app on a shared address) take over.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister().catch(() => {})));
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RestaurantApp />
  </StrictMode>
);
