'use client';

import { useCallback, useState } from 'react';
import NavHeader from '@/components/NavHeader';
import Dashboard from '@/components/Dashboard';
import ChatIntake from '@/components/ChatIntake';

export default function Home() {
  const [view, setView] = useState('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);
  const [resetting, setResetting] = useState(false);

  const handleReset = useCallback(async () => {
    const ok = window.confirm(
      'Reset demo data? This will discard any patients added via chat intake and restore the original 9 seed patients. This affects the shared demo database for anyone viewing it.'
    );
    if (!ok) return;
    setResetting(true);
    try {
      const res = await fetch('/api/seed', { method: 'POST' });
      if (!res.ok) throw new Error('Reset failed');
      setRefreshKey((k) => k + 1);
      setView('dashboard');
    } catch (e) {
      window.alert('Could not reset demo data. Please try again.');
    } finally {
      setResetting(false);
    }
  }, []);

  const handlePatientCreated = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  return (
    <>
      <NavHeader view={view} onNavigate={setView} onReset={handleReset} resetting={resetting} />
      <main className="view" hidden={view !== 'dashboard'}>
        <Dashboard key={refreshKey} onDataChanged={handlePatientCreated} />
      </main>
      <main className="view" hidden={view !== 'intake'}>
        <ChatIntake onPatientCreated={handlePatientCreated} onViewDashboard={() => setView('dashboard')} />
      </main>
    </>
  );
}
