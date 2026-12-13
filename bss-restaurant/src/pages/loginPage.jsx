import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import ThemeSelector from '../components/ThemeSelector';
import FeatureCarousel from '../components/FeatureCarousel';
import BssLogo from '../components/BssLogo';
import { THEMES } from '../data/loginConfig';
import { useAuth } from '../context/useAuth';

const DEMO_EMAIL = 'admin@mail.com';
const DEMO_PASSWORD = 'admin1234';

export default function LoginPage({
  currentTheme,
  onSelectTheme,
  onSwitchToSignUp,
  onLoginSuccess,
  initialNotice = '',
}) {
  const theme = THEMES[currentTheme] || THEMES.Spicy;
  const isDark = Boolean(theme.isDark);
  const { login } = useAuth();

  const [username, setUsername] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [focusedField, setFocusedField] = useState('username');
  const [statusMessage, setStatusMessage] = useState(initialNotice);
  const [isError, setIsError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setIsError(true);
      setStatusMessage('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    setStatusMessage('');
    setIsError(false);
    try {
      const user = await login(username.trim(), password);
      onLoginSuccess?.(user);
    } catch (err) {
      setIsError(true);
      setStatusMessage(err.message || 'Invalid email or password.');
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
      {/* Left Form Panel (40% on Desktop) */}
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
            WELCOME BACK
          </h1>

          {statusMessage && (
            <div
              className="mt-4 rounded-md border px-3.5 py-2.5 text-center text-xs font-medium"
              style={{
                borderColor: isError ? '#DC2626' : theme.primary,
                color: isError ? '#DC2626' : theme.primary,
                backgroundColor: isError
                  ? 'rgba(220, 38, 38, 0.1)'
                  : isDark
                    ? 'rgba(245, 158, 11, 0.1)'
                    : 'rgba(255,255,255,0.75)',
              }}
            >
              {statusMessage}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-5">
            <fieldset
              className="rounded-[5px] border px-3.5 pb-2.5 pt-1 transition-colors duration-200"
              style={{
                borderColor:
                  focusedField === 'username'
                    ? theme.primary
                    : isDark
                      ? '#2E3754'
                      : '#CBD5E1',
                backgroundColor: isDark ? '#1B2138' : '#FFFFFF',
              }}
            >
              <legend
                className="px-1 text-[11px] font-medium transition-colors duration-200"
                style={{
                  color:
                    focusedField === 'username'
                      ? theme.primary
                      : isDark
                        ? '#94A3B8'
                        : '#64748B',
                }}
              >
                Email *
              </legend>
              <input
                type="email"
                name="username"
                value={username}
                onFocus={() => setFocusedField('username')}
                onBlur={() => setFocusedField('')}
                onChange={(e) => setUsername(e.target.value)}
                className={`w-full bg-transparent text-sm outline-none ${
                  isDark
                    ? 'text-white placeholder:text-slate-500'
                    : 'text-stone-800 placeholder:text-stone-400'
                }`}
                placeholder="Enter email address"
                required
              />
            </fieldset>

            <fieldset
              className="rounded-[5px] border px-3.5 pb-2.5 pt-1 transition-colors duration-200"
              style={{
                borderColor:
                  focusedField === 'password'
                    ? theme.primary
                    : isDark
                      ? '#2E3754'
                      : '#CBD5E1',
                backgroundColor: isDark ? '#1B2138' : '#FFFFFF',
              }}
            >
              <legend
                className="px-1 text-[11px] font-medium transition-colors duration-200"
                style={{
                  color:
                    focusedField === 'password'
                      ? theme.primary
                      : isDark
                        ? '#94A3B8'
                        : '#64748B',
                }}
              >
                Password *
              </legend>
              <div className="flex items-center">
                <input
                  key={showPassword ? 'visible-password' : 'masked-password'}
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={password}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField('')}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{
                    WebkitTextSecurity: showPassword ? 'none' : undefined,
                  }}
                  className={`w-full bg-transparent text-sm outline-none ${
                    isDark
                      ? 'text-white placeholder:text-slate-500'
                      : 'text-stone-800 placeholder:text-stone-400'
                  }`}
                  placeholder="Enter password"
                  required
                />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className={`ml-2 shrink-0 p-1 transition-colors cursor-pointer ${
                    isDark
                      ? 'text-slate-400 hover:text-white'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </fieldset>

            <div className="flex items-center justify-between pt-0.5">
              <label
                className={`inline-flex items-center gap-2.5 text-sm cursor-pointer select-none ${
                  isDark ? 'text-slate-300' : 'text-stone-700'
                }`}
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-400 cursor-pointer"
                  style={{ accentColor: theme.primary }}
                />
                <span>Remember me</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-[5px] py-2.5 text-xs font-semibold tracking-wider uppercase shadow-md transition-all duration-200 hover:brightness-95 active:scale-[0.99] cursor-pointer disabled:opacity-60"
              style={{
                backgroundColor: theme.primary,
                color: theme.buttonText || '#FFFFFF',
              }}
            >
              {submitting ? 'SIGNING IN...' : 'LOGIN'}
            </button>
          </form>

          <div className="mt-4 flex flex-col items-center space-y-2 text-xs">
            <p className={isDark ? 'text-slate-200' : 'text-stone-800'}>
              New User?{' '}
              <button
                type="button"
                onClick={onSwitchToSignUp}
                className="font-semibold uppercase transition-opacity hover:opacity-80 cursor-pointer"
                style={{ color: theme.primary }}
              >
                SIGN UP
              </button>
            </p>
          </div>
        </div>
      </div>

      {/* Right Carousel Showcase Panel (60% on Desktop) */}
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
