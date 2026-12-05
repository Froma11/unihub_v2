import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  StickyNote, 
  Tag, 
  Pin, 
  Check, 
  Image as ImageIcon,
  UploadCloud,
  Plus,
  Loader2,
  ZoomIn
} from 'lucide-react';
import { ImportantNote, NoteTag, NoteColor } from '../types';
import { compressImageFile } from '../utils/imageUtils';
import { BottomSheetModal } from './BottomSheetModal';

interface AddEditNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  noteToEdit: ImportantNote | null;
  onSave: (note: ImportantNote | Omit<ImportantNote, 'id' | 'updatedAt'>) => void;
  groupId?: string;
}

const TAG_OPTIONS: { id: NoteTag; label: string }[] = [
  { id: 'general', label: 'Загальне / Важливе' },
  { id: 'study', label: 'Навчання & Wi-Fi' },
  { id: 'finance', label: 'Оплата & Стипендії' },
  { id: 'session', label: 'Сесія & Дедлайни' },
  { id: 'dorm', label: 'Гуртожиток' },
];

const COLOR_OPTIONS: { id: NoteColor; label: string; bgClass: string; borderClass: string }[] = [
  { id: 'emerald', label: 'Смарагдовий', bgClass: 'bg-emerald-500', borderClass: 'border-emerald-500' },
  { id: 'indigo', label: 'Індиго', bgClass: 'bg-indigo-500', borderClass: 'border-indigo-500' },
  { id: 'amber', label: 'Бурштиновий', bgClass: 'bg-amber-500', borderClass: 'border-amber-500' },
  { id: 'sky', label: 'Блакитний', bgClass: 'bg-sky-500', borderClass: 'border-sky-500' },
  { id: 'purple', label: 'Пурпуровий', bgClass: 'bg-purple-500', borderClass: 'border-purple-500' },
  { id: 'rose', label: 'Рожевий', bgClass: 'bg-rose-500', borderClass: 'border-rose-500' },
];

const MAX_IMAGES_COUNT = 10;

