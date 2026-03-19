import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight, TrendingUp, PieChart, Receipt, BarChart2,
  Shield, Zap, ChevronRight
} from 'lucide-react';

// ── Animated chart line (pure CSS/SVG) ────────────────────────────────────────
const MiniChart: React.FC<{ color: string; points: string }> = ({ color, points }) => (
  <svg viewBox="0 0 100 40" className="w-full h-10" preserveAspectRatio="none">
    <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ── Hero mockup – dark card style ─────────────────────────────────────────────
const HeroMockup: React.FC = () => (
  <div className="relative">
    <div className="absolute -inset-6 bg-emerald-500/10 rounded-3xl blur-3xl" />
    <div className="relative bg-gray-900 border border-gray-700/60 rounded-2xl overflow-hidden shadow-2xl">
      {/* Header bar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/70" />
          <div className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
        </div>
        <div className="flex-1 text-center text-xs text-gray-500">fronco.app</div>
      </div>

      <div className="p-5 space-y-4">
        {/* Portfolio value */}
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-widest">Celková hodnota</p>
          <div className="flex items-end gap-3 mt-1">
            <p className="text-3xl font-bold text-white">248 391 Kč</p>
            <span className="text-emerald-400 text-sm font-semibold mb-1">+12,4 %</span>
          </div>
          <MiniChart color="#10b981" points="0,35 15,28 30,32 45,18 60,22 75,10 90,14 100,8" />
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: 'Nerealizovaný zisk', value: '+28 410 Kč', color: 'text-emerald-400' },
            { label: 'Dividendy', value: '4 820 Kč', color: 'text-sky-400' },
            { label: 'Daňový strop', value: '41 %', color: 'text-amber-400' },
          ].map((s) => (
            <div key={s.label} className="bg-gray-800/60 rounded-xl p-3">
              <p className="text-xs text-gray-500 leading-tight">{s.label}</p>
              <p className={`text-sm font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>

        {/* Positions */}
        <div className="space-y-2">
          {[
            { sym: 'NVDA', name: 'Nvidia Corp.', pct: '+68,2 %', color: 'bg-emerald-500/20 text-emerald-300' },
            { sym: 'CSPX', name: 'iShares S&P 500', pct: '+11,3 %', color: 'bg-sky-500/20 text-sky-300' },
            { sym: 'TSLA', name: 'Tesla Inc.', pct: '-4,7 %', color: 'bg-red-500/20 text-red-300' },
          ].map((p) => (
            <div key={p.sym} className="flex items-center gap-3 bg-gray-800/40 rounded-xl px-3 py-2.5">
              <div className="w-8 h-8 rounded-lg bg-gray-700 flex items-center justify-center text-xs font-bold text-gray-300">
                {p.sym.slice(0, 2)}
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold text-gray-200">{p.sym}</p>
                <p className="text-xs text-gray-500">{p.name}</p>
              </div>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${p.color}`}>{p.pct}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

// ── Bento feature cards ────────────────────────────────────────────────────────
const ChartMockup: React.FC = () => (
  <div className="mt-4 space-y-3">
    {[
      { label: 'ROK 2024', pct: 18.4, gain: '+42 180 Kč', color: 'bg-emerald-500' },
      { label: 'ROK 2023', pct: 26.2, gain: '+38 760 Kč', color: 'bg-emerald-400' },
      { label: 'ROK 2022', pct: -8.1, gain: '-6 240 Kč',  color: 'bg-red-500' },
      { label: 'ROK 2021', pct: 31.5, gain: '+18 900 Kč', color: 'bg-emerald-500' },
    ].map((r) => (
      <div key={r.label} className="bg-gray-800/50 rounded-xl px-4 py-3">
        <div className="flex justify-between items-center mb-2">
          <span className="text-xs font-semibold text-gray-300">{r.label}</span>
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-500">{r.gain}</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded-lg ${r.pct >= 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
              {r.pct >= 0 ? '+' : ''}{r.pct} %
            </span>
          </div>
        </div>
        <div className="w-full bg-gray-700/50 rounded-full h-1.5 overflow-hidden">
          <div className={`h-1.5 rounded-full ${r.color}`} style={{ width: `${Math.min(Math.abs(r.pct) * 2.8, 100)}%` }} />
        </div>
      </div>
    ))}
    <div className="flex justify-between text-xs text-gray-500 pt-1 px-1">
      <span>Celkový výnos</span>
      <span className="text-emerald-400 font-semibold">+93 600 Kč</span>
    </div>
  </div>
);

const DividendBars: React.FC = () => {
  const bars = [12, 18, 9, 24, 15, 30, 22, 28, 19, 35, 27, 40];
  const months = ['Led','Úno','Bře','Dub','Kvě','Čvn','Čvc','Srp','Zář','Říj','Lis','Pro'];
  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Celkem vyplaceno', value: '4 820 Kč', color: 'text-emerald-400' },
          { label: 'Průměrně/měsíc', value: '402 Kč', color: 'text-sky-400' },
          { label: 'Yield on cost', value: '2,1 %', color: 'text-amber-400' },
        ].map((s) => (
          <div key={s.label} className="bg-gray-800/50 rounded-xl p-3 text-center">
            <p className={`text-sm font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-500 mt-0.5 leading-tight">{s.label}</p>
          </div>
        ))}
      </div>
      <div className="flex items-end gap-1 h-16">
        {bars.map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-sm"
            style={{ height: `${(h / 40) * 100}%`, backgroundColor: i === bars.length - 1 ? '#10b981' : '#064e3b' }}
          />
        ))}
      </div>
      <div className="flex justify-between text-xs text-gray-600">
        {months.map((m) => <span key={m}>{m}</span>)}
      </div>
    </div>
  );
};

const DonutMockup: React.FC = () => (
  <div className="mt-4 space-y-4">
    <div className="flex items-center gap-6">
      <svg viewBox="0 0 36 36" className="w-24 h-24 -rotate-90 flex-shrink-0">
        <circle cx="18" cy="18" r="13" fill="none" stroke="#10b981" strokeWidth="5" strokeDasharray="45 55" />
        <circle cx="18" cy="18" r="13" fill="none" stroke="#0ea5e9" strokeWidth="5" strokeDasharray="30 70" strokeDashoffset="-45" />
        <circle cx="18" cy="18" r="13" fill="none" stroke="#f59e0b" strokeWidth="5" strokeDasharray="25 75" strokeDashoffset="-75" />
      </svg>
      <div className="flex-1 space-y-2">
        {[
          { label: 'ETF', pct: 45, val: '111 780 Kč', color: 'bg-emerald-500' },
          { label: 'Akcie', pct: 30, val: '74 520 Kč', color: 'bg-sky-400' },
          { label: 'Krypto', pct: 25, val: '62 100 Kč', color: 'bg-amber-400' },
        ].map((r) => (
          <div key={r.label} className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${r.color}`} />
            <span className="text-xs text-gray-400 flex-1">{r.label}</span>
            <span className="text-xs font-semibold text-gray-200">{r.pct} %</span>
            <span className="text-xs text-gray-500 w-20 text-right">{r.val}</span>
          </div>
        ))}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2">
      {[
        { label: 'Nejrizikovější pozice', value: 'NVDA 24 %', warn: true },
        { label: 'Počet pozic', value: '15 aktiv', warn: false },
      ].map((s) => (
        <div key={s.label} className="bg-gray-800/50 rounded-xl px-3 py-2.5">
          <p className="text-xs text-gray-500">{s.label}</p>
          <p className={`text-sm font-semibold mt-0.5 ${s.warn ? 'text-amber-400' : 'text-gray-200'}`}>{s.value}</p>
        </div>
      ))}
    </div>
  </div>
);

