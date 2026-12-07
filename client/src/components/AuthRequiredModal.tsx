import React from 'react';
import { ShieldAlert, UserPlus, ArrowRight, X, ShieldCheck } from 'lucide-react';
import { BottomSheetModal } from './BottomSheetModal';

interface AuthRequiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateProfile?: () => void;
  title?: string;
  actionDescription?: string;
}

export const AuthRequiredModal: React.FC<AuthRequiredModalProps> = ({
  isOpen,
  onClose,
  onNavigateProfile,
  title = 'Потрібен студентський акаунт',
  actionDescription = 'Щоб оцінювати викладачів, ставити лайки/дизлайки, писати відгуки або публікувати оголошення на біржі, вам потрібен зареєстрований профіль.',
}) => {
  if (!isOpen) return null;

  const handleGoToProfile = () => {
    onClose();
    if (onNavigateProfile) {
      onNavigateProfile();
    }
  };

  return (
    <BottomSheetModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-md"
      zIndexClass="z-[150]"
      ariaLabel={title}
    >
      <div className="p-6 sm:p-7 space-y-5 overflow-y-auto custom-scrollbar flex-1">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3.5 pr-8">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-500 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-snug">
              {title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Дія доступна лише для зареєстрованих студентів
            </p>
          </div>
        </div>

        {/* Action description text */}
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {actionDescription}
        </p>

        {/* Where and How instructions */}
        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 text-xs">
            <ShieldCheck className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />
            <span>Як отримати повний доступ:</span>
          </div>

          <div className="space-y-2 text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-brand-green/15 text-brand-green dark:text-emerald-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div>
                Натисніть кнопку входу нижче, щоб перейти на сторінку авторизації <strong>UniHub v2</strong>.
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-brand-green/15 text-brand-green dark:text-emerald-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div>
                Увійдіть за 10 секунд через <strong>Google</strong>, <strong>Telegram</strong> або створіть акаунт за <strong>Email</strong>.
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-brand-green/15 text-brand-green dark:text-emerald-400 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <div>
                Після входу ви зможете створити простір своєї групи або приєднатися за кодом запрошення.
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleGoToProfile}
            className="w-full sm:flex-1 py-2.5 px-4 rounded-xl bg-brand-green hover:bg-emerald-600 text-white font-bold text-xs transition-all shadow-md shadow-brand-green/20 flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            <UserPlus className="w-4 h-4" />
            <span>Увійти або зареєструватися</span>
            <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
          >
            Зрозуміло
          </button>
        </div>
      </div>
    </BottomSheetModal>
  );
};
