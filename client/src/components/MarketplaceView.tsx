import React, { useState, useMemo } from 'react';
import { 
  ShoppingBag, 
  PlusCircle, 
  Search, 
  Send, 
  Check, 
  Copy, 
  Clock, 
  Tag, 
  Trash2, 
  CheckCircle2, 
  X, 
  Award, 
  BookOpen,
  Plus,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Edit3
} from 'lucide-react';
import { MarketplaceItem, MarketplaceItemType, MarketplaceWorkType, MarketplaceStatus, SubjectItem } from '../types';
import { AuthRequiredModal } from './AuthRequiredModal';
import { BottomSheetModal } from './BottomSheetModal';
import { openTelegramChat } from '../utils/telegram';

interface MarketplaceViewProps {
  items: MarketplaceItem[];
  schedule?: SubjectItem[];
  currentUserId?: string;
  currentUserNickname?: string;
  currentUserTelegram?: string;
  isRegistered?: boolean;
  onNavigateProfile?: () => void;
  isAdmin?: boolean;
  onCreateListing: (listing: Omit<MarketplaceItem, 'id' | 'createdAt' | 'status'>) => void | Promise<unknown>;
  onUpdateListing: (id: string, updates: Partial<MarketplaceItem>) => void | Promise<unknown>;
  onDeleteListing: (id: string) => void | Promise<unknown>;
  onToggleStatus: (id: string, newStatus?: MarketplaceStatus) => void | Promise<unknown>;
}

const WORK_TYPES: { key: MarketplaceWorkType; label: string; icon: string }[] = [
  { key: 'lab', label: 'Лабораторна', icon: '🧪' },
  { key: 'coursework', label: 'Курсова робота', icon: '📘' },
  { key: 'test', label: 'Тест / Модуль', icon: '📝' },
  { key: 'practice', label: 'Практична', icon: '💻' },
  { key: 'consultation', label: 'Консультація / Пояснення', icon: '💡' },
  { key: 'essay', label: 'Звіт / Реферат', icon: '📑' },
  { key: 'other', label: 'Інше', icon: '📦' },
];