const TaxBar: React.FC = () => (
  <div className="mt-4 space-y-3">
    <div className="flex justify-between text-xs">
      <span className="text-gray-400">Využito z limitu 100 000 Kč</span>
      <span className="text-emerald-400 font-semibold">62 %</span>
    </div>
    <div className="w-full bg-gray-800 rounded-full h-3">
      <div className="h-3 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400" style={{ width: '62%' }} />
    </div>
    <p className="text-xs text-emerald-400 font-medium">Zatím nemusíš podávat daňové přiznání</p>
    <div className="space-y-2">
      {[
        { label: 'Zdanitelný příjem', value: '62 180 Kč', color: 'text-gray-200' },
        { label: 'Osvobozeno (3 roky)', value: '18 240 Kč', color: 'text-emerald-400' },
        { label: 'Daň 15 % (odhad)', value: '9 327 Kč', color: 'text-red-400' },
        { label: 'Sražená srážková daň', value: '-720 Kč', color: 'text-sky-400' },
      ].map((r) => (
        <div key={r.label} className="flex justify-between items-center bg-gray-800/50 rounded-xl px-3 py-2.5 text-xs">
          <span className="text-gray-400">{r.label}</span>
          <span className={`font-semibold ${r.color}`}>{r.value}</span>
        </div>
      ))}
    </div>
  </div>
);

