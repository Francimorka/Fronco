import React, { useState, useRef } from 'react';
import { Upload, CheckCircle, FileText, X, Info } from 'lucide-react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { usePortfolioStore } from '../store/portfolioStore';
import { parseCsvFile, detectCsvFormat } from '../utils/csvParser';
import { fetchHistoricalEURCZK } from '../services/priceService';
import type { CsvFormat, CsvParseResult } from '../types';

interface CsvImportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FileEntry {
  file: File;
  format: CsvFormat;
  result: CsvParseResult | null;
  loading: boolean;
  error: string | null;
}

export const CsvImportModal: React.FC<CsvImportModalProps> = ({ isOpen, onClose }) => {
  const { importTrades, exchangeRates } = usePortfolioStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<FileEntry[]>([]);
  const [step, setStep] = useState<'select' | 'preview' | 'done'>('select');
  const [importedCounts, setImportedCounts] = useState({ trades: 0, dividends: 0 });
  const [historicalRates, setHistoricalRates] = useState<Record<string, number>>({});

  const processFile = async (file: File, rates: Record<string, number>): Promise<FileEntry> => {
    try {
      const content = await file.text();
      const detectedFormat = detectCsvFormat(content) ?? 'trading212';
      const result = parseCsvFile(content, detectedFormat, exchangeRates, rates);
      return { file, format: detectedFormat, result, loading: false, error: null };
    } catch (err) {
      return {
        file,
        format: 'trading212',
        result: { trades: [], dividends: [], errors: [`Chyba při čtení: ${err}`], warnings: [] },
        loading: false,
        error: `Chyba při čtení souboru`,
      };
    }
  };

  const handleFilesChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (!selected.length) return;

    const loadingEntries: FileEntry[] = selected.map((f) => ({
      file: f,
      format: 'trading212',
      result: null,
      loading: true,
      error: null,
    }));
    setFiles((prev) => [...prev, ...loadingEntries]);
    setStep('preview');

    let rates = historicalRates;
    if (Object.keys(rates).length === 0) {
      rates = await fetchHistoricalEURCZK();
      setHistoricalRates(rates);
    }
    const processed = await Promise.all(selected.map((f) => processFile(f, rates)));

    setFiles((prev) => {
      const updated = [...prev];
      // Replace the loading entries we just added
      const startIdx = updated.length - loadingEntries.length;
      processed.forEach((p, i) => {
        updated[startIdx + i] = p;
      });
      return updated;
    });

    // Reset input so same file can be re-added
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const dropped = Array.from(e.dataTransfer.files).filter((f) =>
      f.name.endsWith('.csv') || f.type === 'text/csv'
    );
    if (!dropped.length) return;

    const loadingEntries: FileEntry[] = dropped.map((f) => ({
      file: f,
      format: 'trading212',
      result: null,
      loading: true,
      error: null,
    }));
    setFiles((prev) => [...prev, ...loadingEntries]);
    setStep('preview');

    let rates = historicalRates;
    if (Object.keys(rates).length === 0) {
      rates = await fetchHistoricalEURCZK();
      setHistoricalRates(rates);
    }
    const processed = await Promise.all(dropped.map((f) => processFile(f, rates)));
    setFiles((prev) => {
      const updated = [...prev];
      const startIdx = updated.length - loadingEntries.length;
      processed.forEach((p, i) => { updated[startIdx + i] = p; });
      return updated;
    });
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) setStep('select');
      return next;
    });
  };

  const handleChangeFormat = async (index: number, newFormat: CsvFormat) => {
    setFiles((prev) =>
      prev.map((e, i) => (i === index ? { ...e, loading: true, format: newFormat } : e))
    );
    const entry = files[index];
    const content = await entry.file.text();
    const result = parseCsvFile(content, newFormat, exchangeRates, historicalRates);
    setFiles((prev) =>
      prev.map((e, i) => (i === index ? { ...e, loading: false, format: newFormat, result } : e))
    );
  };

  const totalTrades = files.reduce((s, e) => s + (e.result?.trades.length ?? 0), 0);
  const totalDividends = files.reduce((s, e) => s + (e.result?.dividends.length ?? 0), 0);

  const handleImport = () => {
    const allTrades = files.flatMap((e) => e.result?.trades ?? []);
    const allDividends = files.flatMap((e) => e.result?.dividends ?? []);
    importTrades(allTrades, allDividends);
    setImportedCounts({ trades: allTrades.length, dividends: allDividends.length });
    setStep('done');
  };

  const handleClose = () => {
    setFiles([]);
    setStep('select');
    setImportedCounts({ trades: 0, dividends: 0 });
    onClose();
  };

  // ── Step: Select ──────────────────────────────────────────────────────────

  const renderSelectStep = () => (
    <div className="space-y-4">
      <div className="bg-blue-50 rounded-lg p-3 border border-blue-100">
        <div className="flex gap-2">
          <Info size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-blue-700 space-y-2">
            <p className="font-semibold">Podporované formáty exportu:</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="font-medium">Trading 212</p>
                <p className="text-blue-600">Aplikace → Historie → Export CSV</p>
              </div>
              <div>
                <p className="font-medium">XTB</p>
                <p className="text-blue-600">xStation → Historie obchodů → CSV</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        className="border-2 border-dashed border-gray-300 rounded-xl p-10 text-center cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-all"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        <Upload size={36} className="mx-auto text-gray-400 mb-3" />
        <p className="text-sm font-semibold text-gray-700">
          Přetáhněte soubory sem nebo klikněte pro výběr
        </p>
        <p className="text-xs text-gray-400 mt-1">Můžete vybrat více CSV souborů najednou</p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          multiple
          className="hidden"
          onChange={handleFilesChange}
        />
      </div>
    </div>
  );

  // ── Step: Preview ─────────────────────────────────────────────────────────

  const renderPreviewStep = () => (
    <div className="space-y-4">
      {/* Add more files button */}
      <div
        className="border border-dashed border-indigo-300 rounded-lg p-3 text-center cursor-pointer hover:bg-indigo-50 transition-all"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        <p className="text-sm text-indigo-600 font-medium flex items-center justify-center gap-2">
          <Upload size={16} /> Přidat další soubory
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          multiple
          className="hidden"
          onChange={handleFilesChange}
        />
      </div>

      {/* File list */}
      <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
        {files.map((entry, idx) => (
          <div key={idx} className="border border-gray-200 rounded-xl p-3 bg-white">
            <div className="flex items-start gap-3">
              <FileText size={18} className="text-gray-400 mt-0.5 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-gray-800 truncate">{entry.file.name}</p>
                  <button
                    onClick={() => handleRemoveFile(idx)}
                    className="text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Format selector */}
                <div className="flex gap-2 mt-2">
                  {(['trading212', 'xtb'] as CsvFormat[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => handleChangeFormat(idx, f)}
                      className={`text-xs px-2.5 py-1 rounded-md border transition-all ${
                        entry.format === f
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-gray-600 border-gray-300 hover:border-indigo-400'
                      }`}
                    >
                      {f === 'trading212' ? 'Trading 212' : 'XTB'}
                    </button>
                  ))}
                </div>

                {/* Result */}
                {entry.loading ? (
                  <p className="text-xs text-gray-400 mt-2">Načítám...</p>
                ) : entry.result ? (
                  <div className="mt-2 space-y-1">
                    <div className="flex gap-3 text-xs">
                      <span className="text-emerald-700 font-medium">
                        ✓ {entry.result.trades.length} obchodů
                      </span>
                      {entry.result.dividends.length > 0 && (
                        <span className="text-blue-700 font-medium">
                          ✓ {entry.result.dividends.length} dividend
                        </span>
                      )}
                      {entry.result.errors.length > 0 && (
                        <span className="text-red-600 font-medium">
                          ✗ {entry.result.errors.length} chyb
                        </span>
                      )}
                    </div>
                    {entry.result.errors.length > 0 && (
                      <div className="bg-red-50 rounded p-2 text-xs text-red-600 max-h-16 overflow-y-auto">
                        {entry.result.errors.slice(0, 3).map((e, i) => <p key={i}>{e}</p>)}
                        {entry.result.errors.length > 3 && (
                          <p>... a dalších {entry.result.errors.length - 3} chyb</p>
                        )}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Total summary */}
      {files.length > 0 && (
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="bg-emerald-50 rounded-lg p-3 text-center border border-emerald-100">
            <p className="text-2xl font-bold text-emerald-700">{totalTrades}</p>
            <p className="text-xs text-emerald-600 mt-0.5">Obchodů celkem</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-3 text-center border border-blue-100">
            <p className="text-2xl font-bold text-blue-700">{totalDividends}</p>
            <p className="text-xs text-blue-600 mt-0.5">Dividend celkem</p>
          </div>
        </div>
      )}
    </div>
  );

  // ── Step: Done ────────────────────────────────────────────────────────────

  const renderDoneStep = () => (
    <div className="text-center py-8">
      <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
        <CheckCircle size={32} className="text-emerald-600" />
      </div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">Import dokončen!</h3>
      <p className="text-gray-500 text-sm">
        Bylo importováno <strong>{importedCounts.trades} obchodů</strong>
        {importedCounts.dividends > 0 && (
          <> a <strong>{importedCounts.dividends} dividend</strong></>
        )}.
      </p>
    </div>
  );

  // ── Footer ────────────────────────────────────────────────────────────────

  const getFooter = () => {
    if (step === 'select') {
      return <Button variant="outline" onClick={handleClose}>Zavřít</Button>;
    }
    if (step === 'preview') {
      return (
        <>
          <Button variant="outline" onClick={() => { setFiles([]); setStep('select'); }}>
            Zpět
          </Button>
          {(totalTrades > 0 || totalDividends > 0) && (
            <Button variant="primary" onClick={handleImport}>
              Importovat {totalTrades} obchodů
            </Button>
          )}
        </>
      );
    }
    return <Button variant="primary" onClick={handleClose}>Hotovo</Button>;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import CSV"
      size="lg"
      footer={getFooter()}
    >
      {step === 'select' && renderSelectStep()}
      {step === 'preview' && renderPreviewStep()}
      {step === 'done' && renderDoneStep()}
    </Modal>
  );
};
