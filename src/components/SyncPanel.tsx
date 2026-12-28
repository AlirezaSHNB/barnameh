import React, { useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Cloud,
  Copy,
  Download,
  QrCode,
  RefreshCw,
  Share2,
  Smartphone,
  Upload,
} from 'lucide-react';
import type { RoutineStore } from '../store/useRoutineStore';
import {
  decodeSyncCode,
  driveSyncPull,
  driveSyncPush,
  encodeCompactQrCode,
  encodeSyncCode,
  getGoogleClientId,
  mergeStates,
  requestGoogleDriveToken,
  saveGoogleClientId,
} from '../engine/sync';
import { fmtNum } from '../i18n';

interface SyncPanelProps {
  store: RoutineStore;
}

export const SyncPanel: React.FC<SyncPanelProps> = ({ store }) => {
  const { state } = store;
  const lang = state.settings.language ?? 'fa';
  const isEn = lang === 'en';

  const [tab, setTab] = useState<'code' | 'drive'>('code');

  // Sync Code & QR state
  const [generatedCode, setGeneratedCode] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [incomingCode, setIncomingCode] = useState('');
  const [codeStatus, setCodeStatus] = useState<{ ok: boolean; text: string } | null>(null);

  // Google Drive AppData Sync state
  const [clientId, setClientId] = useState(() => getGoogleClientId());
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [driveStatus, setDriveStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [showSetup, setShowSetup] = useState(false);

  const handleGenerate = () => {
    const code = encodeSyncCode(state);
    setGeneratedCode(code);
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setCodeStatus({
      ok: true,
      text: isEn
        ? 'Sync code generated and copied! Paste or send it to your other device.'
        : 'کد همگام‌سازی ساخته و کپی شد! آن را به دستگاه دیگر بفرست و آنجا پیست کن.',
    });
  };

  const handleGenerateQr = async () => {
    try {
      const compact = encodeCompactQrCode(state);
      const url = await QRCode.toDataURL(compact, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'L',
      });
      setQrDataUrl(url);
      setCodeStatus({
        ok: true,
        text: isEn
          ? 'Compact QR generated (settings + last 14 days). Scan on your other device!'
          : 'کد QR ساخته شد (تنظیمات + ۱۴ روز اخیر). با دوربین دستگاه دیگر اسکن کن!',
      });
    } catch {
      setCodeStatus({
        ok: false,
        text: isEn
          ? 'Data is too large for a single QR; use Copy/Share Sync Code instead.'
          : 'حجم داده برای QR زیاد است؛ از دکمه کپی یا ارسال کد استفاده کن.',
      });
    }
  };

  const handleNativeShare = async () => {
    const code = generatedCode || encodeSyncCode(state);
    setGeneratedCode(code);
    if (navigator.share) {
      try {
        await navigator.share({
          title: isEn ? 'Barnameh Sync Code' : 'کد همگام‌سازی برنامه',
          text: code,
        });
        return;
      } catch {
        // User cancelled
      }
    }
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleMergeCode = () => {
    try {
      const remote = decodeSyncCode(incomingCode);
      const merged = mergeStates(state, remote);
      store.importState(merged);
      setIncomingCode('');
      setCodeStatus({
        ok: true,
        text: isEn
          ? `Merged successfully! (${Object.keys(merged.dayLogs).length} logged days, ${merged.measurements.length} weights)`
          : `ادغام هوشمند با موفقیت انجام شد! (${fmtNum(Object.keys(merged.dayLogs).length, lang)} روز ثبت‌شده، ${fmtNum(merged.measurements.length, lang)} وزن)`,
      });
    } catch (err) {
      setCodeStatus({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : isEn
            ? 'Invalid sync code.'
            : 'کد همگام‌سازی معتبر نیست.',
      });
    }
  };

  const ensureDriveToken = async (): Promise<string> => {
    if (driveToken) return driveToken;
    saveGoogleClientId(clientId);
    const token = await requestGoogleDriveToken(clientId);
    setDriveToken(token);
    return token;
  };

  const handleDriveSyncBothWays = async () => {
    setBusy(true);
    setDriveStatus(null);
    try {
      const token = await ensureDriveToken();
      const remote = await driveSyncPull(token);
      const finalState = remote ? mergeStates(state, remote) : state;
      if (remote) store.importState(finalState);
      await driveSyncPush(token, finalState);
      setDriveStatus({
        ok: true,
        text: isEn
          ? 'Synced & merged with your private Google Drive AppData!'
          : 'با فضای خصوصی Google Drive خودت همگام‌سازی و ادغام شد!',
      });
    } catch (err) {
      setDriveStatus({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : isEn
            ? 'Google Drive sync failed.'
            : 'خطا در همگام‌سازی Google Drive.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDrivePullOnly = async () => {
    setBusy(true);
    setDriveStatus(null);
    try {
      const token = await ensureDriveToken();
      const remote = await driveSyncPull(token);
      if (!remote) {
        setDriveStatus({
          ok: false,
          text: isEn
            ? 'No sync file found in your Google Drive yet. Tap Sync Now first.'
            : 'هنوز فایلی روی Google Drive تو ذخیره نشده؛ اول «همگام‌سازی دوطرفه» را بزن.',
        });
      } else {
        const merged = mergeStates(state, remote);
        store.importState(merged);
        setDriveStatus({
          ok: true,
          text: isEn
            ? 'Pulled & smart-merged from Google Drive!'
            : 'داده‌ها از Google Drive دریافت و ادغام هوشمند شدند!',
        });
      }
    } catch (err) {
      setDriveStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="theme-card p-4 sm:p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
            <RefreshCw className="w-4 h-4 text-brand-primary shrink-0" />
            <span>
              {isEn ? 'Cross-Device Sync (Zero Server)' : 'همگام‌سازی بین دستگاه‌ها (بدون سرور)'}
            </span>
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {isEn
              ? 'Smart-merge keeps logs from both devices without overwriting newer days.'
              : 'ادغام هوشمند داده‌های هر دو دستگاه را بدون حذف روزهای جدید ترکیب می‌کند.'}
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl theme-subtle">
        <button
          type="button"
          onClick={() => setTab('code')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-bold transition ${
            tab === 'code'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{isEn ? 'Sync Code' : 'کد همگام‌سازی'}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('drive')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-bold transition ${
            tab === 'drive'
              ? 'bg-brand-primary text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Cloud className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{isEn ? 'Google Drive' : 'گوگل درایو'}</span>
        </button>
      </div>

      {tab === 'code' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              className="flex-1 min-w-[140px] flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-brand-primary text-white font-bold hover:opacity-90"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{isEn ? (copied ? 'Copied!' : 'Generate & Copy Code') : copied ? 'کپی شد!' : 'ساخت و کپی کد'}</span>
            </button>
            <button
              type="button"
              onClick={handleGenerateQr}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl theme-subtle font-semibold"
              title="QR Code"
            >
              <QrCode className="w-4 h-4 text-brand-primary" />
              <span>QR</span>
            </button>
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl theme-subtle font-semibold"
            >
              <Share2 className="w-4 h-4 text-brand-primary" />
              <span>{isEn ? 'Share' : 'ارسال'}</span>
            </button>
          </div>

          {qrDataUrl && (
            <div className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-white border border-slate-200">
              <img src={qrDataUrl} alt="Barnameh Sync QR" className="w-48 h-48 rounded-lg" />
              <p className="text-[10px] text-slate-500 text-center">
                {isEn
                  ? 'Scan with your phone camera to copy the BARNAMEH1 code, then paste below.'
                  : 'با دوربین گوشی اسکن کن تا کد کپی شود، سپس در دستگاه دوم پیست کن.'}
              </p>
            </div>
          )}

          {generatedCode && (
            <textarea
              readOnly
              rows={2}
              dir="ltr"
              value={generatedCode}
              className="w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 p-2.5 text-[10px] font-mono text-slate-500"
            />
          )}

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="font-semibold text-slate-600 dark:text-slate-300 block">
              {isEn ? 'Paste Sync Code from another device:' : 'کد همگام‌سازی دستگاه دیگر را اینجا پیست کن:'}
            </span>
            <textarea
              rows={2}
              dir="ltr"
              value={incomingCode}
              onChange={(e) => setIncomingCode(e.target.value)}
              placeholder="BARNAMEH1:..."
              className="w-full rounded-2xl theme-subtle border border-slate-200/70 dark:border-slate-700 p-2.5 text-xs font-mono"
            />
            <button
              type="button"
              disabled={!incomingCode.trim()}
              onClick={handleMergeCode}
              className="w-full py-2.5 rounded-2xl bg-emerald-600 text-white font-bold disabled:opacity-40 hover:bg-emerald-700 transition"
            >
              {isEn ? 'Smart-Merge Into This Device' : 'ادغام هوشمند در این دستگاه'}
            </button>
          </div>

          {codeStatus && (
            <p className={codeStatus.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
              {codeStatus.text}
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {isEn
              ? 'Stores one private file (barnameh-sync.json) inside your own hidden Google Drive AppData folder. Zero external servers ever touch your data.'
              : 'فقط یک فایل خصوصی (barnameh-sync.json) داخل پوشه مخفی AppData گوگل‌درایو خودت ذخیره می‌شود؛ هیچ سروری به داده‌های تو دسترسی ندارد.'}
          </p>

          <label className="block space-y-1">
            <span className="text-[11px] text-slate-500">
              {isEn ? 'Google OAuth Client ID (free)' : 'شناسه Google OAuth Client ID (رایگان)'}
            </span>
            <input
              type="text"
              dir="ltr"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                saveGoogleClientId(e.target.value);
              }}
              placeholder="1234567890-xxxx.apps.googleusercontent.com"
              className="w-full rounded-xl theme-subtle border border-slate-200/70 dark:border-slate-700 px-3 py-2 text-xs font-mono"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy || !clientId.trim()}
              onClick={handleDriveSyncBothWays}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-brand-primary text-white font-bold disabled:opacity-40"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{busy ? '...' : isEn ? 'Sync Now' : 'همگام‌سازی دوطرفه'}</span>
            </button>
            <button
              type="button"
              disabled={busy || !clientId.trim()}
              onClick={handleDrivePullOnly}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-2xl theme-subtle font-semibold disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5 text-brand-primary" />
              <span>{isEn ? 'Pull & Merge' : 'دریافت از درایو'}</span>
            </button>
          </div>

          {driveStatus && (
            <p className={driveStatus.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
              {driveStatus.text}
            </p>
          )}

          <button
            type="button"
            onClick={() => setShowSetup((v) => !v)}
            className="text-[11px] font-semibold text-brand-primary hover:underline"
          >
            {showSetup
              ? isEn
                ? 'Hide setup steps'
                : 'بستن راهنمای ساخت Client ID'
              : isEn
              ? 'How to get a free Google Client ID (2 min)?'
              : 'چطور یک Google Client ID رایگان بسازم؟ (۲ دقیقه)'}
          </button>

          {showSetup && (
            <ol className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1 list-decimal list-inside theme-subtle rounded-2xl p-3 leading-relaxed">
              {isEn ? (
                <>
                  <li>Open Google Cloud Console → Create a free project → Enable "Google Drive API".</li>
                  <li>Go to OAuth Consent Screen (External) and add your Gmail as a test user.</li>
                  <li>Create Credentials → OAuth Client ID (Web application) and add your app URL (e.g. https://alirezashnb.github.io) to Authorized JavaScript origins.</li>
                  <li>Paste the Client ID above once — it stays saved on your device!</li>
                </>
              ) : (
                <>
                  <li>وارد Google Cloud Console شو، یک پروژه رایگان بساز و «Google Drive API» را فعال کن.</li>
                  <li>در OAuth Consent Screen ایمیل خودت را به‌عنوان Test User اضافه کن.</li>
                  <li>در Credentials یک OAuth Client ID از نوع Web بساز و آدرس اپ (مثلاً https://alirezashnb.github.io) را در Authorized JavaScript origins وارد کن.</li>
                  <li>شناسه ساخته‌شده را بالا پیست کن — فقط یک‌بار لازم است!</li>
                </>
              )}
            </ol>
          )}
        </div>
      )}
    </div>
  );
};