// ── Landing Page ───────────────────────────────────────────────────────────────
export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeFeature, setActiveFeature] = useState(0);

  const features = [
    {
      icon: <TrendingUp size={18} />,
      title: 'Roční výkonnost',
      desc: 'Přesný výpočet ročního zhodnocení s ohledem na časování vkladů. Vidíš, jak se ti daří každý rok zvlášť.',
      mockup: <ChartMockup />,
    },
    {
      icon: <BarChart2 size={18} />,
      title: 'Přehled dividend',
      desc: 'Automatický import dividend z Trading 212. Historické grafy, predikce a yield on cost na jednom místě.',
      mockup: <DividendBars />,
    },
    {
      icon: <PieChart size={18} />,
      title: 'Diverzifikace',
      desc: 'Vizuální přehled rozložení portfolia dle typu aktiva, měny a regionu. Zjisti, kde máš zbytečnou koncentraci.',
      mockup: <DonutMockup />,
    },
    {
      icon: <Receipt size={18} />,
      title: 'Daňový report',
      desc: 'Automatický výpočet daňové povinnosti dle české legislativy. Časový test 3 let a limit 100 000 Kč v přehledné formě.',
      mockup: <TaxBar />,
    },
  ];

  return (
    <div className="min-h-screen bg-gray-950 font-sans text-white">

      {/* ── Navbar ── */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-gray-800/80 bg-gray-950/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="Fronco" className="w-8 h-8" />
            <span className="text-lg font-extrabold tracking-tight">FRONCO</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/login')}
              className="text-sm font-medium text-gray-400 hover:text-white transition-colors px-4 py-2 rounded-lg hover:bg-gray-800"
            >
              Přihlásit se
            </button>
            <button
              onClick={() => navigate('/register')}
              className="text-sm font-semibold text-gray-950 bg-emerald-400 hover:bg-emerald-300 transition-colors px-5 py-2 rounded-xl shadow-lg"
            >
              Začít zdarma
            </button>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative pt-32 pb-24 overflow-hidden">
        {/* Background */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_#052e16_0%,_transparent_60%)]" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-emerald-950/40 rounded-full blur-3xl" />

        <div className="relative max-w-6xl mx-auto px-6 grid md:grid-cols-2 gap-16 items-center">
          {/* Left */}
          <div className="space-y-7">
            <div className="inline-flex items-center gap-2 bg-emerald-950 border border-emerald-800 text-emerald-400 text-xs px-3 py-1.5 rounded-full">
              <Zap size={12} />
              <span>Import z Trading 212 jedním klikem</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-extrabold leading-[1.1] tracking-tight">
              Tvoje portfolio.<br />
              <span className="text-emerald-400">Konečně jasně.</span>
            </h1>
            <p className="text-gray-400 text-lg leading-relaxed max-w-md">
              FRONCO přepočítá výkonnost tvého portfolia stejně jako to dělají profesionální správci. Bez zkresleného čísla, bez dohadu.
            </p>
            <div className="flex items-center gap-4">
              <button
                onClick={() => navigate('/register')}
                className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold px-7 py-3.5 rounded-xl shadow-lg transition-all text-base"
              >
                Vyzkoušet zdarma <ArrowRight size={18} />
              </button>
              <button
                onClick={() => navigate('/login')}
                className="text-sm text-gray-400 hover:text-white transition-colors font-medium flex items-center gap-1"
              >
                Mám účet <ChevronRight size={14} />
              </button>
            </div>

            {/* Trust badges */}
            <div className="flex items-center gap-6 pt-2">
              {[
                { icon: <Shield size={14} />, text: 'Žádné hesla od brokerů' },
                { icon: <Zap size={14} />, text: 'Nastavení za 2 minuty' },
              ].map((b) => (
                <div key={b.text} className="flex items-center gap-1.5 text-xs text-gray-500">
                  <span className="text-emerald-600">{b.icon}</span>
                  {b.text}
                </div>
              ))}
            </div>
          </div>

          {/* Right */}
          <HeroMockup />
        </div>
      </section>

      {/* ── Stats strip ── */}
      <section className="border-y border-gray-800 bg-gray-900/40">
        <div className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { value: 'CSV import', label: 'Trading 212 podpora' },
            { value: '<1 % odchylka', label: 'Od hodnot v brokerské aplikaci' },
            { value: '100% lokálně', label: 'Data zůstávají u tebe' },
            { value: 'Česky', label: 'Daňový report dle CZ zákona' },
          ].map((s) => (
            <div key={s.label}>
              <p className="text-2xl font-extrabold text-white">{s.value}</p>
              <p className="text-sm text-gray-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Features – interactive tabs ── */}
      <section className="py-24">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-14 space-y-3">
            <p className="text-xs text-emerald-500 uppercase tracking-widest font-semibold">Co FRONCO umí</p>
            <h2 className="text-4xl font-extrabold">Všechno, co potřebuješ vědět o svém portfoliu.</h2>
            <p className="text-gray-400 max-w-lg mx-auto">Přehledné nástroje navržené pro české investory.</p>
          </div>

          <div className="grid md:grid-cols-5 gap-6 items-start">
            {/* Tab buttons */}
            <div className="md:col-span-2 flex flex-col gap-2">
              {features.map((f, i) => (
                <button
                  key={i}
                  onClick={() => setActiveFeature(i)}
                  className={`flex items-start gap-3 text-left px-4 py-4 rounded-xl transition-all border ${
                    activeFeature === i
                      ? 'bg-gray-800 border-emerald-700 text-white'
                      : 'border-transparent text-gray-500 hover:bg-gray-900 hover:text-gray-300'
                  }`}
                >
                  <span className={`mt-0.5 flex-shrink-0 ${activeFeature === i ? 'text-emerald-400' : 'text-gray-600'}`}>
                    {f.icon}
                  </span>
                  <div>
                    <p className="font-semibold text-sm">{f.title}</p>
                    <p className="text-xs leading-relaxed mt-0.5 text-gray-500">{f.desc}</p>
                  </div>
                </button>
              ))}
            </div>

            {/* Preview panel */}
            <div className="md:col-span-3 bg-gray-900 border border-gray-800 rounded-2xl p-6 min-h-[260px]">
              <div className="flex items-center gap-2 text-emerald-400 mb-1">
                {features[activeFeature].icon}
                <span className="text-sm font-semibold">{features[activeFeature].title}</span>
              </div>
              {features[activeFeature].mockup}
            </div>
          </div>
        </div>
      </section>

      {/* ── Bento grid ── */}
      <section className="pb-24">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Wide card */}
          <div className="md:col-span-2 bg-gradient-to-br from-emerald-950 to-gray-900 border border-emerald-900/50 rounded-2xl p-8">
            <p className="text-xs text-emerald-500 uppercase tracking-widest font-semibold mb-2">Klíčová funkce</p>
            <h3 className="text-2xl font-bold mb-3">Import za 30 sekund</h3>
            <p className="text-gray-400 text-sm leading-relaxed max-w-sm">
              Exportuj CSV z Trading 212, přetáhni do FRONCO — hotovo. Žádné ruční zadávání, žádné API klíče, žádné přihlašovací údaje od brokera.
            </p>
            <div className="mt-6 bg-gray-950/60 rounded-xl px-4 py-3 font-mono text-sm text-emerald-400 border border-emerald-900/40">
              ✓ Trading212_2024.csv — 179 obchodů načteno
            </div>
          </div>

          {/* Narrow card */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 flex flex-col justify-between">
            <div>
              <Shield size={28} className="text-emerald-500 mb-3" />
              <h3 className="text-xl font-bold mb-2">Tvá data, tvoje pravidla</h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                Žádná data nezpracováváme na serverech. Vše běží v prohlížeči.
              </p>
            </div>
          </div>

          {/* Three small cards */}
          {[
            { title: 'Detailní grafy', desc: 'Interaktivní cenové grafy s historií nákupů pro každou pozici.', icon: <TrendingUp size={20} /> },
            { title: 'Více brokerů', desc: 'Kombinuj pozice z různých brokerů v jednom přehledu.', icon: <BarChart2 size={20} /> },
            { title: 'Tmavý režim', desc: 'Přepínání světlého a tmavého tématu dle tvých preferencí.', icon: <Zap size={20} /> },
          ].map((c) => (
            <div key={c.title} className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
              <span className="text-emerald-500">{c.icon}</span>
              <h4 className="font-semibold mt-3 mb-1">{c.title}</h4>
              <p className="text-gray-500 text-sm">{c.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="pb-24">
        <div className="max-w-2xl mx-auto px-6 text-center space-y-6">
          <div className="bg-gradient-to-br from-emerald-950 to-gray-900 border border-emerald-900/40 rounded-3xl p-12 space-y-5">
            <h2 className="text-4xl font-extrabold leading-tight">
              Přestaň hádat.<br />Začni vědět.
            </h2>
            <p className="text-gray-400 text-lg">
              Zjisti, kolik jsi skutečně vydělal — bez přikrašlování.
            </p>
            <button
              onClick={() => navigate('/register')}
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-gray-950 font-bold px-8 py-4 rounded-xl shadow-lg transition-all text-base"
            >
              Vytvořit účet zdarma <ArrowRight size={18} />
            </button>
            <p className="text-xs text-gray-600">Bez kreditní karty · Funguje hned</p>
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-gray-800 py-8">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-sm text-gray-600">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="Fronco" className="w-5 h-5 opacity-60" />
            <span className="font-bold text-gray-400">FRONCO</span>
          </div>
          <p>© {new Date().getFullYear()} FRONCO. Všechna práva vyhrazena.</p>
        </div>
      </footer>
    </div>
  );
};
