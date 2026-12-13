import React, { useState } from 'react';
import { Delete, Fingerprint, Lock, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isBiometricsSupported, verifyPasskeyBiometric } from '../../services/biometricService';
import { verifyPinOrSecretCode } from '../../services/vaultCrypto';

interface PinPadModalProps {
  isOpen: boolean;
  mode: 'unlock' | 'set_pin';
  onClose: () => void;
  onSuccess: () => void;
}

export function PinPadModal({ isOpen, mode, onClose, onSuccess }: PinPadModalProps) {
  const { currentUser, setVaultPin, setVaultUnlocked } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isOpen || !currentUser) return null;

  const handleDigit = async (d: string) => {
    if (pin.length >= 6 || busy) return;
    const next = pin + d;
    setPin(next);
    setError('');

    if (next.length === 4 && mode === 'unlock') {
      const ok = await verifyPinOrSecretCode(next, currentUser.vault_pin_hash);
      if (ok) {
        setVaultUnlocked(true);
        setPin('');
        onSuccess();
      } else {
        setError('Incorrect PIN (default is 1234 if unset)');
        setTimeout(() => setPin(''), 450);
      }
    }
  };

  const handleSetPinSubmit = async () => {
    if (pin.length < 4 || busy) {
      setError('Enter at least 4 digits');
      return;
    }
    setBusy(true);
    try {
      await setVaultPin(pin);
      setPin('');
      onSuccess();
    } finally {
      setBusy(false);
    }
  };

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

  return (
    <div
      onClick={() => {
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
          {mode === 'set_pin'
            ? 'Choose a 4–6 digit PIN for your locked chats.'
            : currentUser.vault_pin_hash
            ? 'Enter your 4-digit Vault PIN.'
            : 'Enter Vault PIN (default: 1234).'}
        </p>

        {/* PIN Dots */}
        <div className="flex items-center justify-center gap-3 py-1">
          {[0, 1, 2, 3, ...(mode === 'set_pin' ? [4, 5] : [])].map((idx) => (
            <span
              key={idx}
              className={`w-3.5 h-3.5 rounded-full border transition-all ${
                idx < pin.length
                  ? 'bg-fuchsia-400 border-fuchsia-300 scale-110'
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
            onClick={() => handleDigit('0')}
            className="h-14 sm:h-12 rounded-2xl bg-[#0c0e14] hover:bg-white/10 active:scale-95 border border-white/10 text-xl sm:text-lg font-bold text-white font-mono-num transition-all"
          >
            0
          </button>

          <button
            type="button"
            onClick={() => setPin((p) => p.slice(0, -1))}
            aria-label="Delete digit"
            className="h-14 sm:h-12 rounded-2xl bg-[#0c0e14] hover:bg-white/10 active:scale-95 border border-white/10 text-zinc-300 flex items-center justify-center transition-all"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        {mode === 'set_pin' && (
          <button
            type="button"
            disabled={pin.length < 4 || busy}
            onClick={handleSetPinSubmit}
            className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold active:scale-[0.99] transition-all"
          >
            Save Vault PIN
          </button>
        )}
      </div>
    </div>
  );
}
