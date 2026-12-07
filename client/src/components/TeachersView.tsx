import React, { useState, useMemo, useRef } from 'react';
import { 
  GraduationCap, 
  ThumbsUp, 
  ThumbsDown, 
  MessageSquare, 
  Mail, 
  Send, 
  Phone, 
  MapPin, 
  Award, 
  Search, 
  ArrowLeft, 
  Edit3, 
  Trash2, 
  Check, 
  Camera, 
  Copy, 
  X,
  MessageCircle,
  UserPlus,
  UserCheck,
  Lock
} from 'lucide-react';
import { TeacherProfile } from '../types';
import { AuthRequiredModal } from './AuthRequiredModal';
import { BottomSheetModal } from './BottomSheetModal';
import { openTelegramChat } from '../utils/telegram';

interface TeachersViewProps {
  teachers: TeacherProfile[];
  currentUserId?: string;
  currentUserNickname?: string;
  isRegistered?: boolean;
  onNavigateProfile?: () => void;
  isAdmin?: boolean;
  onToggleLike: (teacherId: string, voterId: string) => void | Promise<unknown>;
  onToggleDislike: (teacherId: string, voterId: string) => void | Promise<unknown>;
  onAddComment: (
    teacherId: string, 
    comment: { 
      text: string; 
      rating?: 'like' | 'dislike' | 'neutral'; 
      authorNickname?: string; 
      authorId?: string;
      isAnonymous?: boolean;
    }
  ) => void | Promise<unknown>;
  onDeleteComment: (teacherId: string, commentId: string) => void | Promise<unknown>;
  onUpdateTeacher: (teacherId: string, updates: Partial<TeacherProfile>) => void | Promise<unknown>;
  onAddTeacher?: (data: {
    name: string;
    fullName?: string;
    avatarUrl?: string;
    department?: string;
    email?: string;
    phone?: string;
    telegram?: string;
    viber?: string;
    office?: string;
    notes?: string;
    subjects?: string[];
  }) => void | Promise<unknown>;
  onDeleteTeacher?: (teacherId: string) => void | Promise<unknown>;
}