function formatExactDateTime(timestamp: number): string {
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${day}.${month}.${year} о ${hours}:${minutes}`;
}

function formatShortDateTime(timestamp: number): string {
  const d = new Date(timestamp);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  if (isToday) {
    return `Сьогодні, ${hours}:${minutes}`;
  }
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}, ${hours}:${minutes}`;
}

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  items,
  schedule = [],
  currentUserId = 'anon',
  currentUserNickname = 'Студент',
  currentUserTelegram = '',
  isRegistered = false,
  onNavigateProfile,
  isAdmin = false,
  onCreateListing,
  onUpdateListing,
  onDeleteListing,
  onToggleStatus,
}) => {
  // Filters state
  const [selectedType, setSelectedType] = useState<'all' | 'order' | 'offer'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedWorkType, setSelectedWorkType] = useState<string>('all');
  const [showOnlyOpen, setShowOnlyOpen] = useState(true);
  const [sortOrder] = useState<'newest' | 'oldest'>('newest');

  // Modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<MarketplaceItem | null>(null);
  const [isSubmittingListing, setIsSubmittingListing] = useState(false);
  const [listingError, setListingError] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [viewingDetailItem, setViewingDetailItem] = useState<MarketplaceItem | null>(null);
  const [copiedTgId, setCopiedTgId] = useState<string | null>(null);

  // Accordion & search state for subjects inside create modal
  const [isSubjectsAccordionOpen, setIsSubjectsAccordionOpen] = useState(false);
  const [subjectModalSearch, setSubjectModalSearch] = useState('');

  // Form state for creating listing
  const [formType, setFormType] = useState<MarketplaceItemType>('order');
  const [formTitle, setFormTitle] = useState('');
  const [formSubjects, setFormSubjects] = useState<string[]>([]);
  const [customSubjectInput, setCustomSubjectInput] = useState('');
  const [formWorkType, setFormWorkType] = useState<MarketplaceWorkType>('lab');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formIsNegotiable, setFormIsNegotiable] = useState(true);
  const [formDeadline, setFormDeadline] = useState('');
  const [formTelegram, setFormTelegram] = useState(() => {
    try {
      const saved = localStorage.getItem('unihub_last_telegram_handle') || '';
      if (saved && saved !== 'unknown') return saved;
    } catch {}
    return currentUserTelegram ? currentUserTelegram.replace(/^@+/, '') : '';
  });
  const [formIsAnonymous, setFormIsAnonymous] = useState(false);

  // Unique subjects extracted from schedule
  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    schedule.forEach(s => {
      if (s.name && !s.isHoliday && s.name.trim().length > 1) {
        set.add(s.name.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'uk'));
  }, [schedule]);

  // Filtered available subjects for modal accordion search
  const filteredModalSubjects = useMemo(() => {
    if (!subjectModalSearch.trim()) return availableSubjects;
    const query = subjectModalSearch.toLowerCase().trim();
    return availableSubjects.filter(s => s.toLowerCase().includes(query));
  }, [availableSubjects, subjectModalSearch]);

  // Toggle subject chip in form
  const handleToggleFormSubject = (subj: string) => {
    setFormSubjects(prev => 
      prev.includes(subj) ? prev.filter(s => s !== subj) : [...prev, subj]
    );
  };

  // Add custom subject chip
  const handleAddCustomSubject = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = customSubjectInput.trim();
    if (!clean) return;
    if (!formSubjects.includes(clean)) {
      setFormSubjects(prev => [...prev, clean]);
    }
    setCustomSubjectInput('');
  };

  // Filtered & sorted items
  const filteredItems = useMemo(() => {
    return items
      .filter(item => {
        // Type filter
        if (selectedType !== 'all' && item.type !== selectedType) return false;

        // Status filter
        if (showOnlyOpen && item.status === 'completed') return false;

        // Subject filter (supports multiple subjects in item)
        if (selectedSubject !== 'all') {
          const itemSubjects = (item.subjects && item.subjects.length > 0)
            ? item.subjects
            : (item.subject ? [item.subject] : []);
          const matchSubj = itemSubjects.some(
            s => s.toLowerCase() === selectedSubject.toLowerCase()
          );
          if (!matchSubj) return false;
        }

        // Work type filter
        if (selectedWorkType !== 'all' && item.workType !== selectedWorkType) {
          return false;
        }

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchTitle = item.title.toLowerCase().includes(q);
          const matchDesc = item.description.toLowerCase().includes(q);
          const itemSubjects = (item.subjects && item.subjects.length > 0)
            ? item.subjects
            : (item.subject ? [item.subject] : []);
          const matchSubject = itemSubjects.some(s => s.toLowerCase().includes(q));
          const matchAuthor = item.authorName.toLowerCase().includes(q);
          return matchTitle || matchDesc || matchSubject || matchAuthor;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortOrder === 'newest') return b.createdAt - a.createdAt;
        return a.createdAt - b.createdAt;
      });
  }, [items, selectedType, showOnlyOpen, selectedSubject, selectedWorkType, searchQuery, sortOrder]);

  // Counts
  const orderCount = useMemo(() => items.filter(i => i.type === 'order' && i.status !== 'completed').length, [items]);
  const offerCount = useMemo(() => items.filter(i => i.type === 'offer' && i.status !== 'completed').length, [items]);
  const completedCount = useMemo(() => items.filter(i => i.status === 'completed').length, [items]);

  const handleCopyTelegram = (e: React.MouseEvent, tg: string, id: string) => {
    e.stopPropagation();
    const clean = tg.replace(/^@+/, '');
    navigator.clipboard.writeText(`@${clean}`);
    setCopiedTgId(id);
    setTimeout(() => setCopiedTgId(null), 2000);
  };

  const handleOpenTelegram = (tg: string, title: string) => {
    openTelegramChat(tg, `Привіт! Пишу з UniHub щодо оголошення: "${title}"`);
  };

  const isListingOwner = (item: MarketplaceItem) =>
    Boolean(item.isMine || (currentUserId && item.authorId && item.authorId === currentUserId));

  const getListingAuthorDisplay = (item: MarketplaceItem) =>
    item.isAnonymous ? 'Анонімний студент' : item.authorName || 'Студент';

  const hasValidTelegram = (tg?: string) => {
    const clean = (tg || '').trim().replace(/^@+/, '');
    return Boolean(clean && clean !== 'unknown');
  };

  const handleOpenCreateModal = () => {
    setEditingListing(null);
    setListingError(null);
    setFormType('order');
    setFormTitle('');
    setFormSubjects([]);
    setCustomSubjectInput('');
    setFormWorkType('lab');
    setFormDescription('');
    setFormPrice('');
    setFormIsNegotiable(true);
    setFormDeadline('');
    if (!formTelegram && currentUserTelegram) {
      setFormTelegram(currentUserTelegram.replace(/^@+/, ''));
    }
    setFormIsAnonymous(false);
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (item: MarketplaceItem) => {
    setEditingListing(item);
    setListingError(null);
    setFormType(item.type);
    setFormTitle(item.title);
    setFormSubjects(item.subjects?.length ? [...item.subjects] : item.subject ? [item.subject] : []);
    setCustomSubjectInput('');
    setFormWorkType(item.workType);
    setFormDescription(item.description);
    setFormPrice(item.price || '');
    setFormIsNegotiable(Boolean(item.isNegotiable));
    setFormDeadline(item.deadline || '');
    setFormTelegram(
      hasValidTelegram(item.telegramUsername)
        ? item.telegramUsername.replace(/^@+/, '')
        : currentUserTelegram?.replace(/^@+/, '') || ''
    );
    setFormIsAnonymous(Boolean(item.isAnonymous));
    setViewingDetailItem(null);
    setIsCreateModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDescription.trim()) return;

    // Resolve subjects
    let finalSubjects = formSubjects.map(s => s.trim()).filter(Boolean);
    if (customSubjectInput.trim() && !finalSubjects.includes(customSubjectInput.trim())) {
      finalSubjects.push(customSubjectInput.trim());
    }
    if (finalSubjects.length === 0) {
      finalSubjects = ['Загальне'];
    }

    const cleanTg = formTelegram.trim().replace(/^@+/, '');

    // Remember telegram handle locally for next time
    try {
      if (cleanTg) {
        localStorage.setItem('unihub_last_telegram_handle', cleanTg);
      }
    } catch {}

    setIsSubmittingListing(true);
    setListingError(null);
    try {
      const payload = {
        type: formType,
        title: formTitle.trim(),
        subjects: finalSubjects,
        subject: finalSubjects[0],
        workType: formWorkType,
        description: formDescription.trim(),
        price: formPrice.trim() || (formIsNegotiable ? 'Договірна' : undefined),
        isNegotiable: formIsNegotiable,
        deadline: formDeadline.trim() || undefined,
        telegramUsername: cleanTg,
        isAnonymous: formIsAnonymous,
      };

      if (editingListing) {
        await Promise.resolve(onUpdateListing(editingListing.id, payload));
      } else {
        await Promise.resolve(
          onCreateListing({
            ...payload,
            authorName: formIsAnonymous ? 'Анонімний студент' : currentUserNickname || 'Студент',
            authorId: currentUserId,
          })
        );
      }

      // Reset form
      setEditingListing(null);
      setFormTitle('');
      setFormDescription('');
      setFormPrice('');
      setFormDeadline('');
      setFormSubjects([]);
      setCustomSubjectInput('');
      setIsCreateModalOpen(false);
    } catch (err) {
      setListingError(err instanceof Error ? err.message : 'Не вдалося зберегти оголошення');
    } finally {
      setIsSubmittingListing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pb-4">
      {/* Header Banner */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card relative overflow-hidden">
        {/* Decorative background glow */}
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-brand-green/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-lightGreen dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 text-xs font-extrabold uppercase tracking-wider">
                <ShoppingBag className="w-4 h-4" />
                <span>Студентська біржа</span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Біржа робіт та взаємодопомоги
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Замовлення та пропозиції виконання лабораторних, курсових та закриття дисциплін між одногрупниками. Створюйте заявки з переліком предметів і зв'язуйтесь напряму в Telegram.
            </p>
          </div>

          {/* Quick Metrics & Main CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80 text-center">
                <div className="text-base font-black text-amber-600 dark:text-amber-400">🙋‍♂️ {orderCount}</div>
                <div className="text-[10px] text-slate-400 font-medium">Шукають</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80 text-center">
                <div className="text-base font-black text-emerald-600 dark:text-emerald-400">💼 {offerCount}</div>
                <div className="text-[10px] text-slate-400 font-medium">Послуг</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80 text-center">
                <div className="text-base font-black text-slate-600 dark:text-slate-400">✓ {completedCount}</div>
                <div className="text-[10px] text-slate-400 font-medium">Закрито</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isRegistered) {
                  setIsAuthModalOpen(true);
                  return;
                }
                handleOpenCreateModal();
              }}
              className="px-5 py-3.5 rounded-2xl bg-brand-green hover:bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-brand-green/20 transition-all cursor-pointer active:scale-95 w-full sm:w-auto shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Подати оголошення</span>
            </button>
          </div>
        </div>

        {/* Filter Navigation Bar */}
        <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Type Switcher Tabs */}
            <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80 w-fit max-w-full overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedType('all')}
                className={`h-9 px-3 sm:px-3.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedType === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span>Всі</span>
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                  selectedType === 'all'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    : 'bg-black/5 dark:bg-white/10 text-slate-500'
                }`}>
                  {items.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedType('order')}
                className={`h-9 px-3 sm:px-3.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedType === 'order'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span>🙋‍♂️ Шукають<span className="hidden sm:inline"> допомогу</span></span>
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                  selectedType === 'order'
                    ? 'bg-white/20 text-white'
                    : 'bg-black/5 dark:bg-white/10 text-slate-500'
                }`}>
                  {orderCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedType('offer')}
                className={`h-9 px-3 sm:px-3.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedType === 'offer'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span>💼 <span className="sm:hidden">Послуги</span><span className="hidden sm:inline">Пропонують послуги</span></span>
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono ${
                  selectedType === 'offer'
                    ? 'bg-white/20 text-white'
                    : 'bg-black/5 dark:bg-white/10 text-slate-500'
                }`}>
                  {offerCount}
                </span>
              </button>
            </div>

            {/* Toggle show completed */}
            <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 select-none cursor-pointer">
              <input
                type="checkbox"
                checked={!showOnlyOpen}
                onChange={(e) => setShowOnlyOpen(!e.target.checked)}
                className="rounded text-brand-green dark:text-emerald-400 focus:ring-0"
              />
              <span>Показувати виконані / закриті</span>
            </label>
          </div>

          {/* Sub-Filters: Search + Subject + Work Type */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-1">
            {/* Search Input (5 cols) */}
            <div className="sm:col-span-5 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Пошук за назвою, предметом або описом..."
                className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Subject Selector (4 cols) */}
            <div className="sm:col-span-4">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green cursor-pointer"
              >
                <option value="all">Всі предмети ({availableSubjects.length})</option>
                {availableSubjects.map(subj => (
                  <option key={subj} value={subj}>{subj}</option>
                ))}
              </select>
            </div>

            {/* Work Type Selector (3 cols) */}
            <div className="sm:col-span-3">
              <select
                value={selectedWorkType}
                onChange={(e) => setSelectedWorkType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green cursor-pointer"
              >
                <option value="all">Всі типи робіт</option>
                {WORK_TYPES.map(wt => (
                  <option key={wt.key} value={wt.key}>{wt.icon} {wt.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Listings Grid */}
      {filteredItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredItems.map(item => {
            const isAuthor = isListingOwner(item);
            const authorLabel = getListingAuthorDisplay(item);
            const isCompleted = item.status === 'completed';
            const isInProgress = item.status === 'in_progress';
            const workTypeObj = WORK_TYPES.find(w => w.key === item.workType) || WORK_TYPES[0];
            const subjectsList = (item.subjects && item.subjects.length > 0)
              ? item.subjects
              : (item.subject ? [item.subject] : ['Загальне']);

            return (
              <div
                key={item.id}
                onClick={() => setViewingDetailItem(item)}
                className={`group rounded-3xl transition-all duration-300 p-5 relative cursor-pointer flex flex-col justify-between space-y-4 overflow-hidden
                  hover:-translate-y-1.5 hover:shadow-2xl
                  ${isCompleted
                    ? 'opacity-65 bg-slate-100/60 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800'
                    : isAuthor
                    ? 'bg-gradient-to-br from-emerald-500/[0.08] via-white to-teal-500/[0.04] dark:from-emerald-950/40 dark:via-slate-900 dark:to-teal-950/30 border-2 border-emerald-500/80 dark:border-emerald-400/80 shadow-lg shadow-emerald-500/10 ring-2 ring-emerald-500/25'
                    : item.type === 'order'
                    ? 'bg-gradient-to-br from-white via-slate-50/80 to-amber-50/20 dark:from-slate-900 dark:via-slate-900/90 dark:to-amber-950/20 border border-slate-200/90 dark:border-slate-800 hover:border-amber-400/80 dark:hover:border-amber-500/60 shadow-md shadow-slate-900/5 dark:shadow-black/40 hover:shadow-amber-500/10'
                    : 'bg-gradient-to-br from-white via-slate-50/80 to-emerald-50/20 dark:from-slate-900 dark:via-slate-900/90 dark:to-emerald-950/20 border border-slate-200/90 dark:border-slate-800 hover:border-emerald-400/80 dark:hover:border-emerald-500/60 shadow-md shadow-slate-900/5 dark:shadow-black/40 hover:shadow-emerald-500/10'
                  }
                `}
              >
                {/* Specular top highlight line */}
                <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/40 dark:via-white/10 to-transparent pointer-events-none" />

                {/* Subtle volumetric corner glow */}
                {isAuthor ? (
                  <div className="absolute -top-10 -right-10 w-28 h-28 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none" />
                ) : item.type === 'order' ? (
                  <div className="absolute -top-10 -right-10 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-amber-500/20 transition-colors" />
                ) : (
                  <div className="absolute -top-10 -right-10 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-emerald-500/20 transition-colors" />
                )}

                {/* Card Top: Type Badge & Status */}
                <div className="space-y-3 relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    {/* Main Type Badge + Work Type */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {item.type === 'order' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[10px] font-extrabold uppercase tracking-wide">
                          <span>🙋‍♂️</span>
                          <span>Замовлення</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-[10px] font-extrabold uppercase tracking-wide">
                          <span>💼</span>
                          <span>Послуга</span>
                        </span>
                      )}

                      {/* Work type badge */}
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 text-[10px] font-bold">
                        {workTypeObj.icon} {workTypeObj.label}
                      </span>
                    </div>

                    {/* Right: Author Highlight Badge + Status */}
                    <div className="flex items-center gap-2 shrink-0">
                      {isAuthor && (
                        <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold text-[10px] tracking-wide shadow-sm flex items-center gap-1 animate-pulse-subtle">
                          <Award className="w-3 h-3" />
                          <span>Ваше</span>
                        </span>
                      )}

                      {isCompleted ? (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 text-[10px] font-bold flex items-center gap-1">
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span>Виконано</span>
                        </span>
                      ) : isInProgress ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-[10px] font-bold">
                          У роботі
                        </span>
                      ) : (
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" title="Активне оголошення" />
                      )}
                    </div>
                  </div>

                  {/* Compact Subject Badge(s) */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 text-xs font-bold shadow-sm">
                      <BookOpen className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      <span className="truncate max-w-[200px]">{subjectsList[0]}</span>
                    </span>
                    {subjectsList.length > 1 && (
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] font-bold">
                        +{subjectsList.length - 1} ще
                      </span>
                    )}
                  </div>

                  {/* Clean Title */}
                  <h3 className={`text-base font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-brand-green dark:group-hover:text-emerald-400 transition-colors ${isCompleted ? 'line-through text-slate-400' : ''}`}>
                    {item.title}
                  </h3>

                  {/* Price & Deadline Banner */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {/* Price Tag */}
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                      <Tag className="w-3 h-3" />
                      <span>{item.price || (item.isNegotiable ? 'Договірна' : 'Безкоштовно')}</span>
                    </div>

                    {/* Deadline Tag */}
                    {item.deadline && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{item.deadline}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer: Author Info & Details Action */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3 relative z-10">
                  {/* Author + Relative/Short Timestamp */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-extrabold text-[11px] flex items-center justify-center shrink-0 shadow-sm">
                      {authorLabel[0]?.toUpperCase() || 'С'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate flex items-center gap-1.5">
                        <span>{authorLabel}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-medium">
                        {formatShortDateTime(item.createdAt)}
                      </div>
                    </div>
                  </div>

                  {/* Quick Telegram Button & Details Link */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasValidTelegram(item.telegramUsername) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenTelegram(item.telegramUsername, item.title);
                        }}
                        className="p-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500 text-sky-600 dark:text-sky-400 hover:text-white transition-all cursor-pointer"
                        title={`Написати @${item.telegramUsername.replace(/^@+/, '')} в Telegram`}
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 group-hover:bg-brand-green group-hover:text-white text-slate-600 dark:text-slate-300 text-[11px] font-bold transition-all shadow-sm">
                      <span>Деталі</span>
                      <ArrowUpRight className="w-3 h-3 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 sm:p-12 text-center text-slate-400 shadow-card space-y-3">
          <ShoppingBag className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto" />
          <div>
            <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">Не знайдено оголошень</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {searchQuery || selectedSubject !== 'all' || selectedWorkType !== 'all' || selectedType !== 'all'
                ? 'За вибраними критеріями оголошень не знайдено. Спробуйте скинути фільтри.'
                : 'Поки що на біржі немає оголошень. Опублікуйте першу заявку або пропозицію за допомогою кнопки «Подати оголошення» вгорі!'}
            </p>
          </div>
          {(searchQuery || selectedSubject !== 'all' || selectedWorkType !== 'all' || selectedType !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedSubject('all');
                setSelectedWorkType('all');
                setSelectedType('all');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold text-xs transition-all cursor-pointer mt-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Скинути фільтри</span>
            </button>
          )}
        </div>
      )}

      {/* Create / Edit Listing Modal */}
      <BottomSheetModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setEditingListing(null);
          setListingError(null);
          setIsCreateModalOpen(false);
        }}
        maxWidthClass="max-w-xl"
        zIndexClass="z-[140]"
        ariaLabel={editingListing ? 'Редагувати оголошення' : 'Нове оголошення на біржі'}
      >
        <div className="p-5 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto">
          {/* Modal Header */}
          <div data-sheet-header="true" className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 select-none">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-brand-green/10 text-brand-green dark:text-emerald-400 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editingListing ? 'Редагувати оголошення' : 'Нове оголошення на біржі'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingListing(null);
                setListingError(null);
                setIsCreateModalOpen(false);
              }}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-3.5">
              {listingError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold">
                  {listingError}
                </div>
              )}
              {/* Type Switcher (Compact Segmented Buttons) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Тип оголошення <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormType('order')}
                    className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      formType === 'order'
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-extrabold shadow-sm'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span className="text-lg">🙋‍♂️</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight">Шукаю виконавця</div>
                      <div className="text-[10px] opacity-75 truncate">Потрібно зробити роботу</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormType('offer')}
                    className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                      formType === 'offer'
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-extrabold shadow-sm'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span className="text-lg">💼</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight">Пропоную послуги</div>
                      <div className="text-[10px] opacity-75 truncate">Можу закрити предмети</div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Заголовок оголошення <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={formType === 'order' ? 'Наприклад: Лабораторні 2-4 з Комп\'ютерної графіки' : 'Наприклад: Закриваю будь-які лабораторні з баз даних'}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  required
                />
              </div>

              {/* Collapsible Accordion: Subjects / Disciplines */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Предмети / Дисципліни
                  </label>
                  <span className="text-[10px] font-bold text-brand-green dark:text-emerald-400">
                    {formSubjects.length > 0 ? `Обрано: ${formSubjects.length}` : 'Можна обрати декілька'}
                  </span>
                </div>

                {/* Accordion Trigger Button */}
                <button
                  type="button"
                  onClick={() => setIsSubjectsAccordionOpen(prev => !prev)}
                  className="w-full px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 hover:border-brand-green/60 dark:hover:border-brand-green/60 flex items-center justify-between gap-2 text-xs font-bold transition-all cursor-pointer group shadow-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BookOpen className="w-4 h-4 text-blue-500 shrink-0" />
                    <span className="text-slate-700 dark:text-slate-200 truncate">
                      {formSubjects.length === 0
                        ? 'Оберіть предмети зі списку (натисніть щоб розгорнути)'
                        : `Обрано предметів: ${formSubjects.length} (${formSubjects.slice(0, 2).join(', ')}${formSubjects.length > 2 ? '...' : ''})`}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200">
                    <span className="text-[11px] font-medium hidden sm:inline">
                      {isSubjectsAccordionOpen ? 'Згорнути' : 'Розгорнути'}
                    </span>
                    {isSubjectsAccordionOpen ? (
                      <ChevronUp className="w-4 h-4 text-brand-green dark:text-emerald-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {/* Accordion Expanded Panel */}
                {isSubjectsAccordionOpen && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5 animate-mac-tab">
                    {/* Search inside modal */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={subjectModalSearch}
                        onChange={(e) => setSubjectModalSearch(e.target.value)}
                        placeholder="Швидкий пошук предмета..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                      />
                    </div>

                    {/* Chips list */}
                    <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                      {filteredModalSubjects.map(subj => {
                        const isSelected = formSubjects.includes(subj);
                        return (
                          <button
                            key={subj}
                            type="button"
                            onClick={() => handleToggleFormSubject(subj)}
                            className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all flex items-center justify-start text-left gap-1.5 cursor-pointer select-none ${
                              isSelected
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <span className="text-left leading-snug break-words">{subj}</span>
                            {isSelected && <Check className="w-3 h-3 ml-0.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {/* Custom subject input */}
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center gap-2">
                      <input
                        type="text"
                        value={customSubjectInput}
                        onChange={(e) => setCustomSubjectInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomSubject();
                          }
                        }}
                        placeholder="Додати свій предмет або тему..."
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddCustomSubject()}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-brand-green hover:text-white text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Додати</span>
                      </button>
                    </div>

                    {/* Collapse Button */}
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => setIsSubjectsAccordionOpen(false)}
                        className="text-[11px] font-bold text-brand-green dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        ✓ Готово (згорнути список)
                      </button>
                    </div>
                  </div>
                )}

                {/* Selected subjects summary pills (visible when accordion is collapsed) */}
                {!isSubjectsAccordionOpen && formSubjects.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {formSubjects.map(s => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-blue-500/15 text-blue-700 dark:text-blue-300 text-[11px] font-extrabold border border-blue-500/30"
                      >
                        <span className="truncate max-w-[200px]">{s}</span>
                        <X 
                          className="w-3 h-3 cursor-pointer hover:text-rose-500 transition-colors shrink-0" 
                          onClick={() => handleToggleFormSubject(s)}
                        />
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Work Type & Price & Deadline in 3 Columns */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Work Type */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Тип завдання
                  </label>
                  <select
                    value={formWorkType}
                    onChange={(e) => setFormWorkType(e.target.value as MarketplaceWorkType)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green cursor-pointer"
                  >
                    {WORK_TYPES.map(wt => (
                      <option key={wt.key} value={wt.key}>{wt.icon} {wt.label}</option>
                    ))}
                  </select>
                </div>

                {/* Price */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Вартість
                    </label>
                    <label className="text-[10px] text-slate-400 flex items-center gap-1 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formIsNegotiable}
                        onChange={(e) => setFormIsNegotiable(e.target.checked)}
                        className="rounded text-brand-green dark:text-emerald-400 focus:ring-0"
                      />
                      <span>Договірна</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder="300 грн"
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  />
                </div>

                {/* Deadline */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Термін (дедлайн)
                  </label>
                  <input
                    type="text"
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                    placeholder="До п'ятниці, 2 дні"
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              {/* Detailed Description */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Детальний опис <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Опишіть суть завдання, вимоги викладача, що потрібно написати..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green resize-none"
                  required
                />
              </div>

              {/* Telegram Username */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ваш Telegram для зв&apos;язку
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs">@</span>
                  <input
                    type="text"
                    value={formTelegram.replace(/^@+/, '')}
                    onChange={(e) => setFormTelegram(e.target.value)}
                    placeholder="username"
                    className="w-full pl-8 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green font-mono"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  За цим юзернеймом студенти писатимуть вам прямо в особисті повідомлення в Telegram.
                </p>
              </div>

              {/* Anonymous Checkbox */}
              <div>
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsAnonymous}
                    onChange={(e) => setFormIsAnonymous(e.target.checked)}
                    className="rounded text-brand-green dark:text-emerald-400 focus:ring-0"
                  />
                  <span>Опублікувати анонімно (ваше ім'я в системі буде приховано)</span>
                </label>
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingListing}
                  className="px-5 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-600 disabled:opacity-50 text-white font-extrabold text-xs transition-all shadow-md shadow-brand-green/20 cursor-pointer active:scale-95"
                >
                  {isSubmittingListing
                    ? 'Збереження...'
                    : editingListing
                      ? 'Зберегти зміни'
                      : 'Опублікувати оголошення'}
                </button>
              </div>
            </form>
        </div>
      </BottomSheetModal>

      {/* Listing Detail Modal ("всередині карточки") */}
      <BottomSheetModal
        isOpen={Boolean(viewingDetailItem)}
        onClose={() => setViewingDetailItem(null)}
        maxWidthClass="max-w-xl"
        zIndexClass="z-[140]"
        ariaLabel="Деталі оголошення"
      >
        {viewingDetailItem && (
          <div className="p-6 sm:p-7 space-y-5 max-h-[85vh] overflow-y-auto">
            {/* Modal Header */}
            <div data-sheet-header="true" className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5 select-none">
              <div className="flex items-center gap-2 flex-wrap">
                {viewingDetailItem.type === 'order' ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 text-xs font-extrabold uppercase tracking-wide">
                    <span>🙋‍♂️</span>
                    <span>Шукаю виконавця</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 text-xs font-extrabold uppercase tracking-wide">
                    <span>💼</span>
                    <span>Пропоную послуги</span>
                  </span>
                )}

                {(() => {
                  const wt = WORK_TYPES.find(w => w.key === viewingDetailItem.workType) || WORK_TYPES[0];
                  return (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold">
                      {wt.icon} {wt.label}
                    </span>
                  );
                })()}

                {isListingOwner(viewingDetailItem) && (
                  <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-extrabold text-[11px] tracking-wide shadow-sm flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" />
                    <span>Ваше оголошення</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setViewingDetailItem(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Title & Status */}
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-tight">
                  {viewingDetailItem.title}
                </h2>
                {viewingDetailItem.status === 'completed' ? (
                  <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs font-bold flex items-center gap-1 shrink-0">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Виконано</span>
                  </span>
                ) : viewingDetailItem.status === 'in_progress' ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300 text-xs font-extrabold border border-amber-200 dark:border-amber-800/60 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span>У роботі</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-xs font-extrabold border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Активне</span>
                  </span>
                )}
              </div>

              {/* All Subjects List */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {((viewingDetailItem.subjects && viewingDetailItem.subjects.length > 0)
                  ? viewingDetailItem.subjects
                  : (viewingDetailItem.subject ? [viewingDetailItem.subject] : ['Загальне'])
                ).map((subj, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 text-xs font-black shadow-sm"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span>{subj}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Price & Deadline Cards */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 space-y-1">
                <div className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                  <Tag className="w-3 h-3" />
                  <span>Вартість</span>
                </div>
                <div className="text-sm sm:text-base font-black text-emerald-800 dark:text-emerald-200">
                  {viewingDetailItem.price || (viewingDetailItem.isNegotiable ? 'Договірна' : 'Безкоштовно')}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80 space-y-1">
                <div className="text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Термін (дедлайн)</span>
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-200">
                  {viewingDetailItem.deadline || 'Без чіткого дедлайну'}
                </div>
              </div>
            </div>

            {/* Full Detailed Description */}
            <div className="space-y-1.5 pt-1">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Опис завдання / умов:
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/80 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line font-sans">
                {viewingDetailItem.description}
              </div>
            </div>

            {/* Author info & Exact Timestamp */}
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-brand-green/15 text-brand-green dark:text-emerald-400 font-black text-sm flex items-center justify-center shrink-0">
                  {getListingAuthorDisplay(viewingDetailItem)[0]?.toUpperCase() || 'С'}
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {getListingAuthorDisplay(viewingDetailItem)}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>Створено: {formatExactDateTime(viewingDetailItem.createdAt)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Direct Telegram Action */}
            {hasValidTelegram(viewingDetailItem.telegramUsername) ? (
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleOpenTelegram(viewingDetailItem.telegramUsername, viewingDetailItem.title)}
                  className="flex-1 py-3 px-4 rounded-2xl bg-sky-500 hover:bg-sky-600 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-sky-500/20 active:scale-[0.98] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Написати в Telegram (@{viewingDetailItem.telegramUsername.replace(/^@+/, '')})</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => handleCopyTelegram(e, viewingDetailItem.telegramUsername, viewingDetailItem.id)}
                  className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  title="Скопіювати юзернейм"
                >
                  {copiedTgId === viewingDetailItem.id ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-500" />
                      <span className="text-emerald-500 font-bold">Скопійовано!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-400" />
                      <span>Скопіювати</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 text-xs text-slate-500 dark:text-slate-400 text-center">
                Автор не вказав Telegram-контакт.
              </div>
            )}

            {/* Management Controls inside Detail Modal (Author or Admin) */}
            {(() => {
              const isDetailAuthor = isListingOwner(viewingDetailItem);
              const canDetailManage = isDetailAuthor || isAdmin;
              if (!canDetailManage) return null;

              const currentStatus = viewingDetailItem.status;

              const handleStatusSelect = (nextStatus: MarketplaceStatus) => {
                if (nextStatus === currentStatus) return;
                Promise.resolve(onToggleStatus(viewingDetailItem.id, nextStatus))
                  .then(() => {
                    setViewingDetailItem(prev => prev ? { ...prev, status: nextStatus } : null);
                  })
                  .catch((err) => {
                    alert(err instanceof Error ? err.message : 'Не вдалося оновити статус');
                  });
              };

              return (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-400">
                      {isDetailAuthor ? 'Ваше оголошення' : 'Керування (Модератор)'}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['open', 'in_progress', 'completed'] as MarketplaceStatus[]).map((st) => {
                        const label = st === 'open' ? 'Активне' : st === 'in_progress' ? 'У роботі' : 'Виконано';
                        const active = currentStatus === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleStatusSelect(st)}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                              active
                                ? st === 'completed'
                                  ? 'bg-emerald-600 text-white'
                                  : st === 'in_progress'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-brand-green text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(viewingDetailItem)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Редагувати</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Видалити оголошення «${viewingDetailItem.title}»?`)) {
                          Promise.resolve(onDeleteListing(viewingDetailItem.id))
                            .then(() => setViewingDetailItem(null))
                            .catch((err) => alert(err instanceof Error ? err.message : 'Не вдалося видалити оголошення'));
                        }
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-colors cursor-pointer"
                      title="Видалити оголошення"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Видалити</span>
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </BottomSheetModal>
      {/* Auth Required Modal */}
      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onNavigateProfile={onNavigateProfile}
        actionDescription="Щоб публікувати оголошення на біржі (замовлення або допомогу з роботами) та керувати ними, вам потрібен зареєстрований студентський профіль."
      />
    </div>
  );
};