export const AddEditNoteModal: React.FC<AddEditNoteModalProps> = ({
  isOpen,
  onClose,
  noteToEdit,
  onSave,
  groupId,
}) => {
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState<NoteTag>('general');
  const [color, setColor] = useState<NoteColor>('emerald');
  const [content, setContent] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isPinned, setIsPinned] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (noteToEdit) {
      setTitle(noteToEdit.title);
      setTag(noteToEdit.tag);
      setColor(noteToEdit.color || 'emerald');
      setContent(noteToEdit.content);
      setImages(noteToEdit.images ? [...noteToEdit.images] : []);
      setIsPinned(!!noteToEdit.isPinned);
    } else {
      setTitle('');
      setTag('general');
      setColor('emerald');
      setContent('');
      setImages([]);
      setIsPinned(false);
    }
    setPreviewImage(null);
  }, [noteToEdit, isOpen]);

  // Process files (compress & add to state)
  const processAndAddFiles = async (files: FileList | File[]) => {
    const validFiles: File[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.type.startsWith('image/')) {
        validFiles.push(file);
      }
    }

    if (validFiles.length === 0) return;

    if (images.length + validFiles.length > MAX_IMAGES_COUNT) {
      alert(`Максимально можна прикріпити ${MAX_IMAGES_COUNT} фотографій до однієї замітки.`);
      return;
    }

    setIsProcessing(true);
    try {
      const savedList: string[] = [];
      for (const file of validFiles) {
        const compressed = await compressImageFile(file, 1400, 1400, 0.8);
        if (!groupId || groupId === 'demo-group') {
          alert('Завантаження фото доступне лише в реальному просторі групи.');
          continue;
        }
        try {
          const res = await fetch(`/api/groups/${groupId}/uploads`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ image: compressed }),
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data?.url) {
            savedList.push(data.url);
          } else {
            alert(data?.error || 'Не вдалося завантажити фото');
          }
        } catch {
          alert('Помилка з’єднання при завантаженні фото');
        }
      }
      setImages((prev) => [...prev, ...savedList]);
    } catch (err) {
      console.error('Error processing images:', err);
      alert('Не вдалося обробити деякі фотографії.');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Clipboard Paste support (e.g. screenshots with Ctrl+V)
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = async (e: ClipboardEvent) => {
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;

      const pastedImageFiles: File[] = [];
      for (let i = 0; i < clipboardItems.length; i++) {
        const item = clipboardItems[i];
        if (item.type.indexOf('image') !== -1) {
          const file = item.getAsFile();
          if (file) pastedImageFiles.push(file);
        }
      }

      if (pastedImageFiles.length > 0) {
        e.preventDefault();
        await processAndAddFiles(pastedImageFiles);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, images]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processAndAddFiles(e.target.files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processAndAddFiles(e.dataTransfer.files);
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    const imgUrl = images[indexToRemove];
    if (imgUrl && imgUrl.startsWith('/api/uploads/') && groupId && groupId !== 'demo-group') {
      fetch(`/api/groups/${groupId}/uploads/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ url: imgUrl }),
      }).catch(() => {});
    }
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewImage) {
          setPreviewImage(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, previewImage]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim() && images.length === 0) {
      alert('Будь ласка, вкажіть заголовок, зміст або прикріпіть хоча б одне фото');
      return;
    }

    if (!title.trim()) {
      alert('Будь ласка, вкажіть заголовок замітки');
      return;
    }

    const payload = {
      title: title.trim(),
      tag,
      color,
      content: content.trim(),
      images: images.length > 0 ? images : undefined,
      isPinned,
    };

    if (noteToEdit) {
      onSave({
        ...payload,
        id: noteToEdit.id,
        updatedAt: noteToEdit.updatedAt,
      });
    } else {
      onSave(payload);
    }

    onClose();
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-xl"
      ariaLabel={noteToEdit ? 'Редагувати замітку' : 'Створити замітку'}
    >
      {/* Header */}
      <div data-sheet-header="true" className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center shrink-0">
              <StickyNote className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base leading-tight">
                {noteToEdit ? 'Редагувати замітку' : 'Створити замітку'}
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Тексти, фотографії дошки, конспекти та реквізити
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          
          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Заголовок замітки *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="напр. Конспект лекції, Схема до іспиту або Реквізити"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
            />
          </div>

          {/* Tag & Color Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Категорія / Тег
              </label>
              <div className="relative">
                <Tag className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <select
                  value={tag}
                  onChange={(e) => setTag(e.target.value as NoteTag)}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
                >
                  {TAG_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Колір картки
              </label>
              <div className="flex items-center gap-2 py-1">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setColor(c.id)}
                    className={`w-6 h-6 rounded-full ${c.bgClass} transition-transform ${
                      color === c.id ? 'scale-125 ring-2 ring-offset-2 ring-slate-400 dark:ring-offset-slate-900' : 'hover:scale-110 opacity-70'
                    }`}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Content */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Зміст замітки (текст, опис, формула, паролі)
            </label>
            <div className="relative">
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Введіть текст замітки, інструкцію, реквізити або опис прикріплених фотографій..."
                className="w-full p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm sm:text-[14.5px] focus:outline-none focus:border-brand-green resize-y font-sans leading-relaxed sm:leading-7"
              />
            </div>
          </div>

          {/* PHOTOS ATTACHMENT SECTION */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-brand-green" />
                <span>Фотографії до замітки</span>
                {images.length > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                    {images.length} / {MAX_IMAGES_COUNT}
                  </span>
                )}
              </label>

              <span className="text-[11px] text-slate-400">
                Можна вставити через Ctrl+V
              </span>
            </div>

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />

            {/* Drag & drop / upload zone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-4 text-center transition-all ${
                isDragging
                  ? 'border-brand-green bg-emerald-50/50 dark:bg-emerald-950/30 ring-2 ring-brand-green/20'
                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-slate-50/40 dark:bg-slate-800/30'
              }`}
            >
              {isProcessing ? (
                <div className="flex items-center justify-center gap-2 py-3 text-brand-green">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-xs font-semibold">Оптимізація та стиснення фото...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 py-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-brand-green dark:hover:border-brand-green text-slate-800 dark:text-slate-200 text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
                    >
                      <UploadCloud className="w-4 h-4 text-brand-green" />
                      <span>Обрати фотографії з пристрою</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    Перетягніть файли сюди, сфотографуйте дошку або натисніть Ctrl+V для вставки скріншота
                  </p>
                </div>
              )}
            </div>

            {/* Images Grid Preview */}
            {images.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-2">
                {images.map((imgUrl, index) => (
                  <div
                    key={index}
                    className="relative group aspect-square rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shadow-xs"
                  >
                    <img
                      src={imgUrl}
                      alt={`Attached photo ${index + 1}`}
                      className="w-full h-full object-cover"
                    />

                    {/* Quick view button */}
                    <button
                      type="button"
                      onClick={() => setPreviewImage(imgUrl)}
                      className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                      title="Переглянути фото"
                    >
                      <ZoomIn className="w-5 h-5" />
                    </button>

                    {/* Image index badge */}
                    <span className="absolute bottom-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-black/60 text-white backdrop-blur-xs">
                      #{index + 1}
                    </span>

                    {/* Delete button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveImage(index);
                      }}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-rose-500/90 hover:bg-rose-600 text-white flex items-center justify-center shadow-sm opacity-90 group-hover:opacity-100 transition-all active:scale-95"
                      title="Видалити це фото"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {/* Quick Add More Tile if not full */}
                {images.length < MAX_IMAGES_COUNT && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-brand-green dark:hover:border-emerald-500 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-brand-green transition-all"
                    title="Додати ще фото"
                  >
                    <Plus className="w-5 h-5" />
                    <span className="text-[10px] font-bold">Додати</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Pinned toggle */}
          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="note-pinned"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="w-4 h-4 rounded text-brand-green focus:ring-brand-green border-slate-300"
            />
            <label htmlFor="note-pinned" className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer">
              <Pin className="w-3.5 h-3.5 text-amber-500" />
              <span>Закріпити замітку вгорі списку</span>
            </label>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={isProcessing}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-green hover:bg-emerald-700 transition-colors flex items-center gap-1.5 shadow-sm shadow-brand-green/20 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{noteToEdit ? 'Зберегти зміни' : 'Створити замітку'}</span>
            </button>
          </div>

        </form>

      {/* Enlarged Quick Preview Modal inside Editor */}
      {previewImage && (
        <div 
          className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-3xl max-h-[85vh] flex flex-col items-center">
            <img
              src={previewImage}
              alt="Enlarged preview"
              className="max-h-[80vh] max-w-full rounded-2xl shadow-2xl object-contain border border-white/20"
            />
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-3 -right-3 p-2 rounded-full bg-slate-900/90 text-white hover:bg-slate-800 shadow-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

    </BottomSheetModal>
  );
};
