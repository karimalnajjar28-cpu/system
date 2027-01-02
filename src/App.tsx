import React, { useState, useEffect } from 'react';
import { UserSession } from './types';
import { storage } from './services/storageService';
import { supabase } from './services/supabaseClient';
import { LandingPage } from './components/landing/LandingPage';
import { LoginPage } from './components/auth/LoginPage';
import { AdminDashboard } from './components/dashboard/AdminDashboard';
import { ResidentDashboard } from './components/residentPortal/ResidentDashboard';
import { CheckoutPage } from './components/checkout/CheckoutPage';
import { BillingCycle, PlanId } from './data/plans';
import { subscriptionService } from './services/subscriptionService';

const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 ساعة
const SESSION_KEY = 'sandoqi_session_v1';

/** جلسة الواجهة المحلية فقط (الدور واسم الحساب). الدخول الفعلي يتم عبر Supabase Auth. */
function readStoredSession(): UserSession | null {
  try {
    const saved = localStorage.getItem(SESSION_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved) as UserSession;
    if (parsed?.issuedAt && Date.now() - parsed.issuedAt <= SESSION_MAX_AGE_MS) {
      return parsed;
    }
  } catch (e) {
    console.error(e);
  }
  localStorage.removeItem(SESSION_KEY);
  return null;
}

export default function App() {
  const [currentView, setCurrentView] = useState<'landing' | 'login' | 'app' | 'checkout'>('landing');
  const [checkoutPlan, setCheckoutPlan] = useState<{ planId: string; cycle: BillingCycle }>({ planId: 'pro', cycle: 'yearly' });
  const [session, setSession] = useState<UserSession | null>(() => readStoredSession());
  const [dataReady, setDataReady] = useState(false);

  // لا يوجد دخول تلقائي: أي جلسة غير صالحة تُمسح ويُطلب تسجيل الدخول.
  useEffect(() => {
    if (session) {
      setCurrentView('app');
    }
  }, []);

  // بعد أي جلسة: نتأكد من جلسة Supabase ونحمّل البيانات من السيرفر قبل عرض اللوحة.
  useEffect(() => {
    if (!session) {
      setDataReady(false);
      return;
    }
    let cancelled = false;
    (async () => {
      let loaded = false;
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        loaded = !!data.session && (await storage.hydrate());
      } else {
        loaded = storage.hydrateDemo();
      }
      if (cancelled) return;
      const allowed = loaded && (
        session.role === 'admin' ||
        storage.getAccounts().some(a => a.id === session.accountId && a.username === session.username && a.type === session.role)
      );
      if (!allowed) {
        handleLogout();
        return;
      }
      setDataReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [session]);

  const handleLoginSuccess = (newSession: UserSession) => {
    const stamped: UserSession = { ...newSession, issuedAt: Date.now() };
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(stamped));
    } catch (e) {
      console.error(e);
    }
    setSession(stamped);
    setCurrentView('app');
  };

  const handleLogout = () => {
    setSession(null);
    setDataReady(false);
    storage.clearCache();
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch (e) {
      console.error(e);
    }
    if (supabase) {
      void supabase.auth.signOut();
    }
    setCurrentView('landing');
  };


  const handleTryPlan = (planId: PlanId) => {
    subscriptionService.activate(planId, 'yearly', `TRIAL-${planId.toUpperCase()}`);
    storage.hydrateDemo();
    handleLoginSuccess({
      role: 'admin',
      username: 'admin',
      name: 'مدير تجريبي',
      issuedAt: Date.now(),
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans selection:bg-blue-100 selection:text-blue-900" dir="rtl">
      {currentView === 'landing' && (
        <LandingPage
          onStartDemo={() => setCurrentView('login')}
          onSelectPlan={(planId, cycle) => {
            setCheckoutPlan({ planId, cycle });
            setCurrentView('checkout');
            window.scrollTo({ top: 0 });
          }}
          onTryPlan={handleTryPlan}
          onOpenLogin={() => setCurrentView('login')}
        />
      )}

      {currentView === 'checkout' && (
        <CheckoutPage
          planId={checkoutPlan.planId}
          cycle={checkoutPlan.cycle}
          onBack={() => setCurrentView('landing')}
          onOpenLogin={() => setCurrentView('login')}
        />
      )}

      {currentView === 'login' && (
        <LoginPage
          onLoginSuccess={handleLoginSuccess}
          onBackToLanding={() => setCurrentView('landing')}
        />
      )}

      {currentView === 'app' && session && !dataReady && (
        <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm font-bold" dir="rtl">
          جاري تحميل البيانات من السيرفر...
        </div>
      )}

      {currentView === 'app' && session && dataReady && (
        session.role === 'admin' ? (
          <AdminDashboard
            session={session}
            onLogout={handleLogout}
            onBackToLanding={() => setCurrentView('landing')}
          />
        ) : (
          <ResidentDashboard
            session={session}
            onLogout={handleLogout}
          />
        )
      )}
    </div>
  );
}
