// Compact offline status indicator for patchy Uttarakhand hill-district networks.

import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function OfflineBanner() {
  const { isDevanagari } = useApp();
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-900 text-amber-50 px-4 py-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 text-center"
    >
      <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>
        {isDevanagari
          ? 'आप ऑफ़लाइन हैं। नई शिकायतें, फोटो और आवाज़ इस ब्राउज़र में सुरक्षित सहेजी जाएंगी।'
          : 'You are offline. New complaints, photos, and voice clips remain saved locally in this browser.'}
      </span>
    </div>
  );
}
