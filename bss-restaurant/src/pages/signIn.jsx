import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';
import FeatureCarousel from '../components/FeatureCarousel';
import BssLogo from '../components/BssLogo';
import { THEMES } from '../data/loginConfig';
import { api } from '../api/client';

export default function SignInPage({
  currentTheme,
  onSelectTheme,
  onSwitchToLogin,
}) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState('fullName');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSignUp = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !password.trim()) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    setErrorMessage('');
    try {
      await api.post('/auth/register', {
        name: fullName.trim(),
        email: email.trim(),
        password,
      });
      onSwitchToLogin(true, { name: fullName.trim(), email: email.trim() });
    } catch (err) {
      setErrorMessage(err.message || 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`flex min-h-screen w-full flex-col lg:flex-row ${
        isDark ? 'bg-[#161B2E]' : 'bg-white'
      }`}
    >
      <div
        className="flex w-full flex-col justify-center px-6 py-10 sm:px-12 lg:w-[40%] lg:px-14 xl:px-20 transition-colors duration-300"
        style={{ backgroundColor: isDark ? '#161B2E' : '#FFFFFF' }}
      >
        <div className="mx-auto w-full max-w-[380px]">
          <BssLogo theme={theme} />

          <h1
            className="mt-7 text-center text-[20px] font-medium tracking-wide uppercase transition-colors duration-300"
            style={{ color: theme.primary }}
          >
            CREATE ACCOUNT
          </h1>

          {errorMessage && (
            <div
              className="mt-4 rounded-md border px-3.5 py-2.5 text-center text-xs font-medium"
              style={{
                borderColor: '#DC2626',
                color: '#DC2626',
                backgroundColor: 'rgba(220, 38, 38, 0.1)',
              }}
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSignUp} className="mt-6 space-y-4">
            <fieldset
              className="rounded-[5px] border px-3.5 pb-2 pt-1 transition-colors duration-200"
              style={{
                borderColor: focusedField === 'fullName' ? theme.primary : isDark ? '#2E3754' : '#CBD5E1',
                backgroundColor: isDark ? '#1B2138' : '#FFFFFF',
              }}
            >
              <legend className="px-1 text-[11px] font-medium" style={{ color: focusedField === 'fullName' ? theme.primary : isDark ? '#94A3B8' : '#64748B' }}>
                Full Name *
              </legend>
              <input
                type="text"
                value={fullName}
                onFocus={() => setFocusedField('fullName')}
                onBlur={() => setFocusedField('')}
                onChange={(e) => setFullName(e.target.value)}
                className={`w-full bg-transparent text-sm outline-none ${isDark ? 'text-white' : 'text-stone-800'}`}
                placeholder="Enter your full name"
                required
              />
            </fieldset>

            <fieldset
              className="rounded-[5px] border px-3.5 pb-2 pt-1 transition-colors duration-200"
              style={{
                borderColor: focusedField === 'email' ? theme.primary : isDark ? '#2E3754' : '#CBD5E1',
                backgroundColor: isDark ? '#1B2138' : '#FFFFFF',
              }}
            >
              <legend className="px-1 text-[11px] font-medium" style={{ color: focusedField === 'email' ? theme.primary : isDark ? '#94A3B8' : '#64748B' }}>
                Email Address *
              </legend>
              <input
                type="email"
                value={email}
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField('')}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full bg-transparent text-sm outline-none ${isDark ? 'text-white' : 'text-stone-800'}`}
                placeholder="staff@mail.com"
                required
              />
            </fieldset>

            <fieldset
              className="rounded-[5px] border px-3.5 pb-2 pt-1 transition-colors duration-200"
              style={{
                borderColor: focusedField === 'password' ? theme.primary : isDark ? '#2E3754' : '#CBD5E1',
                backgroundColor: isDark ? '#1B2138' : '#FFFFFF',
              }}
            >
              <legend className="px-1 text-[11px] font-medium" style={{ color: focusedField === 'password' ? theme.primary : isDark ? '#94A3B8' : '#64748B' }}>
                Password *
              </legend>
              <div className="flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField('')}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full bg-transparent text-sm outline-none ${isDark ? 'text-white' : 'text-stone-800'}`}
                  placeholder="Create a password (min 6 chars)"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="ml-2 p-0.5 cursor-pointer text-stone-500"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </fieldset>

            <fieldset
              className="rounded-[5px] border px-3.5 pb-2 pt-1 transition-colors duration-200"
              style={{
                borderColor: focusedField === 'confirmPassword' ? theme.primary : isDark ? '#2E3754' : '#CBD5E1',
                backgroundColor: isDark ? '#1B2138' : '#FFFFFF',
              }}
            >
              <legend className="px-1 text-[11px] font-medium" style={{ color: focusedField === 'confirmPassword' ? theme.primary : isDark ? '#94A3B8' : '#64748B' }}>
                Confirm Password *
              </legend>
              <input
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onFocus={() => setFocusedField('confirmPassword')}
                onBlur={() => setFocusedField('')}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={`w-full bg-transparent text-sm outline-none ${isDark ? 'text-white' : 'text-stone-800'}`}
                placeholder="Confirm your password"
                required
              />
            </fieldset>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-[5px] px-4 py-3 text-sm font-semibold uppercase text-white transition-opacity hover:opacity-90 cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: theme.primary, color: theme.buttonText }}
            >
              {submitting ? 'CREATING ACCOUNT...' : 'SIGN UP'}
            </button>
          </form>

          <div className="mt-5 text-center text-xs">
            <p className={isDark ? 'text-slate-200' : 'text-stone-800'}>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => onSwitchToLogin(false)}
                className="font-semibold uppercase transition-opacity hover:opacity-80 cursor-pointer"
                style={{ color: theme.primary }}
              >
                LOGIN
              </button>
            </p>
          </div>
        </div>
      </div>

      <div
        className={`relative flex min-h-[520px] w-full flex-col lg:w-[60%] transition-colors duration-300 ${
          isDark ? 'bg-[#222325]' : 'bg-white'
        }`}
      >
        <div className="absolute right-6 top-5 z-30">
          <ThemeSelector currentTheme={currentTheme} onSelectTheme={onSelectTheme} />
        </div>
        <FeatureCarousel currentTheme={currentTheme} />
      </div>
    </div>
  );
}
