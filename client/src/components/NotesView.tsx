import React, { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react';
import { 
  Phone, 
  StickyNote, 
  Plus, 
  Search, 
  Pin, 
  Trash2, 
  Edit3, 
  Copy, 
  Check, 
  Send, 
  Mail, 
  Building2, 
  Download, 
  Upload, 
  RotateCcw, 
  X, 
  ExternalLink,
  BookMarked,
  Clock,
  Image as ImageIcon,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  FileText,
  Eye
} from 'lucide-react';
import { ImportantContact, ImportantNote, ContactCategory, NoteTag, NoteAttachment } from '../types';
import { AddEditContactModal } from './AddEditContactModal';
import { AddEditNoteModal } from './AddEditNoteModal';
import { openTelegramChat } from '../utils/telegram';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';

const DocumentPreviewModal = lazy(() =>
  import('./DocumentPreviewModal').then((m) => ({ default: m.DocumentPreviewModal }))
);

interface NotesViewProps {
  contacts: ImportantContact[];
  notes: ImportantNote[];
  groupId?: string;
  currentUserId?: string;
  canModerate?: boolean;
  canCreate?: boolean;
  onAddContact: (contact: Omit<ImportantContact, 'id'>) => void | Promise<unknown>;
  onUpdateContact: (contact: ImportantContact) => void | Promise<unknown>;
  onDeleteContact: (id: string) => void | Promise<unknown>;
  onTogglePinContact: (id: string) => void | Promise<unknown>;
  onAddNote: (note: Omit<ImportantNote, 'id' | 'updatedAt'>) => void | Promise<unknown>;
  onUpdateNote: (note: ImportantNote) => void | Promise<unknown>;
  onDeleteNote: (id: string) => void | Promise<unknown>;
  onTogglePinNote: (id: string) => void | Promise<unknown>;
  onResetToDefaults?: () => void;
  onExportJson: () => void;
  onImportJson?: (json: string) => void | Promise<unknown>;
}

type MainFilter = 'all' | 'contacts' | 'notes' | 'pinned' | 'photos';

const CATEGORY_LABELS: Record<ContactCategory, { label: string; color: string }> = {
  dean: { label: 'Деканат', color: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' },
  starosta: { label: 'Староста', color: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' },
  curator: { label: 'Куратор', color: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' },
  teacher: { label: 'Викладач', color: 'bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800' },
  dorm: { label: 'Гуртожиток', color: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800' },
  administration: { label: 'Бухгалтерія', color: 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800' },
  medical: { label: 'Медпункт', color: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' },
  other: { label: 'Інше', color: 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' },
};

const NOTE_TAG_LABELS: Record<NoteTag, { label: string; bg: string }> = {
  general: { label: 'Загальне', bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300' },
  study: { label: 'Навчання & Wi-Fi', bg: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300' },
  finance: { label: 'Оплата & Стипендії', bg: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300' },
  session: { label: 'Сесія & Дедлайни', bg: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300' },
  dorm: { label: 'Гуртожиток', bg: 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300' },
};

const NOTE_COLOR_ACCENTS: Record<string, { border: string; bar: string; badge: string }> = {
  emerald: { border: 'border-emerald-500/30', bar: 'bg-emerald-500', badge: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300' },
  indigo: { border: 'border-indigo-500/30', bar: 'bg-indigo-500', badge: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300' },
  amber: { border: 'border-amber-500/30', bar: 'bg-amber-500', badge: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300' },
  sky: { border: 'border-sky-500/30', bar: 'bg-sky-500', badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-300' },
  purple: { border: 'border-purple-500/30', bar: 'bg-purple-500', badge: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300' },
  rose: { border: 'border-rose-500/30', bar: 'bg-rose-500', badge: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300' },
};

export const NotesView: React.FC<NotesViewProps> = ({
  contacts,
  notes,
  groupId,
  currentUserId,
  canModerate = true,
  canCreate = true,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onTogglePinContact,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onTogglePinNote,
  onResetToDefaults,
  onExportJson,
  onImportJson,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [mainFilter, setMainFilter] = useState<MainFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modals state
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [contactToEdit, setContactToEdit] = useState<ImportantContact | null>(null);

  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [noteToEdit, setNoteToEdit] = useState<ImportantNote | null>(null);
  const [previewAttachment, setPreviewAttachment] = useState<NoteAttachment | null>(null);

  // Fullscreen Lightbox for photos
  const [lightboxData, setLightboxData] = useState<{
    images: string[];
    currentIndex: number;
    title: string;
  } | null>(null);
  const lightboxBackdropRef = useRef<HTMLDivElement | null>(null);
  const lightboxPanelRef = useRef<HTMLDivElement | null>(null);

  useSwipeToDismiss({
    isOpen: Boolean(lightboxData),
    onClose: () => setLightboxData(null),
    panelRef: lightboxPanelRef,
    backdropRef: lightboxBackdropRef,
  });

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (!lightboxData) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxData(null);
      } else if (e.key === 'ArrowLeft') {
        setLightboxData((prev) => {
          if (!prev) return null;
          const newIndex = prev.currentIndex > 0 ? prev.currentIndex - 1 : prev.images.length - 1;
          return { ...prev, currentIndex: newIndex };
        });
      } else if (e.key === 'ArrowRight') {
        setLightboxData((prev) => {
          if (!prev) return null;
          const newIndex = prev.currentIndex < prev.images.length - 1 ? prev.currentIndex + 1 : 0;
          return { ...prev, currentIndex: newIndex };
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxData]);

  // Lock body scroll while lightbox is open
  useEffect(() => {
    if (!lightboxData) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [lightboxData]);

  // Copy helper
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  // Format clean phone for tel: link
  const getTelUri = (rawPhone: string) => {
    return `tel:${rawPhone.replace(/[^\d+]/g, '')}`;
  };

  // Format telegram link
  const getTelegramHandle = (tg: string) =>
    tg
      .trim()
      .replace(/^https?:\/\/(t\.me|telegram\.me)\//i, '')
      .replace(/^t\.me\//i, '')
      .replace(/^@+/, '');

  const getTelegramUrl = (tg: string) => {
    const clean = getTelegramHandle(tg);
    return `https://t.me/${clean}`;
  };

  // Filter contacts
  const filteredContacts = useMemo(() => {
    if (mainFilter === 'notes' || mainFilter === 'photos') return [];

    return contacts.filter(c => {
      if (mainFilter === 'pinned' && !c.isPinned) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.secondaryPhone && c.secondaryPhone.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.telegram && c.telegram.toLowerCase().includes(q)) ||
        (c.room && c.room.toLowerCase().includes(q)) ||
        (c.notes && c.notes.toLowerCase().includes(q))
      );
    });
  }, [contacts, mainFilter, searchQuery]);

  // Count notes that have photos or files
  const photosNotesCount = useMemo(
    () => notes.filter((n) => (n.images && n.images.length > 0) || (n.attachments && n.attachments.length > 0)).length,
    [notes]
  );

  // Filter notes
  const filteredNotes = useMemo(() => {
    if (mainFilter === 'contacts') return [];

    return notes.filter((n) => {
      if (mainFilter === 'pinned' && !n.isPinned) return false;
      if (
        mainFilter === 'photos' &&
        (!n.images || n.images.length === 0) &&
        (!n.attachments || n.attachments.length === 0)
      ) {
        return false;
      }

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tag.toLowerCase().includes(q) ||
        Boolean(n.attachments?.some((a) => a.name.toLowerCase().includes(q)))
      );
    });
  }, [notes, mainFilter, searchQuery]);

  // Open Add Contact
  const handleOpenAddContact = () => {
    setContactToEdit(null);
    setIsContactModalOpen(true);
  };

  // Open Edit Contact
  const handleOpenEditContact = (c: ImportantContact) => {
    setContactToEdit(c);
    setIsContactModalOpen(true);
  };

  // Open Add Note
  const handleOpenAddNote = () => {
    setNoteToEdit(null);
    setIsNoteModalOpen(true);
  };

  // Open Edit Note
  const handleOpenEditNote = (n: ImportantNote) => {
    setNoteToEdit(n);
    setIsNoteModalOpen(true);
  };

  // File upload for import
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      if (content && onImportJson) {
        try {
          await Promise.resolve(onImportJson(content));
        } catch (err) {
          alert(err instanceof Error ? err.message : 'Не вдалося імпортувати файл');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const totalResults = filteredContacts.length + filteredNotes.length;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      
      {/* 1. Header Banner */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-7 shadow-card transition-all">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center shadow-lg shadow-brand-green/25 shrink-0">
              <BookMarked className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-tight">
                Замітки & Важливі контакти
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Телефони деканату, куратора, старости, реквізити, паролі Wi-Fi та графіки
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1 md:pt-0">
            {canModerate && (
              <button
                onClick={handleOpenAddContact}
                className="px-3.5 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm shadow-brand-green/20 flex items-center gap-1.5 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Контакт / Телефон</span>
              </button>
            )}

            {canCreate && (
              <button
                onClick={handleOpenAddNote}
                className="px-3.5 py-2.5 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Нова замітка</span>
              </button>
            )}

            {/* Quick backup / export options */}
            <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-800 pl-2">
              <button
                onClick={onExportJson}
                className="p-2.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Зберегти контакти та замітки (JSON)"
              >
                <Download className="w-4 h-4" />
              </button>
              {canModerate && onImportJson && (
                <label
                  className="p-2.5 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Імпортувати з JSON"
                >
                  <Upload className="w-4 h-4" />
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              )}
              {canModerate && onResetToDefaults && (
                <button
                  onClick={onResetToDefaults}
                  className="p-2.5 rounded-xl text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                  title="Скинути до початкових"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Search & Main Filter Controls */}
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800/80 pt-5">
          
          {/* Instant Search Bar */}
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Пошук за назвою, телефоном, змістом..."
              className="w-full pl-10 pr-9 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 self-stretch sm:self-auto overflow-x-auto">
            <button
              onClick={() => setMainFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                mainFilter === 'all'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Всі ({contacts.length + notes.length})
            </button>
            <button
              onClick={() => setMainFilter('contacts')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1 ${
                mainFilter === 'contacts'
                  ? 'bg-white dark:bg-slate-700 text-brand-green dark:text-emerald-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Phone className="w-3.5 h-3.5" />
              <span>Телефони ({contacts.length})</span>
            </button>
            <button
              onClick={() => setMainFilter('notes')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1 ${
                mainFilter === 'notes'
                  ? 'bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>Замітки ({notes.length})</span>
            </button>
            <button
              onClick={() => setMainFilter('pinned')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1 ${
                mainFilter === 'pinned'
                  ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>Закріплені</span>
            </button>
            <button
              onClick={() => setMainFilter('photos')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1 ${
                mainFilter === 'photos'
                  ? 'bg-white dark:bg-slate-700 text-brand-green dark:text-emerald-400 shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span>З файлами ({photosNotesCount})</span>
            </button>
          </div>

        </div>
      </div>

      {/* Empty State */}
      {totalResults === 0 && (
        <div className="text-center py-16 px-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-card">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 flex items-center justify-center mx-auto mb-3.5">
            <BookMarked className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
            {searchQuery ? 'Нічого не знайдено' : 'Немає збережених контактів або заміток'}
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
            {searchQuery
              ? `За запитом "${searchQuery}" не знайдено жодного контакту або замітки.`
              : 'Додайте потрібні телефонні номери деканату, куратора, старости або збережіть важливі замітки, реквізити та паролі.'}
          </p>
          
          {searchQuery ? (
            <button
              onClick={() => setSearchQuery('')}
              className="mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Очистити пошук
            </button>
          ) : canCreate ? (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={handleOpenAddContact}
                className="px-4 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm shadow-brand-green/20 flex items-center gap-1.5 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Додати контакт / телефон</span>
              </button>
              <button
                onClick={handleOpenAddNote}
                className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Створити замітку</span>
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* 2. SECTION: CONTACTS & PHONE NUMBERS */}
      {filteredContacts.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <Phone className="w-4 h-4 text-brand-green dark:text-emerald-400 shrink-0" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 truncate">
                Важливі телефони & Контакти ({filteredContacts.length})
              </h3>
            </div>
            <span className="hidden sm:inline text-xs text-slate-400 shrink-0">
              Натисніть на номер для дзвінка або копіювання
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredContacts.map((c) => {
              const catConfig = CATEGORY_LABELS[c.category] || CATEGORY_LABELS.other;
              const isPhoneCopied = copiedId === `phone-${c.id}`;

              return (
                <div
                  key={c.id}
                  className={`relative rounded-3xl bg-white dark:bg-slate-900 border p-5 shadow-card hover:shadow-md transition-all flex flex-col justify-between ${
                    c.isPinned
                      ? 'border-brand-green/40 dark:border-emerald-800/60 ring-1 ring-brand-green/20'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <div>
                    {/* Top Row: Category badge & Pin/Edit/Delete actions */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${catConfig.color}`}>
                        {catConfig.label}
                      </span>

                      {(canModerate || (canCreate && currentUserId && c.authorId === currentUserId)) && (
                        <div className="flex items-center gap-1 text-slate-400">
                          {canModerate && (
                            <button
                              onClick={() => Promise.resolve(onTogglePinContact(c.id)).catch(() => {})}
                              className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
                                c.isPinned ? 'text-amber-500' : 'hover:text-slate-700 dark:hover:text-slate-200'
                              }`}
                              title={c.isPinned ? 'Відкріпити' : 'Закріпити зверху'}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => handleOpenEditContact(c)}
                            className="p-1.5 rounded-lg hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Редагувати"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => {
                              if (window.confirm(`Видалити контакт "${c.name}"?`)) {
                                Promise.resolve(onDeleteContact(c.id)).catch((err) => {
                                  alert(err?.message || 'Не вдалося видалити контакт');
                                });
                              }
                            }}
                            className="p-1.5 rounded-lg hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                            title="Видалити"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Name & Role */}
                    <div className="mb-4">
                      <h4 className="font-bold text-slate-900 dark:text-white text-base sm:text-lg leading-snug">
                        {c.name}
                      </h4>
                      <p className="text-xs sm:text-[13px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        {c.role}
                      </p>
                    </div>

                    {/* Primary Phone Box */}
                    <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 mb-3">
                      <div className="text-xs uppercase font-bold text-emerald-700 dark:text-emerald-400 mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5" /> Телефон
                        </span>
                        {isPhoneCopied && (
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold animate-fade-in flex items-center gap-1">
                            <Check className="w-3 h-3" /> Скопійовано!
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <a
                          href={getTelUri(c.phone)}
                          className="font-bold text-sm sm:text-base text-slate-900 dark:text-white hover:text-brand-green dark:hover:text-emerald-400 font-mono tracking-wide transition-colors min-w-0 break-all"
                          title="Натисніть для дзвінка"
                        >
                          {c.phone}
                        </a>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => handleCopy(c.phone, `phone-${c.id}`)}
                            className="p-2 rounded-xl bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-brand-green dark:hover:text-emerald-400 shadow-sm transition-colors"
                            title="Скопіювати номер"
                          >
                            {isPhoneCopied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                          </button>
                          <a
                            href={getTelUri(c.phone)}
                            className="px-3 py-1.5 rounded-xl bg-brand-green text-white text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
                            title="Викликати"
                          >
                            Дзвінок
                          </a>
                        </div>
                      </div>

                      {/* Secondary phone if present */}
                      {c.secondaryPhone && (
                        <div className="mt-2.5 pt-2.5 border-t border-emerald-100/80 dark:border-emerald-900/30 flex items-center justify-between text-xs sm:text-[13px]">
                          <a
                            href={getTelUri(c.secondaryPhone)}
                            className="font-mono text-slate-700 dark:text-slate-300 hover:text-brand-green dark:hover:text-emerald-400 text-xs sm:text-[13px] font-semibold"
                          >
                            {c.secondaryPhone}
                          </a>
                          <button
                            onClick={() => handleCopy(c.secondaryPhone!, `phone2-${c.id}`)}
                            className="p-1 text-slate-400 hover:text-brand-green dark:hover:text-emerald-400"
                            title="Скопіювати"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Telegram & Email & Room Info Badges */}
                    <div className="space-y-2 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 mb-3">
                      {c.telegram && (
                        <div className="flex items-center justify-between gap-1">
                          <a
                            href={getTelegramUrl(c.telegram)}
                            onClick={(e) => {
                              e.preventDefault();
                              openTelegramChat(c.telegram!);
                            }}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#229ED9] hover:underline font-semibold text-xs sm:text-[13px] cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 shrink-0" />
                            <span>@{getTelegramHandle(c.telegram)}</span>
                            <ExternalLink className="w-3 h-3 opacity-60" />
                          </a>
                          <button
                            onClick={() => handleCopy(c.telegram!, `tg-${c.id}`)}
                            className="p-1 text-slate-400 hover:text-[#229ED9]"
                            title="Скопіювати Telegram"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {c.email && (
                        <div className="flex items-center justify-between gap-1">
                          <a
                            href={`mailto:${c.email}`}
                            className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400 hover:text-brand-green dark:hover:text-emerald-400 text-xs sm:text-[13px] truncate"
                          >
                            <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{c.email}</span>
                          </a>
                          <button
                            onClick={() => handleCopy(c.email!, `mail-${c.id}`)}
                            className="p-1 text-slate-400 hover:text-brand-green dark:hover:text-emerald-400 shrink-0"
                            title="Скопіювати Email"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {c.room && (
                        <div className="flex items-center gap-1.5 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400">
                          <Building2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                          <span>{c.room}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Notes / Hours footer if present */}
                  {c.notes && (
                    <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 leading-relaxed bg-slate-50/70 dark:bg-slate-800/40 p-3 rounded-2xl">
                      {c.notes}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. SECTION: IMPORTANT NOTES & CHECKLISTS */}
      {filteredNotes.length > 0 && (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <StickyNote className="w-4 h-4 text-amber-500 shrink-0" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 truncate">
                Важливі замітки & Реквізити ({filteredNotes.length})
              </h3>
            </div>
            <span className="hidden sm:inline text-xs text-slate-400 shrink-0">
              Копіюйте тексти, IBAN та інструкції в один клік
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredNotes.map((n) => {
              const tagInfo = NOTE_TAG_LABELS[n.tag] || NOTE_TAG_LABELS.general;
              const colorConfig = NOTE_COLOR_ACCENTS[n.color || 'emerald'] || NOTE_COLOR_ACCENTS.emerald;
              const isNoteCopied = copiedId === `note-${n.id}`;

              const totalAttachedCount = (n.images?.length || 0) + (n.attachments?.length || 0);

              return (
                <div
                  key={n.id}
                  className={`relative rounded-3xl bg-white dark:bg-slate-900 border p-5 shadow-card hover:shadow-md transition-all flex flex-col justify-between overflow-hidden min-w-0 ${
                    n.isPinned
                      ? 'border-amber-400/50 dark:border-amber-700/60 ring-1 ring-amber-400/20'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  {/* Top accent line */}
                  <div className={`absolute top-0 left-0 right-0 h-1.5 ${colorConfig.bar}`} />

                  <div className="min-w-0">
                    {/* Top Row: Tag, Date & Actions */}
                    <div className="flex items-center justify-between gap-2 mb-3 pt-1 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-semibold px-3 py-1 rounded-full ${tagInfo.bg}`}>
                          {tagInfo.label}
                        </span>
                        {totalAttachedCount > 0 && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
                            <Paperclip className="w-3.5 h-3.5" /> {totalAttachedCount} файл.
                          </span>
                        )}
                        {n.isPinned && (
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 border border-amber-200 dark:border-amber-800 flex items-center gap-1.5">
                            <Pin className="w-3.5 h-3.5" /> Закріплено
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-slate-400">
                        {canModerate && (
                          <button
                            onClick={() => Promise.resolve(onTogglePinNote(n.id)).catch(() => {})}
                            className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
                              n.isPinned ? 'text-amber-500' : 'hover:text-slate-700 dark:hover:text-slate-200'
                            }`}
                            title={n.isPinned ? 'Відкріпити' : 'Закріпити замітку'}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {(canModerate || (currentUserId && n.authorId === currentUserId)) && (
                          <>
                            <button
                              onClick={() => handleOpenEditNote(n)}
                              className="p-1.5 rounded-lg hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Редагувати"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                if (window.confirm(`Видалити замітку "${n.title}"?`)) {
                                  Promise.resolve(onDeleteNote(n.id)).catch((err) => {
                                    alert(err?.message || 'Не вдалося видалити замітку');
                                  });
                                }
                              }}
                              className="p-1.5 rounded-lg hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                              title="Видалити"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Title */}
                    <h4 className="font-bold text-slate-900 dark:text-white text-base sm:text-lg leading-snug mb-3 break-words [overflow-wrap:anywhere]">
                      {n.title}
                    </h4>

                    {/* Note Content Box */}
                    {n.content && (
                      <div className="p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-sm sm:text-[14.5px] text-slate-800 dark:text-slate-100 whitespace-pre-wrap font-sans leading-relaxed sm:leading-7 break-words [overflow-wrap:anywhere] select-text tracking-normal">
                        {n.content}
                      </div>
                    )}

                    {/* Attached Photos Gallery */}
                    {n.images && n.images.length > 0 && (
                      <div className={`${n.content ? 'mt-3' : ''}`}>
                        {n.images.length === 1 ? (
                          <div
                            onClick={() => setLightboxData({ images: n.images!, currentIndex: 0, title: n.title })}
                            className="relative group rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/80 cursor-pointer max-h-60 sm:max-h-64"
                          >
                            <img
                              src={n.images[0]}
                              alt={n.title}
                              className="w-full h-full max-h-60 sm:max-h-64 object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                            />
                            <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white font-bold text-xs backdrop-blur-sm">
                              <ZoomIn className="w-4 h-4" />
                              <span>Переглянути фото</span>
                            </div>
                          </div>
                        ) : n.images.length === 2 ? (
                          <div className="grid grid-cols-2 gap-2 rounded-2xl overflow-hidden">
                            {n.images.map((img, idx) => (
                              <div
                                key={idx}
                                onClick={() => setLightboxData({ images: n.images!, currentIndex: idx, title: n.title })}
                                className="relative group h-36 sm:h-40 rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/80 cursor-pointer"
                              >
                                <img
                                  src={img}
                                  alt={`${n.title} ${idx + 1}`}
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white backdrop-blur-sm">
                                  <ZoomIn className="w-4 h-4" />
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 gap-2 rounded-2xl overflow-hidden">
                            {n.images.slice(0, 3).map((img, idx) => {
                              const isLast = idx === 2 && n.images!.length > 3;
                              const remaining = n.images!.length - 2;

                              return (
                                <div
                                  key={idx}
                                  onClick={() => setLightboxData({ images: n.images!, currentIndex: idx, title: n.title })}
                                  className="relative group h-24 sm:h-28 rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/80 cursor-pointer"
                                >
                                  <img
                                    src={img}
                                    alt={`${n.title} ${idx + 1}`}
                                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                  />
                                  {isLast ? (
                                    <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-white font-bold transition-colors hover:bg-slate-950/85">
                                      <span className="text-base sm:text-lg">+{remaining}</span>
                                      <span className="text-[9px] uppercase tracking-wider opacity-80">фото</span>
                                    </div>
                                  ) : (
                                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white backdrop-blur-sm">
                                      <ZoomIn className="w-4 h-4" />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Attached Non-Image Files */}
                    {n.attachments && n.attachments.length > 0 && (
                      <div className="mt-3 space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                        {n.attachments.map((att, idx) => {
                          const sizeLabel =
                            !att.size || att.size < 1024
                              ? `${att.size || 0} Б`
                              : att.size < 1024 * 1024
                                ? `${Math.round(att.size / 1024)} КБ`
                                : `${(att.size / (1024 * 1024)).toFixed(1)} МБ`;
                          const downloadHref = `${att.url}?download=1&name=${encodeURIComponent(att.name)}`;

                          return (
                            <div
                              key={`${att.url}-${idx}`}
                              role="button"
                              tabIndex={0}
                              onClick={() => setPreviewAttachment(att)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setPreviewAttachment(att);
                                }
                              }}
                              className="flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 hover:border-brand-green/60 hover:bg-emerald-50/30 dark:hover:bg-slate-800 transition-all min-w-0 group cursor-pointer"
                              title="Натисніть, щоб переглянути документ"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <div className="w-8 h-8 rounded-lg bg-brand-green/10 text-brand-green dark:text-emerald-400 flex items-center justify-center shrink-0">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div
                                    className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-brand-green dark:group-hover:text-emerald-400 transition-colors"
                                    title={att.name}
                                  >
                                    {att.name}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {sizeLabel} • Натисніть для перегляду
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <span
                                  className="p-1.5 rounded-lg text-slate-400 group-hover:text-brand-green dark:group-hover:text-emerald-400 transition-colors"
                                  title="Переглянути"
                                >
                                  <Eye className="w-4 h-4" />
                                </span>
                                <a
                                  href={downloadHref}
                                  download={att.name}
                                  onClick={(e) => e.stopPropagation()}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-brand-green dark:hover:text-emerald-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                                  title="Завантажити"
                                >
                                  <Download className="w-4 h-4" />
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Bottom Footer: Date, Author & Copy Button */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 font-medium">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" /> Оновлено: {n.updatedAt}
                      </span>
                      {n.authorNickname && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                          • {n.authorNickname}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {n.images && n.images.length > 0 && !n.content && (
                        <button
                          onClick={() => setLightboxData({ images: n.images!, currentIndex: 0, title: n.title })}
                          className="px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 transition-all text-xs sm:text-[13px] bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-brand-green shadow-sm"
                        >
                          <ZoomIn className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />
                          <span>Переглянути ({n.images.length})</span>
                        </button>
                      )}

                      {n.content && (
                        <button
                          onClick={() => handleCopy(n.content, `note-${n.id}`)}
                          className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 transition-all text-xs sm:text-[13px] ${
                            isNoteCopied
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-brand-green shadow-sm'
                          }`}
                        >
                          {isNoteCopied ? (
                            <>
                              <Check className="w-4 h-4" />
                              <span>Скопійовано!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-slate-400" />
                              <span>Скопіювати</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modals */}
      <AddEditContactModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        contactToEdit={contactToEdit}
        onSave={(c) => {
          if ('id' in c) {
            onUpdateContact(c);
          } else {
            onAddContact(c);
          }
        }}
      />

      <AddEditNoteModal
        isOpen={isNoteModalOpen}
        onClose={() => setIsNoteModalOpen(false)}
        noteToEdit={noteToEdit}
        groupId={groupId}
        canModerate={canModerate}
        onSave={(n) => {
          if ('id' in n) {
            return onUpdateNote(n);
          }
          return onAddNote(n);
        }}
      />

      <Suspense fallback={null}>
        <DocumentPreviewModal
          attachment={previewAttachment}
          onClose={() => setPreviewAttachment(null)}
        />
      </Suspense>

      {/* Fullscreen Lightbox Modal */}
      {lightboxData && (
        <div
          ref={lightboxBackdropRef}
          className="fixed inset-0 z-[100] bg-black/90 sm:backdrop-blur-md flex flex-col items-center justify-between p-3 sm:p-6 animate-fade-in select-none"
          onClick={() => setLightboxData(null)}
        >
          <div
            ref={lightboxPanelRef}
            className="w-full h-full flex flex-col items-center justify-between transform-gpu will-change-transform overscroll-y-contain"
          >
            {/* Mobile Drag Handle */}
            <div
              data-drag-handle="true"
              onClick={(e) => e.stopPropagation()}
              className="sm:hidden pt-1 pb-2 px-6 flex items-center justify-center touch-none select-none shrink-0"
            >
              <div className="w-12 h-1.5 rounded-full bg-white/35 pointer-events-none" />
            </div>

            {/* Lightbox Top Header */}
            <div
              data-sheet-header="true"
              className="w-full max-w-5xl flex items-center justify-between text-white/90 py-2 px-1 shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <ImageIcon className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="truncate">
                <h4 className="text-sm font-bold truncate text-white">{lightboxData.title}</h4>
                <p className="text-[11px] text-white/60">
                  Фото {lightboxData.currentIndex + 1} з {lightboxData.images.length}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Download Image Button */}
              <a
                href={lightboxData.images[lightboxData.currentIndex]}
                download={`note-photo-${lightboxData.currentIndex + 1}.jpg`}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-1.5 text-xs font-bold"
                title="Завантажити це фото на пристрій"
              >
                <Download className="w-4 h-4" />
                <span className="hidden sm:inline">Зберегти</span>
              </a>

              {/* Close Button */}
              <button
                onClick={() => setLightboxData(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white transition-colors"
                title="Закрити (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Lightbox Center Area */}
          <div 
            className="relative flex-1 w-full max-w-5xl flex items-center justify-center p-2 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Previous Arrow */}
            {lightboxData.images.length > 1 && (
              <button
                onClick={() =>
                  setLightboxData((prev) => {
                    if (!prev) return null;
                    const newIndex = prev.currentIndex > 0 ? prev.currentIndex - 1 : prev.images.length - 1;
                    return { ...prev, currentIndex: newIndex };
                  })
                }
                className="absolute left-1 sm:left-4 z-10 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white border border-white/20 transition-all hover:scale-105 active:scale-95 shadow-xl"
                title="Попереднє фото (←)"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* Main Image */}
            <img
              src={lightboxData.images[lightboxData.currentIndex]}
              alt={`Photo ${lightboxData.currentIndex + 1}`}
              className="max-h-[75vh] max-w-full rounded-2xl object-contain shadow-2xl transition-all select-none"
            />

            {/* Next Arrow */}
            {lightboxData.images.length > 1 && (
              <button
                onClick={() =>
                  setLightboxData((prev) => {
                    if (!prev) return null;
                    const newIndex = prev.currentIndex < prev.images.length - 1 ? prev.currentIndex + 1 : 0;
                    return { ...prev, currentIndex: newIndex };
                  })
                }
                className="absolute right-1 sm:right-4 z-10 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white border border-white/20 transition-all hover:scale-105 active:scale-95 shadow-xl"
                title="Наступне фото (→)"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          {/* Lightbox Bottom Thumbnails Strip */}
          {lightboxData.images.length > 1 && (
            <div 
              className="w-full max-w-md flex items-center justify-center gap-2 py-2 overflow-x-auto shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              {lightboxData.images.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setLightboxData((prev) => (prev ? { ...prev, currentIndex: idx } : null))}
                  className={`w-12 h-12 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                    lightboxData.currentIndex === idx
                      ? 'border-brand-green scale-110 shadow-lg'
                      : 'border-white/20 opacity-50 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
          </div>
        </div>
      )}

    </div>
  );
};
