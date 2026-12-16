import React, { useRef, useState } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { uploadLocalMedia, type UploadedMediaAsset } from '../lib/mediaService';

interface MediaUploadZoneProps {
  ownerId: string;
  compact?: boolean;
  onUploaded: (asset: UploadedMediaAsset) => void;
}

export const MediaUploadZone: React.FC<MediaUploadZoneProps> = ({
  ownerId,
  compact = false,
  onUploaded,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const asset = await uploadLocalMedia(file, ownerId);
      onUploaded(asset);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => void handleFile(e.target.files?.[0])}
        className="hidden"
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`rounded-xl border border-dashed transition-colors cursor-pointer flex items-center justify-center gap-3 text-center ${
          compact ? 'px-4 py-3.5' : 'px-5 py-5'
        } ${
          dragging
            ? 'border-emerald-700 dark:border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30'
            : 'border-zinc-300 dark:border-zinc-700 bg-[#FAF9F6] dark:bg-zinc-950 hover:border-zinc-500 dark:hover:border-zinc-500'
        }`}
      >
        {uploading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
              Preparing and uploading...
            </span>
          </>
        ) : (
          <>
            <Upload className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
            <div className="text-left">
              <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                Upload picture or GIF from your device
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Drag and drop or click to browse · PNG, JPG, WebP, animated GIF
              </div>
            </div>
          </>
        )}
      </div>

      {error && (
        <p className="mt-2 text-xs text-red-600 dark:text-red-400 leading-relaxed">{error}</p>
      )}
    </div>
  );
};
