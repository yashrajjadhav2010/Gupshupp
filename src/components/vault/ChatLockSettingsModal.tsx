import React, { useState } from 'react';
import { AlertTriangle, Fingerprint, KeyRound, Lock, Shield, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isBiometricsSupported, registerPasskeyBiometric } from '../../services/biometricService';

interface ChatLockSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSetPin: () => void;
}

export function ChatLockSettingsModal({
  isOpen,
  onClose,
  onOpenSetPin,
}: ChatLockSettingsModalProps) {
  const { currentUser, updateVaultSettings, unlockAllChats } = useApp();
  const [bioMsg, setBioMsg] = useState('');

  if (!isOpen || !currentUser) return null;

  const settings = currentUser.vault_settings || {
    hideLockedChats: true,
    autoLockMinutes: 5,
    maskNotifications: true,
    biometricsEnabled: false,
  };

  const handleToggleBiometrics = async () => {
    setBioMsg('');
    if (settings.biometricsEnabled) {
      await updateVaultSettings({ biometricsEnabled: false, biometricCredentialId: undefined });
      return;
    }
    try {
      const credId = await registerPasskeyBiometric(
        currentUser.id,
        currentUser.handle,
        currentUser.display_name
      );
      await updateVaultSettings({ biometricsEnabled: true, biometricCredentialId: credId });
      setBioMsg('Passkey registered for this device!');
    } catch (err: any) {
      setBioMsg(err?.message || 'Could not register passkey');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-4 shadow-2xl max-h-[86dvh] overflow-y-auto"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Shield className="w-4 h-4 text-amber-400" />
            <span>Secret Vault Settings</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close vault settings"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          {/* Hide Locked Chats */}
          <label className="min-h-[56px] flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-white">Hide Locked Chats</div>
              <div className="text-[11px] text-zinc-400">
                Completely vanish locked chats from the main list
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.hideLockedChats}
              onChange={(e) => updateVaultSettings({ hideLockedChats: e.target.checked })}
              className="accent-amber-400 w-4 h-4 shrink-0"
            />
          </label>

          {/* Mask Notifications */}
          <label className="min-h-[56px] flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-white">Mask Notifications</div>
              <div className="text-[11px] text-zinc-400">
                Hide sender name & message text in alerts
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.maskNotifications}
              onChange={(e) => updateVaultSettings({ maskNotifications: e.target.checked })}
              className="accent-amber-400 w-4 h-4 shrink-0"
            />
          </label>

          {/* Auto-Lock Timer */}
          <div className="p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 space-y-2">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>Auto-Lock Timer</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {([0, 1, 5, 15, -1] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateVaultSettings({ autoLockMinutes: m })}
                  className={`min-h-[38px] py-1.5 rounded-xl text-[11px] font-semibold active:scale-95 transition-all ${
                    settings.autoLockMinutes === m
                      ? 'bg-amber-400 text-zinc-950 font-bold'
                      : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {m === 0 ? 'Immed.' : m === -1 ? 'Never' : `${m}m`}
                </button>
              ))}
            </div>
          </div>

          {/* Hardware Passkey / Biometrics */}
          {isBiometricsSupported() && (
            <div className="p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Fingerprint className="w-4 h-4 text-violet-400" />
                  <span>Face ID / Touch ID / Passkey</span>
                </div>
                <div className="text-[11px] text-zinc-400">
                  Use hardware biometrics to unlock Vault
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleBiometrics}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 active:scale-95 transition-all ${
                  settings.biometricsEnabled
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-violet-600 text-white'
                }`}
              >
                {settings.biometricsEnabled ? 'Enabled' : 'Enable'}
              </button>
            </div>
          )}

          {bioMsg && <div className="text-xs text-emerald-400 px-1">{bioMsg}</div>}

          {/* Change PIN */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSetPin();
            }}
            className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-white/5 hover:bg-white/10 active:scale-[0.99] border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-2 transition-all"
          >
            <KeyRound className="w-4 h-4 text-fuchsia-400" />
            <span>{currentUser.vault_pin_hash ? 'Change Vault PIN' : 'Set Custom Vault PIN'}</span>
          </button>

          {/* Emergency Unlock All */}
          <button
            type="button"
            onClick={async () => {
              await unlockAllChats();
              onClose();
            }}
            className="w-full min-h-[46px] py-3 px-4 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 active:scale-[0.99] border border-rose-500/25 text-xs font-bold text-rose-400 flex items-center justify-center gap-2 transition-all"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Emergency Unlock All Chats</span>
          </button>
        </div>
      </div>
    </div>
  );
}
