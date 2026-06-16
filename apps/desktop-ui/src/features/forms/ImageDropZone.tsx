import { useState, useRef, useCallback } from 'react';
import { X, Upload } from 'lucide-react';

const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const ACCEPTED_EXT = '.jpg,.jpeg,.png';

interface Props {
  images: string[];
  onChange: (images: string[]) => void;
  maxFiles?: number;
  maxMB?: number;
  maxPx?: number;
}

export function ImageDropZone({ images, onChange, maxFiles = 5, maxMB = 5, maxPx = 4096 }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const validateFile = useCallback(async (file: File): Promise<string | null> => {
    if (!ACCEPTED_TYPES.includes(file.type))
      return `${file.name}: only JPG and PNG files are accepted.`;
    if (file.size > maxMB * 1024 * 1024)
      return `${file.name}: file exceeds ${maxMB} MB limit.`;

    const objectUrl = URL.createObjectURL(file);
    try {
      const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = reject;
        img.src = objectUrl;
      });
      if (dims.w > maxPx || dims.h > maxPx)
        return `${file.name}: resolution ${dims.w}×${dims.h} exceeds ${maxPx}px limit.`;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
    return null;
  }, [maxMB, maxPx]);

  const processFiles = useCallback(async (files: File[]) => {
    setError('');
    const slots = maxFiles - images.length;
    if (slots <= 0) { setError(`Maximum ${maxFiles} images allowed.`); return; }

    const toAdd = files.slice(0, slots);
    const results: string[] = [];

    for (const file of toAdd) {
      const err = await validateFile(file);
      if (err) { setError(err); continue; }
      const b64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      results.push(b64);
    }

    if (results.length > 0) onChange([...images, ...results]);
  }, [images, maxFiles, onChange, validateFile]);

  function onDragOver(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }

  function onDragLeave(e: React.DragEvent) {
    e.stopPropagation();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null))
      setIsDragging(false);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    processFiles(Array.from(e.dataTransfer.files));
  }

  function removeImage(idx: number) {
    onChange(images.filter((_, i) => i !== idx));
  }

  const showEmptyZone = images.length === 0;

  return (
    <div className="px-4 py-3 space-y-2 border-t border-slate-700/40">
      {/* Drop zone */}
      <div
        role="button"
        tabIndex={0}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && inputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-lg cursor-pointer transition-colors select-none
          ${isDragging
            ? 'border-blue-500 bg-blue-500/10'
            : 'border-slate-700/70 hover:border-slate-600 bg-slate-900/20'
          }`}
      >
        {isDragging ? (
          <div className="flex flex-col items-center justify-center gap-2 py-6 pointer-events-none">
            <Upload size={26} className="text-blue-400" />
            <p className="text-sm font-medium text-blue-400">Drag &amp; drop files here</p>
            <p className="text-xs text-slate-500">JPG, PNG only</p>
          </div>
        ) : showEmptyZone ? (
          <div className="flex flex-col items-center justify-center py-5 gap-1.5 pointer-events-none">
            <Upload size={20} className="text-slate-600" />
            <p className="text-xs text-slate-500">Drop images here or click to browse</p>
            <p className="text-[10px] text-slate-600">JPG, PNG · max {maxMB} MB · max {maxPx}px</p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 p-2">
            {images.map((src, i) => (
              <div key={i} className="relative group shrink-0">
                <img
                  src={src}
                  alt={`attachment ${i + 1}`}
                  className="object-cover border rounded-lg w-14 h-14 border-slate-700/50"
                />
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-600 hover:bg-red-500 text-white rounded-full flex items-center justify-center transition-colors z-10"
                >
                  <X size={10} />
                </button>
              </div>
            ))}
            {images.length < maxFiles && (
              <div className="flex items-center justify-center transition-colors border-2 border-dashed rounded-lg w-14 h-14 border-slate-700 text-slate-600 hover:border-slate-500 hover:text-slate-500 shrink-0">
                <span className="text-xl leading-none">+</span>
              </div>
            )}
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_EXT}
          className="hidden"
          onChange={(e) => {
            processFiles(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
      </div>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
