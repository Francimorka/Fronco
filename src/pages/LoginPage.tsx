import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { Button } from '../components/ui/Button';

type Mode = 'login' | 'register';

interface LoginPageProps {
  initialMode?: Mode;
}

export const LoginPage: React.FC<LoginPageProps> = ({ initialMode = 'login' }) => {
  const navigate = useNavigate();
  const { login, register } = useAuthStore();

  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) { setError('Vyplňte e-mail a heslo.'); return; }

    if (mode === 'register') {
      if (!name) { setError('Vyplňte své jméno.'); return; }
      if (password.length < 6) { setError('Heslo musí mít alespoň 6 znaků.'); return; }
      if (password !== confirmPassword) { setError('Hesla se neshodují.'); return; }
    }

    setLoading(true);

    if (mode === 'login') {
      const ok = await login(email, password);
      if (!ok) {
        setError('Nesprávný e-mail nebo heslo.');
        setLoading(false);
        return;
      }
      navigate('/dashboard');
    } else {
      const ok = await register(email, name, password);
      if (!ok) {
        setError('Registrace se nezdařila. Zkuste jiný e-mail.');
        setLoading(false);
        return;
      }
      setEmailSent(true);
    }

    setLoading(false);
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      {/* Background glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-emerald-950/40 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <img src="/logo.svg" alt="Fronco" className="w-12 h-12 mx-auto mb-4 opacity-90" />
          <h1 className="text-3xl font-extrabold text-white tracking-tight">FRONCO</h1>
          <p className="text-gray-500 mt-1.5 text-sm">
            {mode === 'login' ? 'Vítej zpět' : 'Vytvoř si účet zdarma'}
          </p>
        </div>

        {/* Email sent screen */}
        {emailSent && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto">
              <svg className="w-7 h-7 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-white">Zkontroluj e-mail</h2>
            <p className="text-gray-400 text-sm leading-relaxed">
              Poslali jsme ověřovací odkaz na<br />
              <span className="text-emerald-400 font-medium">{email}</span>
            </p>
            <p className="text-gray-600 text-xs">Po kliknutí na odkaz se můžeš přihlásit.</p>
            <button
              onClick={() => { setEmailSent(false); switchMode('login'); }}
              className="text-sm text-emerald-500 hover:text-emerald-400 transition-colors"
            >
              Zpět na přihlášení
            </button>
          </div>
        )}

        {/* Card */}
        {!emailSent && <div className="bg-gray-900 border border-gray-800 rounded-2xl shadow-2xl p-8">
          {/* Tabs */}
          <div className="flex rounded-xl overflow-hidden bg-gray-800 p-1 mb-7">
            {(['login', 'register'] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                  mode === m
                    ? 'bg-gray-700 text-white shadow-sm'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                {m === 'login' ? 'Přihlásit se' : 'Registrovat'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Jméno</label>
                <input
                  type="text"
                  className="w-full bg-gray-800 border border-gray-700 text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors"
                  placeholder="Jan Novák"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">E-mail</label>
              <input
                type="email"
                className="w-full bg-gray-800 border border-gray-700 text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors"
                placeholder="jan@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1.5">Heslo</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="w-full bg-gray-800 border border-gray-700 text-white placeholder-gray-600 rounded-xl px-4 py-3 pr-11 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 transition-colors"
                  onClick={() => setShowPassword((s) => !s)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1.5">Potvrdit heslo</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="w-full bg-gray-800 border border-gray-700 text-white placeholder-gray-600 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-colors"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-950/60 border border-red-800/60 rounded-xl text-sm text-red-400">
                <AlertCircle size={15} className="flex-shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-1 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-gray-950 font-bold py-3 rounded-xl text-sm transition-all shadow-lg"
            >
              {loading ? '...' : mode === 'login' ? 'Přihlásit se' : 'Vytvořit účet'}
            </button>
          </form>
        </div>}

        {/* Footer */}
        <p className="text-center text-gray-700 text-xs mt-6">
          © {new Date().getFullYear()} FRONCO
        </p>
      </div>
    </div>
  );

};
