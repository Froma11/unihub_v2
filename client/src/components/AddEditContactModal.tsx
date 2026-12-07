import React, { useState, useEffect } from 'react';
import { 
  X, 
  User, 
  Phone, 
  Mail, 
  Send, 
  Building2, 
  FileText, 
  Pin, 
  Check, 
  Tag 
} from 'lucide-react';
import { ImportantContact, ContactCategory } from '../types';
import { BottomSheetModal } from './BottomSheetModal';

interface AddEditContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  contactToEdit: ImportantContact | null;
  onSave: (contact: ImportantContact | Omit<ImportantContact, 'id'>) => void;
}

const CATEGORY_OPTIONS: { id: ContactCategory; label: string }[] = [
  { id: 'dean', label: 'Деканат' },
  { id: 'starosta', label: 'Староста' },
  { id: 'curator', label: 'Куратор' },
  { id: 'teacher', label: 'Викладач' },
  { id: 'dorm', label: 'Гуртожиток' },
  { id: 'administration', label: 'Адміністрація / Бухгалтерія' },
  { id: 'medical', label: 'Медпункт' },
  { id: 'other', label: 'Інше' },
];

export const AddEditContactModal: React.FC<AddEditContactModalProps> = ({
  isOpen,
  onClose,
  contactToEdit,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [category, setCategory] = useState<ContactCategory>('dean');
  const [phone, setPhone] = useState('');
  const [secondaryPhone, setSecondaryPhone] = useState('');
  const [email, setEmail] = useState('');
  const [telegram, setTelegram] = useState('');
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState('');
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    if (contactToEdit) {
      setName(contactToEdit.name);
      setRole(contactToEdit.role);
      setCategory(contactToEdit.category || 'dean');
      setPhone(contactToEdit.phone);
      setSecondaryPhone(contactToEdit.secondaryPhone || '');
      setEmail(contactToEdit.email || '');
      setTelegram(contactToEdit.telegram || '');
      setRoom(contactToEdit.room || '');
      setNotes(contactToEdit.notes || '');
      setIsPinned(!!contactToEdit.isPinned);
    } else {
      setName('');
      setRole('');
      setCategory('dean');
      setPhone('');
      setSecondaryPhone('');
      setEmail('');
      setTelegram('');
      setRoom('');
      setNotes('');
      setIsPinned(false);
    }
  }, [contactToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      alert('Будь ласка, введіть ім’я/назву та основний номер телефону');
      return;
    }

    const payload = {
      name: name.trim(),
      role: role.trim() || 'Контакт',
      category,
      phone: phone.trim(),
      secondaryPhone: secondaryPhone.trim() || undefined,
      email: email.trim() || undefined,
      telegram: telegram.trim() || undefined,
      room: room.trim() || undefined,
      notes: notes.trim() || undefined,
      isPinned,
    };

    if (contactToEdit) {
      onSave({
        ...payload,
        id: contactToEdit.id,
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
      maxWidthClass="max-w-lg"
      ariaLabel={contactToEdit ? 'Редагувати контакт' : 'Додати новий контакт'}
    >
      {/* Header */}
      <div data-sheet-header="true" className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 flex items-center justify-center">
              <Phone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                {contactToEdit ? 'Редагувати контакт' : 'Додати новий контакт'}
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Телефон, деканат, куратор або староста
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1">
          
          {/* Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Ім'я або Назва підрозділу *
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="напр. Деканат ФІОТ або Іваненко О.П."
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
              />
            </div>
          </div>

          {/* Role & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Посада / Роль
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="напр. Заступник декана"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Категорія
              </label>
              <div className="relative">
                <Tag className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ContactCategory)}
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
                >
                  {CATEGORY_OPTIONS.map(opt => (
                    <option key={opt.id} value={opt.id}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Primary & Secondary Phone */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Основний телефон *
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-green dark:text-emerald-400" />
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+38 (044) 123-45-67"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Додатковий телефон
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={secondaryPhone}
                  onChange={(e) => setSecondaryPhone(e.target.value)}
                  placeholder="+38 (050) ..."
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>
          </div>

          {/* Telegram & Email */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Telegram (нікнейм або лінк)
              </label>
              <div className="relative">
                <Send className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#229ED9]" />
                <input
                  type="text"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  placeholder="@username або https://t.me/..."
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@univ.edu.ua"
                  className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
                />
              </div>
            </div>
          </div>

          {/* Cabinet / Location */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Кабінет / Аудиторія / Корпус
            </label>
            <div className="relative">
              <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="напр. Головний корпус, каб. 312"
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green"
              />
            </div>
          </div>

          {/* Notes & Working Hours */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Коментар або Години прийому
            </label>
            <div className="relative">
              <FileText className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Години прийому, деталі або дні консультацій..."
                className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-brand-green resize-none"
              />
            </div>
          </div>

          {/* Pinned toggle */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="contact-pinned"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="w-4 h-4 rounded text-brand-green dark:text-emerald-400 focus:ring-brand-green border-slate-300"
            />
            <label htmlFor="contact-pinned" className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1 cursor-pointer">
              <Pin className="w-3.5 h-3.5 text-amber-500" />
              <span>Закріпити контакт у верхньому списку</span>
            </label>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-brand-green hover:bg-emerald-700 transition-colors flex items-center gap-1.5 shadow-sm shadow-brand-green/20"
            >
              <Check className="w-4 h-4" />
              <span>{contactToEdit ? 'Зберегти зміни' : 'Додати контакт'}</span>
            </button>
          </div>

        </form>
    </BottomSheetModal>
  );
};
