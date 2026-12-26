import React, { useEffect, useState } from 'react';
import { Cake, Check, Loader2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  clearBirthdayPromptSnooze,
  hasUserBirthdayDate,
  markBirthdayCompletedLocally,
  snoozeBirthdayPrompt,
  validateBirthDate,
} from '../../lib/birthdays';
import { BirthdayVisibility } from '../../types';
import { BirthdatePickerField } from '../common/BirthdatePickerField';

interface BirthdayPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** True when opened voluntarily from Profile/Settings vs automatic reminder prompt */
  isManualEdit?: boolean;
}

export function BirthdayPromptModal({
  isOpen,
  onClose,
  isManualEdit = false,
}: BirthdayPromptModalProps) {
  const { currentUser, updateVaultSettings } = useApp();

  const [date, setDate] = useState('');
  const [visibility, setVisibility] = useState<BirthdayVisibility>('friends');
  const [showYear, setShowYear] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    const existing = currentUser.vault_settings?.birthday;
    setDate(existing?.date || '');
    setVisibility(existing?.visibility || 'friends');
    setShowYear(Boolean(existing?.showYear));
    setSavedBanner(false);
    setErrorMsg('');
  }, [isOpen, currentUser]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (!isManualEdit && currentUser) {
          snoozeBirthdayPrompt(currentUser.id);
        }
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentUser, isManualEdit, isOpen, onClose]);

  const alreadyHasBirthday = hasUserBirthdayDate(currentUser);
  const suppressAutoPrompt = !isManualEdit && !saving && !savedBanner && alreadyHasBirthday;

  useEffect(() => {
    if (isOpen && suppressAutoPrompt) {
      onClose();
    }
  }, [isOpen, onClose, suppressAutoPrompt]);

  if (!isOpen || !currentUser || suppressAutoPrompt) return null;

  const validation = date ? validateBirthDate(date) : null;
  const canSubmit = Boolean(date && validation?.ok && !saving);

  const handleDismiss = () => {
    if (!isManualEdit) {
      snoozeBirthdayPrompt(currentUser.id);
    }
    onClose();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateBirthDate(date);
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await updateVaultSettings({
        birthday: {
          date,
          visibility,
          showYear,
          updatedAt: new Date().toISOString(),
        },
      });
      clearBirthdayPromptSnooze(currentUser.id);
      markBirthdayCompletedLocally(currentUser.id, date);
      setSavedBanner(true);
      window.setTimeout(() => {
        onClose();
      }, 850);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not save your birthday. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={handleDismiss}
      className="fixed inset-0 z-[72] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="birthday-prompt-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl overflow-hidden max-h-[92dvh] overflow-y-auto"
      >
        {/* Subtle ambient celebration glow */}
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-64 h-40 rounded-full bg-gradient-to-r from-amber-500/20 via-fuchsia-500/25 to-violet-500/20 blur-3xl" />

        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close birthday prompt"
          className="absolute top-4 right-4 z-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Custom Birthday Cake Crest */}
        <div className="relative flex flex-col items-center text-center pt-1 pb-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400/20 via-fuchsia-500/20 to-violet-600/25 border border-amber-300/35 flex items-center justify-center shadow-lg shadow-fuchsia-950/30 mb-3.5">
            <svg
              viewBox="0 0 48 48"
              className="w-9 h-9"
              fill="none"
              aria-hidden="true"
            >
              {/* Candle flame */}
              <path
                d="M24 6C24 6 27.5 10.2 27.5 12.6C27.5 14.5 25.9 16 24 16C22.1 16 20.5 14.5 20.5 12.6C20.5 10.2 24 6 24 6Z"
                fill="#FCD34D"
              />
              {/* Candle body */}
              <rect x="22" y="16" width="4" height="7" rx="1.5" fill="#F472B6" />
              {/* Cake top frosting */}
              <path
                d="M10 26C10 23.8 11.8 22 14 22H34C36.2 22 38 23.8 38 26V29C36.2 29 35.5 30.8 33.8 30.8C32 30.8 31.3 29 29.5 29C27.7 29 27 30.8 25.2 30.8C23.4 30.8 22.8 29 21 29C19.2 29 18.5 30.8 16.7 30.8C15 30.8 14.2 29 12.5 29C11.2 29 10.5 29.5 10 30V26Z"
                fill="#F9A8D4"
              />
              {/* Cake base */}
              <path
                d="M10 29.5C11.2 29 12 29 12.5 29C14.2 29 15 30.8 16.7 30.8C18.5 30.8 19.2 29 21 29C22.8 29 23.4 30.8 25.2 30.8C27 30.8 27.7 29 29.5 29C31.3 29 32 30.8 33.8 30.8C35.5 30.8 36.2 29 38 29V37C38 39.2 36.2 41 34 41H14C11.8 41 10 39.2 10 37V29.5Z"
                fill="#7C3AED"
              />
              {/* Plate line */}
              <rect x="7" y="40.5" width="34" height="2.5" rx="1.25" fill="#E9D5FF" opacity="0.65" />
            </svg>
          </div>

          <h2
            id="birthday-prompt-title"
            className="text-xl font-extrabold text-white tracking-tight text-balance"
          >
            {isManualEdit ? 'Update your birthday' : "When's your birthday?"}
          </h2>
          <p className="text-xs text-zinc-400 mt-1.5 max-w-xs leading-relaxed">
            Unlock your Zodiac badge, birthday countdowns, and celebrations with your circle on Tashaan.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <BirthdatePickerField
            value={date}
            onChange={setDate}
            visibility={visibility}
            onVisibilityChange={setVisibility}
            showYear={showYear}
            onShowYearChange={setShowYear}
          />

          {errorMsg && (
            <div className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
              {errorMsg}
            </div>
          )}

          <div className="space-y-2 pt-1">
            <button
              type="submit"
              disabled={!canSubmit || savedBanner}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:brightness-110 disabled:opacity-40 text-sm font-bold text-white flex items-center justify-center gap-2 shadow-lg shadow-fuchsia-950/35 active:scale-[0.99] transition-all"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : savedBanner ? (
                <Check className="w-4 h-4" />
              ) : (
                <Cake className="w-4 h-4" />
              )}
              <span>
                {savedBanner
                  ? 'Birthday Saved!'
                  : saving
                  ? 'Saving...'
                  : 'Save Birthday'}
              </span>
            </button>

            {!isManualEdit && (
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full min-h-[42px] px-4 py-2 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-zinc-300 transition-colors"
              >
                Remind me later
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
