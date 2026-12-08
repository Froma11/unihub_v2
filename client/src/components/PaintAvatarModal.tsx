import React, { useRef, useState, useEffect } from 'react';
import { X, Check, RotateCcw, Eraser, Paintbrush, Trash2, Pipette } from 'lucide-react';
import { BottomSheetModal } from './BottomSheetModal';

interface PaintAvatarModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveAvatar: (dataUrl: string) => void;
  initialAvatar?: string;
}

const PALETTE = [
  // Row 1: Grayscale, Naturals & Skin Tones
  '#000000', // Чорний
  '#334155', // Slate темний
  '#64748b', // Slate сірий
  '#94a3b8', // Світло-сірий
  '#ffffff', // Білий
  '#ffedd5', // Світла шкіра
  '#fed7aa', // Персиковий
  '#fbcfe8', // Ніжно-рожевий
  '#d97706', // Золотистий
  '#b45309', // Карамельний
  '#78350f', // Коричневий
  '#451a03', // Темно-шоколадний

  // Row 2: Spectrum & Vibrant Colors
  '#ef4444', // Червоний
  '#f97316', // Помаранчевий
  '#facc15', // Жовтий
  '#84cc16', // Салатовий
  '#10b981', // Смарагдовий (Brand green)
  '#06b6d4', // Бірюзовий
  '#3b82f6', // Синій
  '#6366f1', // Індиго
  '#8b5cf6', // Фіолетовий
  '#d946ef', // Фуксія
  '#ec4899', // Рожевий
];

const BRUSH_SIZES = [
  { label: 'Тонкий', size: 3 },
  { label: 'Середній', size: 8 },
  { label: 'Товстий', size: 16 },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.substring(0, 2), 16),
      g: parseInt(clean.substring(2, 4), 16),
      b: parseInt(clean.substring(4, 6), 16),
    };
  }
  return null;
}

