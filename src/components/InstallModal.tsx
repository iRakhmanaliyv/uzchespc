import React from 'react';
import { CheckCircle2, Download, Monitor, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface InstallModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  onTriggerNativeInstall: () => Promise<boolean>;
}

export const InstallModal: React.FC<InstallModalProps> = ({
  open,
  onClose,
  isInstallable,
  isInstalled,
  onTriggerNativeInstall,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="bg-[#12243F] px-6 py-5 flex items-center justify-between">
          <BrandLogo variant="light" compact />
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              UZChess ilovasini PC ga oʻrnatish
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Ilovani kompyuteringizga alohida dastur (Windows / macOS / Linux) sifatida oʻrnating — oflayn rejimda ham ishlaydi va ish stolingizda alohida oyna boʻlib ochiladi.
            </p>
          </div>

          {isInstalled ? (
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
                UZChess allaqachon alohida ilova rejimida ishlamoqda.
              </span>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={async () => {
                const ok = await onTriggerNativeInstall();
                if (ok) onClose();
              }}
              className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white font-semibold py-3 px-5 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Hoziroq PC ga oʻrnatish
            </button>
          ) : (
            <div className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 text-sm text-slate-700 dark:text-slate-200">
              <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                <Monitor className="w-4 h-4 text-[#1976E8]" />
                <span>Chrome / Edge orqali oʻrnatish:</span>
              </div>
              <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-slate-300">
                <li>Yuqori oʻng burchakdagi manzil satrida <strong>Oʻrnatish (Install)</strong> belgisini bosing.</li>
                <li>Yoki brauzer menyusi (⋮) → <strong>Saqlash va ulashish</strong> → <strong>Ilova sifatida oʻrnatish</strong> ni tanlang.</li>
                <li>&quot;Oʻrnatish&quot; tugmasini tasdiqlang — UZChess ish stolida paydo boʻladi.</li>
              </ol>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Yopish
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
