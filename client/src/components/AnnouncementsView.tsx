import React, { useMemo, useState } from 'react';
import {
  Megaphone,
  Plus,
  Search,
  Pin,
  Edit3,
  Trash2,
  X,
  Check,
  Clock,
  AlertTriangle,
  Flame,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { AnnouncementPriority, GroupAnnouncement } from '../types';
import { BottomSheetModal } from './BottomSheetModal';

interface AnnouncementsViewProps {
  announcements: GroupAnnouncement[];
  canManage: boolean;
  onCreateAnnouncement: (data: {
    title: string;
    content: string;
    priority: AnnouncementPriority;
    isPinned: boolean;
  }) => Promise<void>;
  onUpdateAnnouncement: (
    id: string,
    updates: Partial<{
      title: string;
      content: string;
      priority: AnnouncementPriority;
      isPinned: boolean;
    }>
  ) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
}

const PRIORITY_META: Record<
  AnnouncementPriority,
  { label: string; badgeCls: string; borderCls: string; icon: React.ComponentType<{ className?: string }> }
> = {
  urgent: {
    label: 'Терміново',
    badgeCls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    borderCls: 'border-rose-500/35 ring-1 ring-rose-500/15',
    icon: Flame,
  },
  important: {
    label: 'Важливо',
    badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    borderCls: 'border-amber-500/35',
    icon: AlertTriangle,
  },
  normal: {
    label: 'Інформація',
    badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    borderCls: 'border-slate-200/80 dark:border-slate-800',
    icon: Info,
  },
};

function formatDateUk(ts: number): string {
  if (!ts) return '';
  return new Date(ts).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  announcements,
  canManage,
  onCreateAnnouncement,
  onUpdateAnnouncement,
  onDeleteAnnouncement,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPriority, setFilterPriority] = useState<'all' | 'pinned' | AnnouncementPriority>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<GroupAnnouncement | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('important');
  const [isPinned, setIsPinned] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return announcements.filter((a) => {
      if (filterPriority === 'pinned' && !a.isPinned) return false;
      if (
        (filterPriority === 'normal' || filterPriority === 'important' || filterPriority === 'urgent') &&
        a.priority !== filterPriority
      ) {
        return false;
      }
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q) ||
        a.authorNickname.toLowerCase().includes(q)
      );
    });
  }, [announcements, searchQuery, filterPriority]);

  const openCreate = () => {
    setEditingItem(null);
    setTitle('');
    setContent('');
    setPriority('important');
    setIsPinned(false);
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEdit = (item: GroupAnnouncement) => {
    setEditingItem(item);
    setTitle(item.title);
    setContent(item.content);
    setPriority(item.priority);
    setIsPinned(item.isPinned);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Вкажіть заголовок оголошення');
      return;
    }
    setIsSaving(true);
    setFormError(null);
    try {
      if (editingItem) {
        await onUpdateAnnouncement(editingItem.id, {
          title: title.trim(),
          content: content.trim(),
          priority,
          isPinned,
        });
      } else {
        await onCreateAnnouncement({
          title: title.trim(),
          content: content.trim(),
          priority,
          isPinned,
        });
      }
      setIsModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Не вдалося зберегти оголошення');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header Banner */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-7 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-green to-emerald-700 text-white flex items-center justify-center shadow-lg shadow-brand-green/25 shrink-0">
              <Megaphone className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white leading-tight">
                Оголошення групи
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Важливі новини, переноси пар та повідомлення, які одразу видно на головному екрані
              </p>
            </div>
          </div>

          {canManage ? (
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm shadow-brand-green/20 flex items-center gap-1.5 active:scale-95 shrink-0 self-start md:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Нове оголошення</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-semibold shrink-0 self-start md:self-auto">
              <ShieldCheck className="w-4 h-4 text-brand-green dark:text-emerald-400" />
              <span>Публікують модератори та власник</span>
            </div>
          )}
        </div>

        {/* Search & Filters */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Пошук по оголошеннях..."
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 overflow-x-auto">
            {(
              [
                { id: 'all', label: `Усі (${announcements.length})` },
                { id: 'pinned', label: 'Закріплені' },
                { id: 'urgent', label: 'Термінові' },
                { id: 'important', label: 'Важливі' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterPriority(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                  filterPriority === f.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Announcements List */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-card space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 flex items-center justify-center mx-auto">
            <Megaphone className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">
            {searchQuery ? 'Нічого не знайдено' : 'Поки що немає оголошень'}
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {searchQuery
              ? 'Спробуйте змінити запит або скинути фільтр.'
              : 'Важливі оголошення від модераторів та старости автоматично з’являться тут і в огляді групи.'}
          </p>
          {canManage && !searchQuery && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Створити перше оголошення</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => {
            const meta = PRIORITY_META[item.priority] || PRIORITY_META.normal;
            const PIcon = meta.icon;

            return (
              <article
                key={item.id}
                className={`rounded-3xl bg-white dark:bg-slate-900 border p-5 sm:p-6 shadow-card transition-all min-w-0 overflow-hidden ${meta.borderCls}`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${meta.badgeCls}`}>
                      <PIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{meta.label}</span>
                    </span>
                    {item.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        <Pin className="w-3 h-3" />
                        <span>Закріплено</span>
                      </span>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1 text-slate-400 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onUpdateAnnouncement(item.id, { isPinned: !item.isPinned })}
                        className={`p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
                          item.isPinned ? 'text-amber-500' : 'hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                        title={item.isPinned ? 'Відкріпити' : 'Закріпити вгорі'}
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
                        title="Редагувати"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Видалити оголошення "${item.title}"?`)) {
                            void onDeleteAnnouncement(item.id);
                          }
                        }}
                        className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 transition-colors"
                        title="Видалити"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug break-words [overflow-wrap:anywhere]">
                  {item.title}
                </h3>

                {item.content && (
                  <div className="mt-3 p-4 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap break-words [overflow-wrap:anywhere] leading-relaxed">
                    {item.content}
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-full">
                    Автор: {item.authorNickname}
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    {formatDateUk(item.createdAt)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <BottomSheetModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maxWidthClass="max-w-lg"
        ariaLabel={editingItem ? 'Редагувати оголошення' : 'Створити оголошення'}
      >
        <div data-sheet-header="true" className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                {editingItem ? 'Редагувати оголошення' : 'Нове оголошення'}
              </h3>
              <p className="text-xs text-slate-400">Побачать усі учасники групи в реальному часі</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(false)}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4 overflow-y-auto flex-1">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-semibold text-rose-500">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Заголовок оголошення *
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="напр. Важливо: перенесення іспиту або збір документів"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Важливість
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['normal', 'important', 'urgent'] as AnnouncementPriority[]).map((p) => {
                const m = PRIORITY_META[p];
                const Icon = m.icon;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      priority === p
                        ? `${m.badgeCls} ring-1 ring-current`
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Текст оголошення
            </label>
            <textarea
              rows={5}
              maxLength={5000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Деталі, час, аудиторія, посилання або інструкція для групи..."
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-none focus:border-brand-green resize-y leading-relaxed"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="w-4 h-4 rounded text-brand-green dark:text-emerald-400 focus:ring-brand-green border-slate-300"
            />
            <Pin className="w-3.5 h-3.5 text-amber-500" />
            <span>Закріпити вгорі списку оголошень</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-brand-green hover:bg-emerald-700 flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{isSaving ? 'Збереження...' : editingItem ? 'Зберегти' : 'Опублікувати'}</span>
            </button>
          </div>
        </form>
      </BottomSheetModal>
    </div>
  );
};
