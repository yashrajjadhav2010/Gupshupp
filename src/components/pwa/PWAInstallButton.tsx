import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'rail' | 'card' | 'icon' | 'menu';
  onAction?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'rail',
  onAction,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = () => {
    onAction?.();
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={handleClick}
          title={isIOS ? 'Install Tashaan on iOS' : 'Install Tashaan App'}
          aria-label={isIOS ? 'Install Tashaan on iOS' : 'Install Tashaan App'}
          className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/30 text-fuchsia-300 hover:bg-fuchsia-500/25 active:scale-95 transition-all"
        >
          <Download className="w-4 h-4" />
        </button>
      ) : variant === 'menu' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-500/15 transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <Download className="w-4 h-4 text-fuchsia-400 shrink-0" />
            <span>{isIOS ? 'Install on iOS' : 'Install Tashaan App'}</span>
          </span>
        </button>
      ) : variant === 'card' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full rounded-2xl bg-gradient-to-r from-violet-600/20 via-fuchsia-600/15 to-pink-600/20 hover:from-violet-600/30 hover:to-pink-600/30 border border-fuchsia-500/30 p-4 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shrink-0 shadow-lg shadow-fuchsia-900/30">
              <Smartphone className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">Install Tashaan App</div>
              <div className="text-xs text-zinc-300 truncate">
                {isIOS
                  ? 'Add to your iPhone or iPad Home Screen for full-screen mode'
                  : 'Get instant launch from your home screen & offline support'}
              </div>
            </div>
          </div>
          <span className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-xs font-bold text-white whitespace-nowrap shrink-0 flex items-center gap-1.5 shadow-sm">
            <Download className="w-3.5 h-3.5" />
            <span>{isIOS ? 'How to' : 'Install'}</span>
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          title={isIOS ? 'Install Tashaan on iOS' : 'Install Tashaan App'}
          className="w-full flex items-center justify-center lg:justify-between gap-2 px-3 py-2.5 rounded-xl bg-fuchsia-500/12 hover:bg-fuchsia-500/22 border border-fuchsia-500/30 text-xs font-semibold text-fuchsia-200 transition-colors whitespace-nowrap"
        >
          <span className="flex items-center gap-2">
            <Download className="w-4 h-4 text-fuchsia-400 shrink-0" />
            <span className="hidden lg:inline">
              {isIOS ? 'Install on iOS' : 'Install App'}
            </span>
          </span>
          <span className="hidden lg:inline text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-fuchsia-500/20 text-fuchsia-300">
            PWA
          </span>
        </button>
      )}

      {showIOSGuide && (
        <div
          onClick={() => setShowIOSGuide(false)}
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
                  alt="Tashaan"
                  className="w-9 h-9 object-contain drop-shadow-[0_2px_8px_rgba(217,70,239,0.28)] shrink-0"
                />
                <div>
                  <h3 className="text-sm font-extrabold text-white">Install on iPhone / iPad</h3>
                  <p className="text-[11px] text-zinc-400">Run Tashaan as a standalone app</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install guide"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs text-zinc-200">
              <li className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="w-5 h-5 rounded-full bg-violet-600 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span className="leading-relaxed">
                  Tap the <strong className="text-white inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 text-sky-400 inline" /></strong> button in Safari&apos;s toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="w-5 h-5 rounded-full bg-fuchsia-600 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span className="leading-relaxed">
                  Scroll down and tap <strong className="text-white inline-flex items-center gap-1">Add to Home Screen <PlusSquare className="w-3.5 h-3.5 text-fuchsia-400 inline" /></strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold hover:opacity-95 active:scale-[0.99] transition-all"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
