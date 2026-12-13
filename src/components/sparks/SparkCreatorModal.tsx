import React, { useState } from 'react';
import { Flame, ImagePlus, Loader2, MapPin, Music2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { MusicTrack } from '../../types';
import { MusicPickerModal } from '../chat/MusicPickerModal';

interface SparkCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SparkCreatorModal({ isOpen, onClose }: SparkCreatorModalProps) {
  const { createSpark, setActiveTab } = useApp();
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [musicTrack, setMusicTrack] = useState<MusicTrack | null>(null);
  const [musicModalOpen, setMusicModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageToCloudinary(file);
      setImageUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl || submitting) return;
    setSubmitting(true);
    try {
      await createSpark({ imageUrl, caption, location, musicTrack });
      setImageUrl('');
      setCaption('');
      setLocation('');
      setMusicTrack(null);
      setActiveTab('sparks');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-3xl p-5 space-y-4 max-h-[90dvh] overflow-y-auto shadow-2xl"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Flame className="w-4 h-4 text-fuchsia-400" />
            <span>Create Spark Post</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <label className="block cursor-pointer rounded-2xl border border-dashed border-white/20 hover:border-fuchsia-400/60 bg-[#0c0e14] overflow-hidden aspect-[4/5] flex items-center justify-center relative">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt="Spark upload"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="text-center space-y-2 p-6">
              {uploading ? (
                <Loader2 className="w-8 h-8 animate-spin text-fuchsia-400 mx-auto" />
              ) : (
                <ImagePlus className="w-8 h-8 text-fuchsia-400 mx-auto" />
              )}
              <div className="text-xs font-semibold text-zinc-300">
                {uploading ? 'Compressing & uploading...' : 'Tap to upload photo to Cloudinary'}
              </div>
            </div>
          )}
          <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
        </label>

        <textarea
          rows={2}
          value={caption}
          onChange={(e) => setCaption(e.target.value.slice(0, 220))}
          placeholder="Write a caption..."
          className="w-full px-4 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
        />

        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setMusicModalOpen(true)}
            className="px-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 truncate"
          >
            <Music2 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
            <span className="truncate">{musicTrack ? musicTrack.title : 'Add Music'}</span>
          </button>
        </div>

        <button
          type="submit"
          disabled={!imageUrl || submitting}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Publish Spark</span>
        </button>
      </form>

      <MusicPickerModal
        isOpen={musicModalOpen}
        onClose={() => setMusicModalOpen(false)}
        onSelect={(t) => setMusicTrack(t)}
        selectedTrackId={musicTrack?.id}
      />
    </div>
  );
}
