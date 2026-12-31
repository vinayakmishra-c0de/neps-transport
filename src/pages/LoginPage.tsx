import React, { useState } from 'react';
import { Eye, EyeOff, Lock, User, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import { SchoolBusIllustration } from '../components/SchoolBusIllustration';

export function LoginPage() {
  const { configured, login, setupAdmin } = useAdminAuth();
  const isSetupMode = configured === false;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError('Please enter both username and password.');
      return;
    }

    if (isSetupMode) {
      if (trimmedUser.length < 3) {
        setError('Admin username must be at least 3 characters.');
        return;
      }
      if (password.length < 6) {
        setError('Admin password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = isSetupMode
        ? await setupAdmin(trimmedUser, password)
        : await login(trimmedUser, password);

      if (!result.ok) {
        setError(result.error || 'Authentication failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8F9FA] flex flex-col">
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-[960px] bg-white rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-zinc-200/80">
          {/* Left Hero Panel — Deep Navy (#001B4E) + School Bus Illustration */}
          <section className="relative lg:col-span-6 bg-[#001B4E] text-white px-8 py-10 lg:px-10 lg:py-12 flex flex-col items-center justify-between overflow-hidden">
            {/* Subtle decorative wave curves echoing the reference */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-20"
              viewBox="0 0 480 600"
              fill="none"
              preserveAspectRatio="none"
            >
              <path
                d="M-20 80C60 20 140 120 230 60C320 0 400 90 500 30"
                stroke="#60A5FA"
                strokeWidth="2"
              />
              <path
                d="M-30 510C70 430 150 560 260 480C370 400 430 530 510 470"
                stroke="#60A5FA"
                strokeWidth="2"
              />
              <path
                d="M-20 560C80 490 190 590 300 520C390 465 440 545 500 520"
                stroke="#3B82F6"
                strokeWidth="1.5"
              />
            </svg>

            <div className="relative z-10 text-center space-y-2 mt-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDEE00] text-[#18181B] text-[11px] font-bold tracking-wider uppercase">
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin Only Portal
              </div>
              <h1
                className="text-5xl sm:text-6xl font-extrabold tracking-tight text-white leading-none pt-2"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                NEPS
              </h1>
              <p className="text-sm sm:text-base font-medium text-blue-100/90 tracking-wide">
                School Transport &amp; Staff Management
              </p>
            </div>

            <div className="relative z-10 w-full max-w-[300px] sm:max-w-[330px] my-6 lg:my-4">
              <SchoolBusIllustration variant="front" className="w-full h-auto drop-shadow-xl" />
            </div>

            <div className="relative z-10 text-center text-xs text-blue-200/80">
              Restricted school administration console
            </div>
          </section>

          {/* Right Form Panel — Direct Admin Login (No Signup) */}
          <section className="lg:col-span-6 bg-white px-7 py-9 sm:px-12 sm:py-11 flex flex-col justify-center">
            <div className="w-full max-w-sm mx-auto">
              <div className="w-44 mx-auto -mt-2 mb-3">
                <SchoolBusIllustration variant="side" className="w-full h-auto" />
              </div>

              <div className="text-center mb-7">
                <h2
                  className="text-2xl sm:text-[26px] font-bold text-[#001B4E]"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {isSetupMode ? 'Setup Admin ID' : 'NEPS Admin Login'}
                </h2>
                <p className="text-sm text-zinc-500 mt-1">
                  {isSetupMode
                    ? 'Create the single administrator username and password for first-time access.'
                    : 'Sign in with your administrator username and password'}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-[#DC2626]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                <div>
                  <label
                    htmlFor="admin-username"
                    className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1"
                  >
                    Admin Username
                  </label>
                  <div className="relative flex items-center border-b-2 border-zinc-200 focus-within:border-[#001B4E] transition-colors">
                    <User className="w-4 h-4 text-zinc-400 mr-3 shrink-0" />
                    <input
                      id="admin-username"
                      name="username"
                      type="text"
                      autoComplete="username"
                      autoFocus
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={isSetupMode ? 'Choose admin username (e.g. neps_admin)' : 'Enter admin username'}
                      className="w-full py-2.5 bg-transparent text-sm font-medium text-[#18181B] placeholder:text-zinc-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center border-b-2 border-zinc-200 focus-within:border-[#001B4E] transition-colors">
                    <Lock className="w-4 h-4 text-zinc-400 mr-3 shrink-0" />
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={isSetupMode ? 'Create password (min. 6 characters)' : 'Enter password'}
                      className="w-full py-2.5 pr-9 bg-transparent text-sm font-medium text-[#18181B] placeholder:text-zinc-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="p-1 text-zinc-400 hover:text-[#001B4E] transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isSetupMode && (
                  <div>
                    <label
                      htmlFor="admin-confirm-password"
                      className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1"
                    >
                      Confirm Password
                    </label>
                    <div className="relative flex items-center border-b-2 border-zinc-200 focus-within:border-[#001B4E] transition-colors">
                      <Lock className="w-4 h-4 text-zinc-400 mr-3 shrink-0" />
                      <input
                        id="admin-confirm-password"
                        name="confirmPassword"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter admin password"
                        className="w-full py-2.5 bg-transparent text-sm font-medium text-[#18181B] placeholder:text-zinc-400 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-full bg-[#E56B45] hover:bg-[#D45A35] active:scale-[0.99] disabled:opacity-70 disabled:cursor-not-allowed text-white font-bold text-sm tracking-widest uppercase shadow-lg shadow-[#E56B45]/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isSetupMode ? 'Setting up...' : 'Signing in...'}</span>
                      </>
                    ) : (
                      <span>{isSetupMode ? 'Save Admin & Sign In' : 'Sign In'}</span>
                    )}
                  </button>
                </div>
              </form>

              <p className="mt-6 text-center text-xs text-zinc-400">
                Only authorized NEPS administrator IDs are permitted to access this portal.
              </p>
            </div>
          </section>
        </div>
      </main>

      <footer className="py-3.5 px-4 text-center text-xs text-zinc-500">
        Built by Vinayak Mishra ( IIT Madras ) |{' '}
        <a
          href="tel:+919508355456"
          className="font-mono font-semibold text-[#18181B] hover:underline whitespace-nowrap tabular-nums"
        >
          +91 9508355456
        </a>
      </footer>
    </div>
  );
}