// Generate consistent beautiful gradient colors based on teacher name
function getAvatarGradient(name: string): string {
  const gradients = [
    'from-emerald-500 to-teal-600',
    'from-blue-500 to-indigo-600',
    'from-violet-500 to-purple-600',
    'from-amber-500 to-orange-600',
    'from-rose-500 to-pink-600',
    'from-cyan-500 to-blue-600',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
}

// Extract initials (e.g. "Безуб Володимир Миколайович" -> "БВ", "Коваленко О.В." -> "КО")
function getTeacherInitials(name: string): string {
  if (!name) return 'В';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffSec < 60) return 'Тільки що';
  if (diffMin < 60) return `${diffMin} хв тому`;
  if (diffHour < 24) return `${diffHour} год тому`;
  if (diffDay === 1) return 'Вчора';
  if (diffDay < 7) return `${diffDay} дн тому`;

  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${d.getFullYear()}`;
}

// Compress avatar image to max 200x200 WebP/JPEG (compact size ~8-15KB)
function compressImageFile(file: File, callback: (dataUrl: string) => void) {
  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_SIZE = 200;
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > MAX_SIZE) {
          height = Math.round((height * MAX_SIZE) / width);
          width = MAX_SIZE;
        }
      } else {
        if (height > MAX_SIZE) {
          width = Math.round((width * MAX_SIZE) / height);
          height = MAX_SIZE;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        let dataUrl = '';
        try {
          const webp = canvas.toDataURL('image/webp', 0.72);
          if (webp.startsWith('data:image/webp')) {
            dataUrl = webp;
          }
        } catch {}
        if (!dataUrl) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        }
        callback(dataUrl);
      }
    };
    img.src = event.target?.result as string;
  };
  reader.readAsDataURL(file);
}

export const TeachersView: React.FC<TeachersViewProps> = ({
  teachers,
  currentUserId = 'anon-device',
  currentUserNickname = 'Студент',
  isRegistered = false,
  onNavigateProfile,
  isAdmin = false,
  onToggleLike,
  onToggleDislike,
  onAddComment,
  onDeleteComment,
  onUpdateTeacher,
  onAddTeacher,
  onDeleteTeacher,
}) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<'rating' | 'comments' | 'name'>('rating');

  // Auth requirement modal state
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authActionDesc, setAuthActionDesc] = useState<string | undefined>(undefined);

  const checkAuth = (actionDescription: string): boolean => {
    if (!isRegistered) {
      setAuthActionDesc(actionDescription);
      setIsAuthModalOpen(true);
      return false;
    }
    return true;
  };

  // Active teacher
  const activeTeacher = useMemo(() => {
    if (!selectedTeacherId) return null;
    return teachers.find(t => t.id === selectedTeacherId) || null;
  }, [teachers, selectedTeacherId]);

  // Modals for editing active teacher
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editSubjects, setEditSubjects] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editTelegram, setEditTelegram] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editOffice, setEditOffice] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Add Teacher modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addFullName, setAddFullName] = useState('');
  const [addDepartment, setAddDepartment] = useState('');
  const [addSubjects, setAddSubjects] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addTelegram, setAddTelegram] = useState('');
  const [addPhone, setAddPhone] = useState('');
  const [addOffice, setAddOffice] = useState('');
  const [addNotes, setAddNotes] = useState('');
  const [addAvatarUrl, setAddAvatarUrl] = useState<string | undefined>(undefined);
  const addFileInputRef = useRef<HTMLInputElement>(null);

  // New Comment state
  const [commentText, setCommentText] = useState('');
  const [commentRating, setCommentRating] = useState<'like' | 'dislike' | 'neutral'>('like');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [isSavingTeacher, setIsSavingTeacher] = useState(false);
  const [teacherActionError, setTeacherActionError] = useState<string | null>(null);

  // Avatar upload ref for active teacher
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filtered and sorted teachers list
  const filteredTeachers = useMemo(() => {
    return teachers
      .filter(t => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        const matchName = t.name.toLowerCase().includes(q) || (t.fullName && t.fullName.toLowerCase().includes(q));
        const matchSubject = t.subjects.some(s => s.toLowerCase().includes(q));
        const matchDep = t.department?.toLowerCase().includes(q);
        return matchName || matchSubject || matchDep;
      })
      .sort((a, b) => {
        const aLikes = a.likes?.length || 0;
        const bLikes = b.likes?.length || 0;
        const aDislikes = a.dislikes?.length || 0;
        const bDislikes = b.dislikes?.length || 0;
        const aScore = aLikes - aDislikes;
        const bScore = bLikes - bDislikes;

        if (sortMode === 'rating') {
          if (bScore !== aScore) return bScore - aScore;
          return bLikes - aLikes;
        }
        if (sortMode === 'comments') {
          return (b.comments?.length || 0) - (a.comments?.length || 0);
        }
        return a.name.localeCompare(b.name, 'uk');
      });
  }, [teachers, searchQuery, sortMode]);

  // Copy helper
  const handleCopy = (text: string, field: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Open Edit Modal with pre-filled teacher details
  const handleOpenEdit = (t: TeacherProfile) => {
    if (!isAdmin) return;
    if (!checkAuth('щоб редагувати контактні дані або поради про викладача')) return;
    setTeacherActionError(null);
    setEditFullName(t.fullName || t.name);
    setEditDepartment(t.department || '');
    setEditSubjects(t.subjects ? t.subjects.join(', ') : '');
    setEditEmail(t.email || '');
    setEditTelegram(t.telegram || '');
    setEditPhone(t.phone || '');
    setEditOffice(t.office || '');
    setEditNotes(t.notes || '');
    setIsEditModalOpen(true);
  };

  // Save Teacher edits
  const handleSaveTeacherEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTeacher || !isAdmin) return;

    const parsedSubjects = editSubjects
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    setIsSavingTeacher(true);
    setTeacherActionError(null);
    try {
      await Promise.resolve(
        onUpdateTeacher(activeTeacher.id, {
          fullName: editFullName.trim(),
          name: editFullName.trim(),
          department: editDepartment.trim(),
          subjects: parsedSubjects,
          email: editEmail.trim(),
          telegram: editTelegram.trim(),
          phone: editPhone.trim(),
          office: editOffice.trim(),
          notes: editNotes.trim(),
        })
      );
      setIsEditModalOpen(false);
    } catch (err) {
      setTeacherActionError(err instanceof Error ? err.message : 'Не вдалося зберегти зміни');
    } finally {
      setIsSavingTeacher(false);
    }
  };

  // Avatar file upload for active teacher
  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) return;
    const file = e.target.files?.[0];
    if (!file || !activeTeacher) return;
    compressImageFile(file, (compressedDataUrl) => {
      Promise.resolve(onUpdateTeacher(activeTeacher.id, { avatarUrl: compressedDataUrl })).catch((err) => {
        alert(err instanceof Error ? err.message : 'Не вдалося оновити фото');
      });
    });
    e.target.value = '';
  };

  // Avatar file upload for newly created teacher
  const handleAddAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressImageFile(file, (compressedDataUrl) => {
      setAddAvatarUrl(compressedDataUrl);
    });
    e.target.value = '';
  };

  // Create new teacher
  const handleCreateTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const rawName = addFullName.trim();
    if (!rawName) return;

    const parsedSubjects = addSubjects
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    setIsSavingTeacher(true);
    setTeacherActionError(null);
    try {
      await Promise.resolve(
        onAddTeacher?.({
          name: rawName,
          fullName: rawName,
          avatarUrl: addAvatarUrl,
          department: addDepartment.trim() || undefined,
          subjects: parsedSubjects,
          email: addEmail.trim() || undefined,
          telegram: addTelegram.trim() || undefined,
          phone: addPhone.trim() || undefined,
          office: addOffice.trim() || undefined,
          notes: addNotes.trim() || undefined,
        })
      );

      setAddFullName('');
      setAddDepartment('');
      setAddSubjects('');
      setAddEmail('');
      setAddTelegram('');
      setAddPhone('');
      setAddOffice('');
      setAddNotes('');
      setAddAvatarUrl(undefined);
      setIsAddModalOpen(false);
    } catch (err) {
      setTeacherActionError(err instanceof Error ? err.message : 'Не вдалося додати викладача');
    } finally {
      setIsSavingTeacher(false);
    }
  };

  // Submit comment
  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkAuth('щоб залишати відгуки про викладачів')) return;
    if (!activeTeacher || !commentText.trim()) return;

    setIsSubmittingComment(true);
    try {
      await Promise.resolve(
        onAddComment(activeTeacher.id, {
          text: commentText.trim(),
          rating: commentRating,
          authorNickname: isAnonymous ? 'Анонімний студент' : currentUserNickname || 'Студент',
          authorId: currentUserId,
          isAnonymous,
        })
      );
      setCommentText('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Не вдалося опублікувати відгук');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  // Stats summary
  const totalComments = useMemo(() => {
    return teachers.reduce((acc, t) => acc + (t.comments?.length || 0), 0);
  }, [teachers]);

  const totalLikes = useMemo(() => {
    return teachers.reduce((acc, t) => acc + (t.likes?.length || 0), 0);
  }, [teachers]);

  // -------------------------------------------------------------
  // DETAIL VIEW FOR SELECTED TEACHER
  // -------------------------------------------------------------
  if (activeTeacher) {
    const likesCount = activeTeacher.likes?.length || 0;
    const dislikesCount = activeTeacher.dislikes?.length || 0;
    const totalVotes = likesCount + dislikesCount;
    const hasLiked = Boolean(currentUserId && activeTeacher.likes?.includes(currentUserId));
    const hasDisliked = Boolean(currentUserId && activeTeacher.dislikes?.includes(currentUserId));
    const likePercent = totalVotes > 0 ? Math.round((likesCount / totalVotes) * 100) : null;

    return (
      <div className="space-y-6 animate-fade-in pb-4">
        {/* Top Back Navigation Bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedTeacherId(null)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:border-brand-green transition-all shadow-sm group cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-brand-green dark:text-emerald-400 group-hover:-translate-x-1 transition-transform" />
            <span>Назад до всіх викладачів</span>
          </button>

          {isAdmin && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenEdit(activeTeacher)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-brand-green hover:text-white text-xs font-bold transition-all cursor-pointer shadow-sm"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Редагувати дані</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Ви дійсно бажаєте видалити викладача «${activeTeacher.fullName || activeTeacher.name}»?`)) {
                    Promise.resolve(onDeleteTeacher?.(activeTeacher.id))
                      .then(() => setSelectedTeacherId(null))
                      .catch((err) => alert(err instanceof Error ? err.message : 'Не вдалося видалити викладача'));
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-bold transition-all cursor-pointer shadow-sm border border-rose-200/60 dark:border-rose-900/40"
                title="Видалити профіль викладача"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Видалити</span>
              </button>
            </div>
          )}
        </div>

        {/* Hero Card */}
        <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-8 shadow-card">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            {/* Avatar with Camera upload button (Admin/Moderator only) */}
            <div className="relative group shrink-0">
              {isAdmin && (
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleAvatarFileChange}
                  accept="image/*"
                  className="hidden"
                />
              )}
              <div 
                onClick={isAdmin ? () => fileInputRef.current?.click() : undefined}
                className={`w-28 h-28 sm:w-32 sm:h-32 rounded-3xl overflow-hidden shadow-md ring-4 ring-slate-100 dark:ring-slate-800 relative ${isAdmin ? 'cursor-pointer' : ''}`}
                title={isAdmin ? 'Натисніть для завантаження фото викладача' : activeTeacher.name}
              >
                {activeTeacher.avatarUrl ? (
                  <img
                    src={activeTeacher.avatarUrl}
                    alt={activeTeacher.name}
                    className={`w-full h-full object-cover ${isAdmin ? 'transition-transform group-hover:scale-105' : ''}`}
                  />
                ) : (
                  <div className={`w-full h-full bg-gradient-to-br ${getAvatarGradient(activeTeacher.name)} flex items-center justify-center text-white font-extrabold text-3xl sm:text-4xl shadow-inner`}>
                    {getTeacherInitials(activeTeacher.name)}
                  </div>
                )}
                {isAdmin && (
                  <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-[10px] font-bold transition-opacity backdrop-blur-[2px]">
                    <Camera className="w-6 h-6 mb-1" />
                    <span>Змінити фото</span>
                  </div>
                )}
              </div>
            </div>

            {/* Teacher Details & Interactive Ratings */}
            <div className="flex-1 text-center sm:text-left space-y-3 min-w-0">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-brand-lightGreen dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>Викладач кафедри</span>
                </div>
                <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight break-words leading-tight font-display">
                  {activeTeacher.fullName || activeTeacher.name}
                </h1>
                {activeTeacher.department && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {activeTeacher.department}
                  </p>
                )}
              </div>

              {/* Subjects tags */}
              {activeTeacher.subjects.length > 0 && (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 pt-1">
                  {activeTeacher.subjects.map(s => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold border border-slate-200/60 dark:border-slate-700/60"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}

              {/* Voting buttons & Approval bar */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-3">
                <div className="flex items-center gap-2.5">
                  {/* Like button */}
                  <button
                    type="button"
                    title="Подобається"
                    onClick={() => {
                      if (!checkAuth('щоб оцінювати викладачів та ставити лайки')) return;
                      onToggleLike(activeTeacher.id, currentUserId);
                    }}
                    className={`px-4 py-2 rounded-2xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95 ${
                      hasLiked
                        ? 'bg-emerald-500 text-white shadow-emerald-500/20'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800'
                    }`}
                  >
                    <ThumbsUp className={`w-4 h-4 ${hasLiked ? 'fill-white' : ''}`} />
                    <span className="font-mono text-xs font-bold">{likesCount}</span>
                  </button>

                  {/* Dislike button */}
                  <button
                    type="button"
                    title="Не подобається"
                    onClick={() => {
                      if (!checkAuth('щоб оцінювати викладачів та ставити дизлайки')) return;
                      onToggleDislike(activeTeacher.id, currentUserId);
                    }}
                    className={`px-4 py-2 rounded-2xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-sm active:scale-95 ${
                      hasDisliked
                        ? 'bg-rose-500 text-white shadow-rose-500/20'
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 border border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    <ThumbsDown className={`w-4 h-4 ${hasDisliked ? 'fill-white' : ''}`} />
                    <span className="font-mono text-xs font-bold">{dislikesCount}</span>
                  </button>
                </div>

                {/* Rating score badge */}
                {totalVotes > 0 && likePercent !== null && (
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Рейтинг схвалення:{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400 font-bold">
                      {likePercent}%
                    </strong>{' '}
                    ({totalVotes} {totalVotes === 1 ? 'голос' : totalVotes < 5 ? 'голоси' : 'голосів'})
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Content Grid: Left Contacts/Notes + Right Comments Feed */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Column: Contacts & Notes (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Contacts Card */}
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Mail className="w-4 h-4 text-brand-green dark:text-emerald-400" />
                  <span>Контактні дані</span>
                </h3>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(activeTeacher)}
                    className="text-xs text-brand-green dark:text-emerald-400 hover:underline font-semibold cursor-pointer"
                  >
                    Змінити
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {/* Email */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center shrink-0">
                      <Mail className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Електронна пошта</div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {activeTeacher.email || 'Не вказано'}
                      </div>
                    </div>
                  </div>
                  {activeTeacher.email && (
                    <button
                      type="button"
                      onClick={() => handleCopy(activeTeacher.email!, 'email')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-brand-green dark:hover:text-emerald-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      title="Скопіювати пошту"
                    >
                      {copiedField === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {/* Telegram */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-500 flex items-center justify-center shrink-0">
                      <Send className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Telegram</div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {activeTeacher.telegram ? (
                          <a
                            href={activeTeacher.telegram.startsWith('http') ? activeTeacher.telegram : `https://t.me/${activeTeacher.telegram.replace('@', '')}`}
                            onClick={(e) => {
                              e.preventDefault();
                              openTelegramChat(activeTeacher.telegram);
                            }}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            {activeTeacher.telegram}
                          </a>
                        ) : (
                          'Не вказано'
                        )}
                      </div>
                    </div>
                  </div>
                  {activeTeacher.telegram && (
                    <button
                      type="button"
                      onClick={() => handleCopy(activeTeacher.telegram!, 'tg')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-sky-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      title="Скопіювати Telegram"
                    >
                      {copiedField === 'tg' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {/* Phone */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center shrink-0">
                      <Phone className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Телефон / Viber</div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {activeTeacher.phone || 'Не вказано'}
                      </div>
                    </div>
                  </div>
                  {activeTeacher.phone && (
                    <button
                      type="button"
                      onClick={() => handleCopy(activeTeacher.phone!, 'phone')}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      title="Скопіювати телефон"
                    >
                      {copiedField === 'phone' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>

                {/* Office / Cabinet */}
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
                      <MapPin className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Кабінет / Аудиторія</div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {activeTeacher.office || 'Не вказано'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Teacher Notes / Student Intel */}
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>Поради та особливості пар</span>
                </h3>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(activeTeacher)}
                    className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-semibold cursor-pointer"
                  >
                    Додати пораду
                  </button>
                )}
              </div>

              {activeTeacher.notes ? (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap bg-amber-500/5 dark:bg-amber-500/10 p-3.5 rounded-2xl border border-amber-500/15">
                  {activeTeacher.notes}
                </p>
              ) : (
                <div className="py-4 text-center text-xs text-slate-400 italic">
                  {isAdmin
                    ? 'Поки немає збережених приміток. Натисніть «Додати пораду», щоб поділитися особливостями викладача.'
                    : 'Поки немає збережених приміток від старости або модераторів.'}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Student Comments & Reviews (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Add Comment Card / Locked Banner for Unregistered Users */}
            {!isRegistered ? (
              <div className="rounded-3xl bg-gradient-to-br from-emerald-500/10 via-slate-50 to-teal-500/10 dark:from-emerald-950/30 dark:via-slate-900 dark:to-teal-950/30 border border-emerald-500/20 dark:border-emerald-500/30 p-5 sm:p-6 shadow-card space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-brand-green/20 dark:bg-emerald-950/60 text-brand-green dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />
                      <span>Відгуки та оцінки доступні для зареєстрованих студентів</span>
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Щоб оцінювати викладачів (лайки/дизлайки) та писати відгуки для одногрупників, необхідно створити студентський профіль або увійти в нього.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 text-xs space-y-1.5 text-slate-700 dark:text-slate-200">
                  <div className="font-bold text-[11px] text-brand-green dark:text-emerald-400 uppercase tracking-wide flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>Як отримати повний доступ:</span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-0.5">
                    <div>1. Натисніть кнопку входу нижче, щоб відкрити авторизацію.</div>
                    <div>2. Увійдіть за 10 секунд через <strong>Google</strong>, <strong>Telegram</strong> або <strong>Email</strong>.</div>
                    <div>3. Повертайтеся до простору вашої групи та залишайте відгуки.</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (onNavigateProfile) {
                      onNavigateProfile();
                    }
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-brand-green hover:bg-emerald-600 text-white font-bold text-xs transition-all shadow-md shadow-brand-green/20 flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Створити профіль або увійти</span>
                </button>
              </div>
            ) : (
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-card space-y-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-brand-green dark:text-emerald-400" />
                  <span>Залишити відгук про викладача</span>
                </h3>

                <form onSubmit={handleSubmitComment} className="space-y-3">
                  <textarea
                    rows={3}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Напишіть чесну думку, корисну пораду для одногрупників або як краще здавати предмет..."
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green transition-all resize-none"
                    required
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    {/* Rating Selector */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setCommentRating('like')}
                        className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                          commentRating === 'like'
                            ? 'bg-emerald-500 text-white shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5 shrink-0" />
                        <span>Рекомендую</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCommentRating('neutral')}
                        className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                          commentRating === 'neutral'
                            ? 'bg-slate-700 dark:bg-slate-600 text-white shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span>Нейтрально</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCommentRating('dislike')}
                        className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                          commentRating === 'dislike'
                            ? 'bg-rose-500 text-white shadow-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5 shrink-0" />
                        <span className="sm:hidden">Не раджу</span>
                        <span className="hidden sm:inline">Не рекомендую</span>
                      </button>
                    </div>

                    {/* Anonymous toggle & Submit */}
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={isAnonymous}
                          onChange={(e) => setIsAnonymous(e.target.checked)}
                          className="rounded text-brand-green dark:text-emerald-400 focus:ring-0"
                        />
                        <span>Анонімно</span>
                      </label>

                      <button
                        type="submit"
                        disabled={isSubmittingComment || !commentText.trim()}
                        className="px-4 py-2 rounded-xl bg-brand-green hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs transition-all shadow-sm flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Опублікувати</span>
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* Comments Feed */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-slate-400" />
                  <span>Відгуки одногрупників ({activeTeacher.comments?.length || 0})</span>
                </h3>
              </div>

              {activeTeacher.comments && activeTeacher.comments.length > 0 ? (
                <div className="space-y-3">
                  {activeTeacher.comments.map(c => {
                    const isOwnComment = Boolean(
                      isRegistered && (
                        c.isMine ||
                        (currentUserId && c.authorId && c.authorId === currentUserId)
                      )
                    );
                    const canDeleteComment = isOwnComment || isAdmin;
                    const displayNick = c.isAnonymous ? 'Анонімний студент' : (c.authorNickname || 'Студент');
                    return (
                      <div
                        key={c.id}
                        className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2 animate-fade-in"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs flex items-center justify-center">
                              {displayNick[0]?.toUpperCase() || 'С'}
                            </div>
                            <div>
                              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span>{displayNick}</span>
                                {isOwnComment && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-brand-lightGreen dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 text-[9px] font-extrabold">
                                    Ви
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {formatRelativeTime(c.createdAt)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {c.rating === 'like' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-200 dark:border-emerald-800">
                                <ThumbsUp className="w-3 h-3" />
                                <span>Рекомендує</span>
                              </span>
                            )}
                            {c.rating === 'dislike' && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 border border-rose-200 dark:border-rose-800">
                                <ThumbsDown className="w-3 h-3" />
                                <span>Не рекомендує</span>
                              </span>
                            )}

                            {canDeleteComment && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm('Ви впевнені, що хочете видалити цей відгук?')) {
                                    Promise.resolve(onDeleteComment(activeTeacher.id, c.id)).catch((err) => {
                                      alert(err instanceof Error ? err.message : 'Не вдалося видалити відгук');
                                    });
                                  }
                                }}
                                className="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg transition-colors cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                title={isOwnComment ? 'Видалити мій коментар' : 'Видалити коментар (модератор)'}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap pl-9">
                          {c.text}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-8 text-center text-xs text-slate-400 shadow-card">
                  <MessageCircle className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                  <p className="font-semibold text-slate-600 dark:text-slate-300">Поки немає відгуків</p>
                  <p className="text-[11px] text-slate-400 mt-1">Будьте першим, хто поділиться корисним відгуком про пари!</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Edit Teacher Modal */}
        <BottomSheetModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          maxWidthClass="max-w-lg"
          zIndexClass="z-[120]"
          ariaLabel="Редагувати профіль викладача"
        >
          <div className="p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div data-sheet-header="true" className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 select-none">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Редагувати профіль викладача
              </h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveTeacherEdits(e)} className="space-y-3">
                {teacherActionError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold">
                    {teacherActionError}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Повне ПІБ викладача
                  </label>
                  <input
                    type="text"
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    placeholder="Наприклад: Безуб Володимир Миколайович"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Кафедра / Посада
                  </label>
                  <input
                    type="text"
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    placeholder="Наприклад: Кафедра комп'ютерних наук"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Предмети / Дисципліни (через кому)
                  </label>
                  <input
                    type="text"
                    value={editSubjects}
                    onChange={(e) => setEditSubjects(e.target.value)}
                    placeholder="Наприклад: Бази даних, Комп'ютерна графіка, Програмування"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Вкажіть назви предметів, розділяючи комами
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Електронна пошта
                    </label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      placeholder="teacher@univ.edu.ua"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Telegram
                    </label>
                    <input
                      type="text"
                      value={editTelegram}
                      onChange={(e) => setEditTelegram(e.target.value)}
                      placeholder="@username"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Телефон / Viber
                    </label>
                    <input
                      type="text"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="+380..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Кабінет / Корпус
                    </label>
                    <input
                      type="text"
                      value={editOffice}
                      onChange={(e) => setEditOffice(e.target.value)}
                      placeholder="ауд. 312, корпус 1"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Поради та примітки для студентів
                  </label>
                  <textarea
                    rows={3}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Наприклад: Автомат за відвідування, уважно ставиться до титулок лаб, пускає в зум одразу..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green resize-none"
                  />
                </div>

                <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Ви дійсно бажаєте видалити викладача «${activeTeacher.fullName || activeTeacher.name}»?`)) {
                        onDeleteTeacher?.(activeTeacher.id);
                        setIsEditModalOpen(false);
                        setSelectedTeacherId(null);
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Видалити</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsEditModalOpen(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                    >
                      Скасувати
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingTeacher}
                      className="px-5 py-2 rounded-xl bg-brand-green hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs transition-all shadow-sm cursor-pointer"
                    >
                      {isSavingTeacher ? 'Збереження...' : 'Зберегти зміни'}
                    </button>
                  </div>
                </div>
              </form>
          </div>
        </BottomSheetModal>

        {/* Auth Required Modal */}
        <AuthRequiredModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          onNavigateProfile={onNavigateProfile}
          actionDescription={authActionDesc}
        />
      </div>
    );
  }

  // -------------------------------------------------------------
  // DIRECTORY / GRID VIEW OF ALL TEACHERS
  // -------------------------------------------------------------
  return (
    <div className="space-y-6 animate-fade-in pb-4">
      {/* Header Banner */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-lightGreen dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 text-xs font-extrabold uppercase tracking-wider">
              <GraduationCap className="w-4 h-4" />
              <span>Профілі викладачів</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Викладачі та рейтинг предметів
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl">
              Аватарки, контактні дані, чесні студентські відгуки та лайки для кожного викладача вашої групи.
            </p>
          </div>

          {/* Quick Metrics & Add Teacher */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80 text-center min-w-[75px]">
              <div className="text-base font-black text-slate-900 dark:text-white">{teachers.length}</div>
              <div className="text-[10px] text-slate-400 font-medium">Викладачів</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80 text-center min-w-[75px]">
              <div className="text-base font-black text-emerald-600 dark:text-emerald-400">👍 {totalLikes}</div>
              <div className="text-[10px] text-slate-400 font-medium">Лайків</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/80 text-center min-w-[75px]">
              <div className="text-base font-black text-sky-600 dark:text-sky-400">💬 {totalComments}</div>
              <div className="text-[10px] text-slate-400 font-medium">Відгуків</div>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setTeacherActionError(null);
                  setIsAddModalOpen(true);
                }}
                className="px-4 py-3 rounded-2xl bg-brand-green hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-brand-green/20 transition-all cursor-pointer active:scale-95 shrink-0"
              >
                <UserPlus className="w-4 h-4" />
                <span>Додати викладача</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Sort Filters Bar */}
        <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Пошук викладача за ПІБ, предметом чи кафедрою..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort Buttons */}
          <div className="flex items-center gap-1.5 shrink-0 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSortMode('rating')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                sortMode === 'rating'
                  ? 'bg-brand-green text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              За рейтингом
            </button>
            <button
              type="button"
              onClick={() => setSortMode('comments')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                sortMode === 'comments'
                  ? 'bg-brand-green text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              За відгуками
            </button>
            <button
              type="button"
              onClick={() => setSortMode('name')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                sortMode === 'name'
                  ? 'bg-brand-green text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
              }`}
            >
              За алфавітом
            </button>
          </div>
        </div>
      </div>

      {/* Teachers Cards Grid */}
      {filteredTeachers.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredTeachers.map((teacher) => {
            const likesCount = teacher.likes?.length || 0;
            const dislikesCount = teacher.dislikes?.length || 0;
            const totalVotes = likesCount + dislikesCount;
            const likePercent = totalVotes > 0 ? Math.round((likesCount / totalVotes) * 100) : null;
            const commentsCount = teacher.comments?.length || 0;

            return (
              <div
                key={teacher.id}
                onClick={() => setSelectedTeacherId(teacher.id)}
                className="group relative rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-card hover:shadow-xl hover:border-brand-green/60 transition-all duration-200 flex flex-col justify-between cursor-pointer"
              >
                <div>
                  {/* Top Avatar & Name Header */}
                  <div className="flex items-center gap-4 mb-3.5">
                    <div className="relative shrink-0">
                      <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-md ring-2 ring-slate-100 dark:ring-slate-800">
                        {teacher.avatarUrl ? (
                          <img
                            src={teacher.avatarUrl}
                            alt={teacher.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className={`w-full h-full bg-gradient-to-br ${getAvatarGradient(teacher.name)} flex items-center justify-center text-white font-extrabold text-xl shadow-inner`}>
                            {getTeacherInitials(teacher.name)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                        {teacher.fullName || teacher.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {teacher.department || 'Викладач кафедри'}
                      </p>
                      
                      {/* Contacts indicators */}
                      <div className="flex items-center gap-2 mt-1.5 text-slate-400">
                        {teacher.email && (
                          <span title={`Email: ${teacher.email}`} className="text-blue-500">
                            <Mail className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {teacher.telegram && (
                          <span title={`Telegram: ${teacher.telegram}`} className="text-sky-500">
                            <Send className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {teacher.phone && (
                          <span title={`Телефон: ${teacher.phone}`} className="text-emerald-500">
                            <Phone className="w-3.5 h-3.5" />
                          </span>
                        )}
                        {teacher.office && (
                          <span title={`Аудиторія: ${teacher.office}`} className="text-amber-500">
                            <MapPin className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Subjects list tags */}
                  {teacher.subjects && teacher.subjects.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3.5">
                      {teacher.subjects.slice(0, 2).map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold truncate max-w-[200px]"
                        >
                          {s}
                        </span>
                      ))}
                      {teacher.subjects.length > 2 && (
                        <span className="px-1.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 text-[10px] font-bold">
                          +{teacher.subjects.length - 2}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer: Rating bar & Comments count */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                  {/* Rating pill */}
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{likesCount}</span>
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <span className="inline-flex items-center gap-1 font-bold text-rose-500">
                      <ThumbsDown className="w-3.5 h-3.5" />
                      <span>{dislikesCount}</span>
                    </span>
                    {likePercent !== null && (
                      <span className="text-[10px] font-bold text-slate-400 ml-1">
                        ({likePercent}%)
                      </span>
                    )}
                  </div>

                  {/* Comments count */}
                  <div className="inline-flex items-center gap-1 font-bold text-slate-500 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{commentsCount}</span>
                    <span className="text-slate-300 dark:text-slate-700 ml-1">→</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-12 text-center text-slate-400 shadow-card space-y-3">
          <GraduationCap className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto" />
          <div>
            <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">Викладачів не знайдено</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {searchQuery
                ? `За запитом "${searchQuery}" нічого не знайдено. Спробуйте іншу назву предмета або додайте викладача вручну.`
                : 'Список викладачів порожній. Ви можете додати першого викладача прямо зараз.'}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setTeacherActionError(null);
                setIsAddModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-brand-green hover:bg-emerald-600 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>Додати викладача</span>
            </button>
          )}
        </div>
      )}

      {/* Add Teacher Modal */}
      <BottomSheetModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        maxWidthClass="max-w-lg"
        zIndexClass="z-[120]"
        ariaLabel="Додати нового викладача"
      >
        <div className="p-6 space-y-5 max-h-[85vh] overflow-y-auto">
          {/* Header */}
          <div data-sheet-header="true" className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 select-none">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-brand-green/10 dark:bg-emerald-950/50 text-brand-green dark:text-emerald-400 flex items-center justify-center">
                <UserPlus className="w-4 h-4" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Додати нового викладача
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

            <form onSubmit={(e) => void handleCreateTeacher(e)} className="space-y-4">
              {teacherActionError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300 text-xs font-bold">
                  {teacherActionError}
                </div>
              )}
              {/* Avatar Uploader Preview */}
              <div className="flex items-center gap-4 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/80">
                <input
                  type="file"
                  ref={addFileInputRef}
                  onChange={handleAddAvatarFileChange}
                  accept="image/*"
                  className="hidden"
                />
                <div
                  onClick={() => addFileInputRef.current?.click()}
                  className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-400 hover:opacity-90 transition-opacity cursor-pointer relative shrink-0 ring-2 ring-slate-100 dark:ring-slate-700 shadow-inner group"
                  title="Завантажити аватарку"
                >
                  {addAvatarUrl ? (
                    <img src={addAvatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-slate-400 group-hover:scale-110 transition-transform" />
                  )}
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[9px] font-bold transition-opacity">
                    Змінити
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Фотографія викладача
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    JPG або PNG. Якщо фото немає, автоматично генерується стильна аватарка з ініціалами.
                  </div>
                  {addAvatarUrl && (
                    <button
                      type="button"
                      onClick={() => setAddAvatarUrl(undefined)}
                      className="text-[11px] text-rose-500 hover:underline mt-1 font-semibold cursor-pointer"
                    >
                      Видалити фото
                    </button>
                  )}
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ПІБ викладача <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={addFullName}
                  onChange={(e) => setAddFullName(e.target.value)}
                  placeholder="Наприклад: Коваленко Олександр Володимирович"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  required
                  autoFocus
                />
              </div>

              {/* Department */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Кафедра / Посада
                </label>
                <input
                  type="text"
                  value={addDepartment}
                  onChange={(e) => setAddDepartment(e.target.value)}
                  placeholder="Наприклад: Кафедра комп'ютерних наук, Доцент"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                />
              </div>

              {/* Subjects */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Предмети / Дисципліни (через кому)
                </label>
                <input
                  type="text"
                  value={addSubjects}
                  onChange={(e) => setAddSubjects(e.target.value)}
                  placeholder="Наприклад: Вища математика, Лінійна алгебра"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Вкажіть предмети, які веде викладач (через кому)
                </p>
              </div>

              {/* Contacts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Електронна пошта
                  </label>
                  <input
                    type="email"
                    value={addEmail}
                    onChange={(e) => setAddEmail(e.target.value)}
                    placeholder="teacher@univ.edu.ua"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Telegram
                  </label>
                  <input
                    type="text"
                    value={addTelegram}
                    onChange={(e) => setAddTelegram(e.target.value)}
                    placeholder="@username"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Телефон / Viber
                  </label>
                  <input
                    type="text"
                    value={addPhone}
                    onChange={(e) => setAddPhone(e.target.value)}
                    placeholder="+380..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Кабінет / Аудиторія
                  </label>
                  <input
                    type="text"
                    value={addOffice}
                    onChange={(e) => setAddOffice(e.target.value)}
                    placeholder="ауд. 312, корпус 1"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Поради та примітки для студентів
                </label>
                <textarea
                  rows={2}
                  value={addNotes}
                  onChange={(e) => setAddNotes(e.target.value)}
                  placeholder="Особливості прийому лаб, іспитів, корисні підказки..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-green resize-none"
                />
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={isSavingTeacher}
                  className="px-5 py-2 rounded-xl bg-brand-green hover:bg-emerald-600 disabled:opacity-50 text-white font-bold text-xs transition-all shadow-sm cursor-pointer"
                >
                  {isSavingTeacher ? 'Створення...' : 'Створити профіль'}
                </button>
              </div>
            </form>
        </div>
      </BottomSheetModal>
      {/* Auth Required Modal */}
      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onNavigateProfile={onNavigateProfile}
        actionDescription={authActionDesc}
      />
    </div>
  );
};
