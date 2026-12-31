import React, { useState } from 'react';
import { UserSession } from '../../types';
import { storage } from '../../services/storageService';
import { supabase } from '../../services/supabaseClient';
import {
  authenticateLocalAdmin,
  authenticateLocalMember,
  registerLocalAdmin,
  DEMO_ADMIN_USERNAME,
  DEMO_DEFAULT_PASS,
} from '../../services/localAuthService';
import {
  Lock,
  User,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  UserPlus,
  CheckCircle2,
} from 'lucide-react';
import { BrandMark } from '../brand/BrandMark';

// حساب المدير في Supabase Auth. كلمة المرور لا تُخزَّن هنا ولا في المتصفح.
const ADMIN_EMAIL = 'admin@sandoqi.app';

interface LoginPageProps {
  onLoginSuccess: (session: UserSession) => void;
  onBackToLanding: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess, onBackToLanding }) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<'admin' | 'resident' | 'shop'>('admin');

  // Login fields
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Register fields (admin only)
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleModeSwitch = (nextMode: 'login' | 'register') => {
    setAuthMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
    if (nextMode === 'register') {
      setRole('admin');
    }
  };

  const handleRoleSelect = (newRole: 'admin' | 'resident' | 'shop') => {
    setRole(newRole);
    setErrorMessage(null);
    setSuccessMessage(null);
    if (newRole === 'admin') {
      setUsername('admin');
      setPassword('');
    } else if (newRole === 'resident') {
      setUsername('apt4');
      setPassword('');
    } else {
      setUsername('shop1');
      setPassword('');
    }
  };

  const handleQuickDemo = () => {
    setErrorMessage(null);
    storage.hydrateDemo();
    if (role === 'admin') {
      onLoginSuccess({
        role: 'admin',
        username: DEMO_ADMIN_USERNAME,
        name: 'مدير الصندوق والنظام',
      });
      return;
    }
    const cleanUser = username.trim().toLowerCase();
    const accounts = storage.getAccounts();
    const matched =
      accounts.find(a => a.type === role && a.username.toLowerCase() === cleanUser) ||
      accounts.find(a => a.type === role);
    if (!matched) {
      setErrorMessage('لم يتم العثور على حساب تجريبي لهذا النوع.');
      return;
    }
    onLoginSuccess({
      role: matched.type,
      username: matched.username,
      name: matched.name,
      buildingId: matched.buildingId,
      accountId: matched.id,
      unitNumber: matched.unitNumber,
    });
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (regPassword !== regConfirmPassword) {
      setErrorMessage('كلمتا المرور غير متطابقتين.');
      return;
    }

    setIsLoading(true);
    try {
      if (!supabase) {
        const res = await registerLocalAdmin({
          name: regName,
          username: regUsername,
          email: regEmail,
          password: regPassword,
        });
        if (!res.ok) {
          setErrorMessage(res.error);
          return;
        }
        storage.hydrateDemo();
        setSuccessMessage('تم إنشاء الحساب بنجاح، جاري الدخول إلى لوحة التحكم...');
        onLoginSuccess({
          role: 'admin',
          username: res.admin.username,
          name: res.admin.name,
        });
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        options: {
          data: {
            full_name: regName.trim(),
            username: regUsername.trim().toLowerCase(),
            role: 'admin',
          },
        },
      });
      if (error) {
        setErrorMessage(error.message || 'تعذّر إنشاء الحساب. تأكد من صحة البيانات.');
        return;
      }
      if (!data.session) {
        setSuccessMessage('تم إنشاء الحساب! يرجى تأكيد بريدك الإلكتروني ثم تسجيل الدخول.');
        setAuthMode('login');
        return;
      }
      onLoginSuccess({
        role: 'admin',
        username: regUsername.trim().toLowerCase() || regEmail.trim().toLowerCase(),
        name: regName.trim() || 'مدير الصندوق',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    // Local auth path (when Supabase is not configured in this environment)
    if (!supabase) {
      setIsLoading(true);
      try {
        storage.hydrateDemo();
        if (role === 'admin') {
          const res = await authenticateLocalAdmin(username, password);
          if (!res.ok) {
            setErrorMessage(res.error);
            return;
          }
          onLoginSuccess({
            role: 'admin',
            username: res.admin.username,
            name: res.admin.name,
          });
          return;
        }

        const res = await authenticateLocalMember(role, username, password, storage.getAccounts());
        if (!res.ok) {
          setErrorMessage(res.error);
          return;
        }
        onLoginSuccess({
          role: res.account.type,
          username: res.account.username,
          name: res.account.name,
          buildingId: res.account.buildingId,
          accountId: res.account.id,
          unitNumber: res.account.unitNumber,
        });
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Supabase Auth path
    if (role === 'admin') {
      const clean = username.trim().toLowerCase();
      const emailToUse = clean.includes('@') ? clean : ADMIN_EMAIL;
      if (!clean.includes('@') && clean !== 'admin') {
        setErrorMessage('اسم المستخدم أو كلمة المرور غير صحيحة.');
        return;
      }
      setIsLoading(true);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailToUse,
        password,
      });
      setIsLoading(false);
      if (error || !data.session) {
        setErrorMessage('اسم المستخدم أو كلمة المرور غير صحيحة، أو تعذّر الاتصال بالخادم.');
        return;
      }
      onLoginSuccess({
        role: 'admin',
        username: clean,
        name: 'مدير الصندوق والنظام',
      });
      return;
    }

    const cleanUser = username.trim().toLowerCase();
    setIsLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: `${cleanUser}@sandoqi.app`,
      password,
    });
    if (error || !data.user) {
      setIsLoading(false);
      setErrorMessage('اسم المستخدم أو كلمة المرور غير صحيحة، أو تعذّر الاتصال بالخادم.');
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, account_id')
      .eq('id', data.user.id)
      .maybeSingle();
    setIsLoading(false);
    if (!profile || profile.role !== role) {
      await supabase.auth.signOut();
      setErrorMessage('هذا الحساب غير مسجل بهذا النوع. اختر النوع الصحيح.');
      return;
    }

    const loaded = await storage.hydrate();
    const matched = loaded ? storage.getAccounts().find(a => a.id === profile.account_id) : undefined;
    if (!matched) {
      await supabase.auth.signOut();
      setErrorMessage('تعذّر تحميل بيانات الحساب. حاول مرة أخرى أو راجع إدارة المبنى.');
      return;
    }

    onLoginSuccess({
      role: matched.type,
      username: matched.username,
      name: matched.name,
      buildingId: matched.buildingId,
      accountId: matched.id,
      unitNumber: matched.unitNumber,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-3 sm:p-4 selection:bg-amber-100 selection:text-amber-900">
      {/* Top back link */}
      <div className="w-full max-w-sm mb-2 sm:mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToLanding}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للرئيسية</span>
        </button>

        <span className="text-[11px] text-slate-400 font-medium">
          {supabase ? 'اتصال سحابي آمن' : 'حفظ محلي آمن'}
        </span>
      </div>

      {/* Main Auth Card */}
      <div className="w-full max-w-sm bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-8 anim-fade-up">
        {/* Brand Header */}
        <div className="text-center mb-3.5 sm:mb-5">
          <BrandMark size={44} className="mx-auto mb-2" />
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">صندوقي</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            {authMode === 'login' ? 'تسجيل الدخول إلى حساب الصندوق' : 'إنشاء حساب مدير مبنى جديد'}
          </p>
        </div>

        {/* Auth Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl mb-3 sm:mb-4 text-xs font-bold border border-slate-200">
          <button
            type="button"
            onClick={() => handleModeSwitch('login')}
            className={`min-h-[38px] py-1.5 rounded-lg transition-all cursor-pointer ${
              authMode === 'login'
                ? 'bg-amber-500 text-stone-950 font-black shadow-xs'
                : 'text-slate-400 hover:text-slate-900'
            }`}
          >
            تسجيل الدخول
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('register')}
            className={`min-h-[38px] py-1.5 rounded-lg transition-all cursor-pointer ${
              authMode === 'register'
                ? 'bg-amber-500 text-stone-950 font-black shadow-xs'
                : 'text-slate-400 hover:text-slate-900'
            }`}
          >
            إنشاء حساب جديد
          </button>
        </div>

        {/* Alerts */}
        {errorMessage && (
          <div role="alert" className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs text-rose-700 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div role="status" className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-700 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-500" />
            <span>{successMessage}</span>
          </div>
        )}

        {authMode === 'login' ? (
          <>
            {/* Role Segmented Selector */}
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl mb-4 sm:mb-5 text-xs font-bold border border-slate-200">
              <button
                type="button"
                onClick={() => handleRoleSelect('admin')}
                className={`min-h-[38px] py-1.5 rounded-lg transition-all cursor-pointer border ${
                  role === 'admin'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                    : 'border-transparent text-slate-400 hover:text-slate-900'
                }`}
              >
                مدير المبنى
              </button>
              <button
                type="button"
                onClick={() => handleRoleSelect('resident')}
                className={`min-h-[38px] py-1.5 rounded-lg transition-all cursor-pointer border ${
                  role === 'resident'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                    : 'border-transparent text-slate-400 hover:text-slate-900'
                }`}
              >
                ساكن شقة
              </button>
              <button
                type="button"
                onClick={() => handleRoleSelect('shop')}
                className={`min-h-[38px] py-1.5 rounded-lg transition-all cursor-pointer border ${
                  role === 'shop'
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                    : 'border-transparent text-slate-400 hover:text-slate-900'
                }`}
              >
                محل تجاري
              </button>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-username" className="block text-xs font-bold text-slate-700 mb-1.5">
                  {role === 'admin' ? 'اسم المستخدم أو البريد الإلكتروني' : 'اسم المستخدم أو رقم الوحدة'}
                </label>
                <div className="relative">
                  <input
                    id="login-username"
                    type="text"
                    required
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder={role === 'admin' ? 'admin أو email@example.com' : role === 'resident' ? 'apt4' : 'shop1'}
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white transition-colors text-left font-mono"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                  كلمة المرور
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pl-11 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 focus:bg-white transition-colors text-left font-mono"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center absolute left-1 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-[11px] text-slate-600 space-y-1">
                <span className="font-bold text-slate-800 block">
                  {supabase ? 'أمثلة لأسماء الدخول:' : 'بيانات التجربة الافتراضية (أو أنشئ حسابك):'}
                </span>
                {role === 'admin' ? (
                  <p>
                    المدير: <code className="font-bold text-amber-700">{DEMO_ADMIN_USERNAME}</code>
                    {!supabase && (
                      <>
                        {' '}· كلمة المرور: <code className="font-bold text-amber-700">{DEMO_DEFAULT_PASS}</code>
                      </>
                    )}
                  </p>
                ) : role === 'resident' ? (
                  <p>
                    الساكن: <code className="font-bold text-amber-700">apt4</code>
                    {!supabase && (
                      <>
                        {' '}· كلمة المرور: <code className="font-bold text-amber-700">{DEMO_DEFAULT_PASS}</code>
                      </>
                    )}
                  </p>
                ) : (
                  <p>
                    المحل: <code className="font-bold text-amber-700">shop1</code>
                    {!supabase && (
                      <>
                        {' '}· كلمة المرور: <code className="font-bold text-amber-700">{DEMO_DEFAULT_PASS}</code>
                      </>
                    )}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[48px] py-3 bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold rounded-xl text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isLoading ? (
                  <span className="inline-block w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>تسجيل الدخول</span>
                  </>
                )}
              </button>

              {!supabase && (
                <button
                  type="button"
                  onClick={handleQuickDemo}
                  className="w-full min-h-[42px] py-2 border border-slate-200 hover:border-amber-400 text-slate-700 hover:text-amber-700 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>دخول سريع للتجربة ({role === 'admin' ? 'مدير' : role === 'resident' ? 'ساكن' : 'محل'})</span>
                </button>
              )}
            </form>
          </>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-bold text-slate-700 mb-1">
                الاسم الكامل *
              </label>
              <div className="relative">
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={regName}
                  onChange={e => setRegName(e.target.value)}
                  placeholder="مثال: كريم النجار"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                />
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="reg-username" className="block text-xs font-bold text-slate-700 mb-1">
                اسم المستخدم (إنجليزي وأرقام) *
              </label>
              <input
                id="reg-username"
                type="text"
                required
                value={regUsername}
                onChange={e => setRegUsername(e.target.value)}
                placeholder="karim"
                className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 text-left font-mono"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-bold text-slate-700 mb-1">
                البريد الإلكتروني *
              </label>
              <div className="relative">
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl pr-10 pl-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 text-left font-mono"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-bold text-slate-700 mb-1">
                  كلمة المرور *
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  placeholder="6 أحرف+"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 text-left font-mono"
                />
              </div>
              <div>
                <label htmlFor="reg-confirm" className="block text-xs font-bold text-slate-700 mb-1">
                  تأكيد المرور *
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  required
                  minLength={6}
                  value={regConfirmPassword}
                  onChange={e => setRegConfirmPassword(e.target.value)}
                  placeholder="إعادة الكتابة"
                  className="w-full min-h-[44px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500 text-left font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[48px] py-3 bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold rounded-xl text-sm transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-60"
            >
              {isLoading ? (
                <span className="inline-block w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>إنشاء الحساب والدخول</span>
                </>
              )}
            </button>
          </form>
        )}

        <div className="mt-5 pt-4 border-t border-slate-100 text-center text-xs text-slate-400">
          منصة سحابية لإدارة عقارات ومجمعات سكنية
        </div>
      </div>
    </div>
  );
};