export const PaintAvatarModal: React.FC<PaintAvatarModalProps> = ({
  isOpen,
  onClose,
  onSaveAvatar,
  initialAvatar,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDarkDefault = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const [canvasBgColor, setCanvasBgColor] = useState<string>(isDarkDefault ? '#1e293b' : '#ffffff');
  const [currentColor, setCurrentColor] = useState(isDarkDefault ? '#10b981' : '#0f172a');
  const [isEraser, setIsEraser] = useState(false);
  const [brushSize, setBrushSize] = useState(8);
  const [isDrawing, setIsDrawing] = useState(false);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string>('');

  // Setup canvas with theme-adaptive background
  useEffect(() => {
    if (!isOpen) return;

    const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
    const defaultBg = isDark ? '#1e293b' : '#ffffff';
    const defaultBrush = isDark ? '#10b981' : '#0f172a';

    setCanvasBgColor(defaultBg);
    setCurrentColor(defaultBrush);
    setIsEraser(false);

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (initialAvatar && initialAvatar.startsWith('data:image')) {
      const img = new Image();
      img.onload = () => {
        ctx.fillStyle = defaultBg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        saveState();
        updatePreview();
      };
      img.src = initialAvatar;
    } else {
      ctx.fillStyle = defaultBg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      saveState();
      updatePreview();
    }
  }, [isOpen]);

  const changeCanvasBackground = (newBg: string) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      setCanvasBgColor(newBg);
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCanvasBgColor(newBg);
      return;
    }

    const oldRgb = hexToRgb(canvasBgColor);
    const newRgb = hexToRgb(newBg);

    if (oldRgb && newRgb) {
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const dist = Math.abs(r - oldRgb.r) + Math.abs(g - oldRgb.g) + Math.abs(b - oldRgb.b);
        if (dist < 35) {
          data[i] = newRgb.r;
          data[i + 1] = newRgb.g;
          data[i + 2] = newRgb.b;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } else {
      ctx.fillStyle = newBg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    setCanvasBgColor(newBg);
    saveState();
    updatePreview();
  };

  const saveState = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setHistory((prev) => [...prev.slice(-15), data]);
  };

  const updatePreview = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setPreviewUrl(canvas.toDataURL('image/png'));
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    ctx.strokeStyle = isEraser ? canvasBgColor : currentColor;
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    saveState();
    updatePreview();
  };

  const handleUndo = () => {
    if (history.length <= 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const newHistory = [...history];
    newHistory.pop(); // remove current
    const prevState = newHistory[newHistory.length - 1];
    ctx.putImageData(prevState, 0, 0);
    setHistory(newHistory);
    updatePreview();
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = canvasBgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    saveState();
    updatePreview();
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Export compact WebP/JPEG (typically ~8-12 KB instead of 80-120 KB PNG)
    let url = '';
    try {
      const webp = canvas.toDataURL('image/webp', 0.8);
      if (webp.startsWith('data:image/webp')) {
        url = webp;
      }
    } catch {
      // fallback
    }
    if (!url) {
      url = canvas.toDataURL('image/jpeg', 0.8);
    }

    onSaveAvatar(url);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      ariaLabel="Малювання аватарки"
    >
      <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
      {/* Header */}
      <div data-sheet-header="true" className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Paintbrush className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">Малювання аватарки (Paint)</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Створи свій унікальний шедевр для профілю</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace: Canvas + Live Circular Preview */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 mb-3">
          {/* Main Drawing Canvas */}
          <div
            className="relative rounded-2xl overflow-hidden border-2 border-slate-200 dark:border-slate-700 shadow-inner touch-none transition-colors"
            style={{ backgroundColor: canvasBgColor }}
          >
            <canvas
              ref={canvasRef}
              width={260}
              height={260}
              className="cursor-crosshair w-[240px] h-[240px] sm:w-[260px] sm:h-[260px]"
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
            />
          </div>

          {/* Live Circular Preview */}
          <div className="flex flex-col items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Як виглядатиме:
            </span>
            <div
              className="relative w-24 h-24 rounded-full overflow-hidden ring-4 ring-emerald-500/40 shadow-xl shadow-emerald-500/10 border border-slate-200 dark:border-transparent transition-colors"
              style={{ backgroundColor: canvasBgColor }}
            >
              {previewUrl ? (
                <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400 dark:text-slate-500 text-xs">...</div>
              )}
            </div>
            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Кругла рамка</span>
          </div>
        </div>

        {/* Canvas Background Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-2xl bg-slate-100/90 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 mb-3 text-xs">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider pl-1">
            Фон полотна:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {/* White bg button */}
            <button
              type="button"
              onClick={() => changeCanvasBackground('#ffffff')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all ${
                canvasBgColor.toLowerCase() === '#ffffff'
                  ? 'bg-white text-slate-900 border-emerald-500 shadow-sm ring-1 ring-emerald-500/30 font-bold'
                  : 'bg-white/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700'
              }`}
              title="Білий фон (ідеально для світлої теми)"
            >
              <span className="w-3 h-3 rounded-full bg-white border border-slate-300 shrink-0" />
              <span>Білий</span>
            </button>

            {/* Dark bg button */}
            <button
              type="button"
              onClick={() => changeCanvasBackground('#1e293b')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all ${
                canvasBgColor.toLowerCase() === '#1e293b'
                  ? 'bg-slate-800 text-white border-emerald-500 shadow-sm ring-1 ring-emerald-500/30 font-bold'
                  : 'bg-white/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700'
              }`}
              title="Темний фон (ідеально для темної теми)"
            >
              <span className="w-3 h-3 rounded-full bg-[#1e293b] border border-slate-600 shrink-0" />
              <span>Темний</span>
            </button>

            {/* Custom background color picker */}
            <label
              className={`flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                canvasBgColor.toLowerCase() !== '#ffffff' && canvasBgColor.toLowerCase() !== '#1e293b'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border-emerald-500 shadow-sm ring-1 ring-emerald-500/30 font-bold'
                  : 'bg-white/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-700'
              }`}
              title="Обрати будь-який власний колір для фону полотна"
            >
              <span
                className="w-3 h-3 rounded-full border border-slate-300 dark:border-slate-500 shrink-0 shadow-sm"
                style={{ backgroundColor: canvasBgColor }}
              />
              <span>Колір</span>
              <Pipette className="w-3 h-3 ml-0.5 text-emerald-500" />
              <input
                type="color"
                value={canvasBgColor}
                onChange={(e) => changeCanvasBackground(e.target.value)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Tools bar: Brush sizes + Eraser + Undo + Clear */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 mb-3">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setIsEraser(false)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                !isEraser
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Пензель</span>
            </button>
            <button
              onClick={() => setIsEraser(true)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                isEraser
                  ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Гумка</span>
            </button>
          </div>

          {/* Size picker */}
          <div className="flex items-center gap-1">
            {BRUSH_SIZES.map((b) => (
              <button
                key={b.size}
                onClick={() => setBrushSize(b.size)}
                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  brushSize === b.size
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm ring-1 ring-emerald-500'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1">
            <button
              onClick={handleUndo}
              disabled={history.length <= 1}
              className="p-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-transparent"
              title="Відмінити дію"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={handleClear}
              className="p-1.5 rounded-xl text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 hover:bg-rose-500/10"
              title="Очистити все"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Color Palette Header */}
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
            Палітра кольорів
          </span>

          {/* Current selected color display & custom color picker shortcut */}
          <label
            className="flex items-center gap-1.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 active:scale-95 shadow-sm"
            title="Натисніть щоб обрати будь-який відтінок у повній палітрі кольорів"
          >
            <span
              className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/40 shadow-sm"
              style={{ backgroundColor: isEraser ? canvasBgColor : currentColor }}
            />
            <span className="font-mono text-[11px] font-semibold">
              {isEraser ? 'Гумка' : currentColor.toUpperCase()}
            </span>
            <Pipette className="w-3.5 h-3.5 text-emerald-500 ml-0.5" />
            <input
              type="color"
              value={currentColor}
              onChange={(e) => {
                setCurrentColor(e.target.value);
                setIsEraser(false);
              }}
              className="sr-only"
            />
          </label>
        </div>

        {/* Color Palette */}
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 mb-4">
          {PALETTE.map((color) => {
            const isSelected = !isEraser && currentColor.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={color}
                type="button"
                onClick={() => {
                  setCurrentColor(color);
                  setIsEraser(false);
                }}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full transition-all active:scale-90 relative flex items-center justify-center border-2 ${
                  isSelected
                    ? 'border-slate-900 dark:border-white scale-110 shadow-lg ring-2 ring-emerald-500/50'
                    : 'border-slate-300 dark:border-slate-700 hover:scale-105 hover:border-slate-400 dark:hover:border-slate-500'
                }`}
                style={{ backgroundColor: color }}
              >
                {isSelected && (
                  <span
                    className={`w-2 h-2 rounded-full ${
                      color === '#ffffff' || color === '#ffedd5' || color === '#fed7aa' || color === '#fbcfe8'
                        ? 'bg-black'
                        : 'bg-white'
                    }`}
                  />
                )}
              </button>
            );
          })}

          {/* Custom Color Picker Swatch (Rainbow Conic Gradient) */}
          <label
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full cursor-pointer relative flex items-center justify-center transition-all active:scale-90 border-2 ${
              !isEraser && !PALETTE.some((c) => c.toLowerCase() === currentColor.toLowerCase())
                ? 'border-slate-900 dark:border-white scale-110 shadow-lg ring-2 ring-emerald-400'
                : 'border-slate-300 dark:border-slate-700 hover:scale-105 hover:border-slate-400 dark:hover:border-white'
            }`}
            style={{
              background: 'conic-gradient(from 0deg, #ef4444, #f97316, #facc15, #10b981, #06b6d4, #3b82f6, #8b5cf6, #ec4899, #ef4444)',
            }}
            title="Обрати будь-який власний відтінок (Спектр / Піпетка)"
          >
            <input
              type="color"
              value={currentColor}
              onChange={(e) => {
                setCurrentColor(e.target.value);
                setIsEraser(false);
              }}
              className="sr-only"
            />
            <Pipette className="w-3.5 h-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]" />
          </label>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Скасувати
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold bg-brand-green hover:bg-emerald-600 text-white shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
          >
            <Check className="w-4 h-4" />
            <span>Встановити як аватарку</span>
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
