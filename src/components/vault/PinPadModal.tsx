import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, Lock, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isBiometricsSupported, verifyPasskeyBiometric } from '../../services/biometricService';
import { verifyPinOrSecretCode } from '../../services/vaultCrypto';

interface PinPadModalProps {
  isOpen: boolean;
  mode: 'unlock' | 'set_pin';
  onClose: () => void;
  onSuccess: () => void;
  subtitleOverride?: string;
}

export function PinPadModal({
  isOpen,
  mode,
  onClose,
  onSuccess,
  subtitleOverride,
}: PinPadModalProps) {
  const { currentUser, setVaultPin, setVaultUnlocked } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  const clearResetTimer = useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  // Reset local state whenever modal opens/closes or mode changes
  useEffect(() => {
    clearResetTimer();
    setPin('');
    setError('');
    setBusy(false);
    return () => clearResetTimer();
  }, [isOpen, mode, clearResetTimer]);

  const schedulePinReset = useCallback(() => {
    clearResetTimer();
    resetTimerRef.current = window.setTimeout(() => {
      setPin('');
      resetTimerRef.current = null;
    }, 450);
  }, [clearResetTimer]);

  const attemptUnlock = useCallback(
    async (candidate: string, failIfInvalid: boolean) => {
      if (!currentUser || busy) return;
      setBusy(true);
      try {
        const ok = await verifyPinOrSecretCode(candidate, currentUser.vault_pin_hash);
        if (ok) {
          clearResetTimer();
          setVaultUnlocked(true);
          setPin('');
          setError('');
          onSuccess();
          return;
        }
        if (failIfInvalid) {
          setError(
            currentUser.vault_pin_hash
              ? 'Incorrect PIN. Please try again.'
              : 'Incorrect PIN (default is 1234 if unset).'
          );
          schedulePinReset();
        }
      } catch (err: any) {
        setError(err?.message || 'Could not verify PIN.');
      } finally {
        setBusy(false);
      }
    },
    [busy, clearResetTimer, currentUser, onSuccess, schedulePinReset, setVaultUnlocked]
  );

  const handleDigit = useCallback(
    async (d: string) => {
      if (!currentUser || pin.length >= 6 || busy) return;
      clearResetTimer();
      const next = pin + d;
      setPin(next);
      setError('');

      if (mode === 'unlock' && next.length >= 4) {
        // Auto-unlock as soon as a 4, 5, or 6 digit PIN matches;
        // only reject automatically once all 6 digits are entered (or if default PIN and 4 digits entered? No, user might press Unlock or 6 digits).
        await attemptUnlock(next, next.length === 6);
      }
    },
    [attemptUnlock, busy, clearResetTimer, currentUser, mode, pin]
  );

  const handleUnlockSubmit = useCallback(async () => {
    if (pin.length < 4 || busy) {
      setError('Enter at least 4 digits');
      return;
    }
    await attemptUnlock(pin, true);
  }, [attemptUnlock, busy, pin]);

  const handleSetPinSubmit = useCallback(async () => {
    if (pin.length < 4 || busy) {
      setError('Enter at least 4 digits');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await setVaultPin(pin);
      setVaultUnlocked(true);
      setPin('');
      onSuccess();
    } catch (err: any) {
      setError(err?.message || 'Could not save Vault PIN. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [busy, onSuccess, pin, setVaultPin, setVaultUnlocked]);

  // Support physical keyboard input while modal is open
  useEffect(() => {
    if (!isOpen || !currentUser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        clearResetTimer();
        setError('');
        setPin((p) => p.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (mode === 'set_pin') {
          handleSetPinSubmit();
        } else {
          handleUnlockSubmit();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    clearResetTimer,
    currentUser,
    handleDigit,
    handleSetPinSubmit,
    handleUnlockSubmit,
    isOpen,
    mode,
  ]);

  if (!isOpen || !currentUser) return null;

  const handleBiometricUnlock = async () => {
    setBusy(true);
    setError('');
    try {
      const ok = await verifyPasskeyBiometric(currentUser.vault_settings?.biometricCredentialId);
      if (ok) {
        setVaultUnlocked(true);
        setPin('');
        onSuccess();
      }
    } catch (err: any) {
      setError(err?.message || 'Biometric unlock failed');
    } finally {
      setBusy(false);
    }
  };

  const dotIndices =
    mode === 'set_pin' || currentUser.vault_pin_hash
      ? [0, 1, 2, 3, 4, 5]
      : [0, 1, 2, 3, 4, 5];

  return (
    <div
      onClick={() => {
        clearResetTimer();
        setPin('');
        setError('');
        onClose();
      }}
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xs bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6 space-y-5 shadow-2xl text-center"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <Lock className="w-4 h-4" />
            <span>{mode === 'set_pin' ? 'Set Secret Vault PIN' : 'Unlock Secret Vault'}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              clearResetTimer();
              setPin('');
              setError('');
              onClose();
            }}
            aria-label="Close PIN pad"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">
          {subtitleOverride
            ? subtitleOverride
            : mode === 'set_pin'
            ? 'Choose a 4–6 digit PIN for your locked chats.'
            : currentUser.vault_pin_hash
            ? 'Enter your 4–6 digit Vault PIN.'
            : 'Enter Vault PIN (default: 1234).'}
        </p>

        {/* PIN Dots */}
        <div className="flex items-center justify-center gap-3 py-1">
          {dotIndices.map((idx) => (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-full border transition-all ${
                idx < pin.length
                  ? 'bg-fuchsia-400 border-fuchsia-300 scale-110'
                  : idx >= 4 && !currentUser.vault_pin_hash && mode === 'unlock'
                  ? 'border-white/10 bg-transparent opacity-40'
                  : 'border-white/25 bg-transparent'
              }`}
            />
          ))}
        </div>

        {error && <div className="text-xs text-rose-400">{error}</div>}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={busy}
              onClick={() => handleDigit(d)}
              className="h-14 sm:h-12 rounded-2xl bg-[#0c0e14] hover:bg-white/10 active:scale-95 border border-white/10 text-xl sm:text-lg font-bold text-white font-mono-num transition-all"
            >
              {d}
            </button>
          ))}

          {mode === 'unlock' &&
          isBiometricsSupported() &&
          currentUser.vault_settings?.biometricsEnabled ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleBiometricUnlock}
              title="Unlock with Face ID / Touch ID / Windows Hello"
              aria-label="Unlock with biometrics"
              className="h-14 sm:h-12 rounded-2xl bg-violet-600/20 hover:bg-violet-600/35 active:scale-95 border border-violet-500/30 text-violet-200 flex items-center justify-center transition-all"
            >
              <Fingerprint className="w-5 h-5" />
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => handleDigit('0')}
            className="h-14 sm:h-12 rounded-2xl bg-[#0c0e14] hover:bg-white/10 active:scale-95 border border-white/10 text-xl sm:text-lg font-bold text-white font-mono-num transition-all"
          >
            0
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              clearResetTimer();
              setError('');
              setPin((p) => p.slice(0, -1));
            }}
            aria-label="Delete digit"
            className="h-14 sm:h-12 rounded-2xl bg-[#0c0e14] hover:bg-white/10 active:scale-95 border border-white/10 text-zinc-300 flex items-center justify-center transition-all"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {mode === 'set_pin' ? (
          <button
            type="button"
            disabled={pin.length < 4 || busy}
            onClick={handleSetPinSubmit}
            className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold active:scale-[0.99] transition-all"
          >
            {busy ? 'Saving PIN...' : 'Save Vault PIN'}
          </button>
        ) : (
          <button
            type="button"
            disabled={pin.length < 4 || busy}
            onClick={handleUnlockSubmit}
            className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold active:scale-[0.99] transition-all"
          >
            {busy ? 'Checking PIN...' : 'Unlock Vault'}
          </button>
        )}
      </div>
    </div>
  );
}
