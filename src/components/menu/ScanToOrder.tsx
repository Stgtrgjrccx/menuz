import React from 'react';
import { QrCode } from 'lucide-react';

/** Shown instead of the order buttons when the menu was opened from the home screen (no scanned table). */
export const ScanToOrderNote: React.FC<{ onScan?: () => void; compact?: boolean }> = ({ onScan = () => window.dispatchEvent(new Event('open-qr-scanner')), compact }) => (
  <div className={`glass rounded-[20px] ${compact ? 'p-3' : 'p-4'} flex items-center gap-3`}>
    <span className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0" style={{ background: '#F4511E' }}><QrCode className="w-5 h-5" /></span>
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-semibold">Scan your table to order</span>
      <span className="block text-[13px]" style={{ color: '#6E6E6E' }}>Use the QR code or NFC tag on your table.</span>
    </span>
    {onScan && <button type="button" onClick={onScan} className="shrink-0 h-10 px-4 rounded-full text-white text-[14px] font-semibold cursor-pointer" style={{ background: '#141414' }}>Scan</button>}
  </div>
);
