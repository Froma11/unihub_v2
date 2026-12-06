import React from 'react';
import { 
  Video, 
  BookOpen, 
  Clock, 
  User, 
  Edit3, 
  ExternalLink, 
  Zap, 
  Coffee, 
  CheckCircle2, 
  Copy,
  Check,
  RotateCw,
  Sun,
} from 'lucide-react';
import { AcademicPeriodMode, ActiveClassInfo, SubjectItem, TimeSlot } from '../types';
import { TIME_SLOTS } from '../utils/scheduleConstants';
import { PairProgressGauge } from './PairProgressGauge';
import { trackPairClick } from '../utils/pairStats';
import { GoogleMeetIcon } from './GoogleMeetIcon';
import { TeamsIcon } from './TeamsIcon';
import { getVideoLinkInfo, getWeekTypeLabel } from '../utils/scheduleUtils';

interface LivePairWidgetProps {
  activeInfo: ActiveClassInfo;
  onEdit: (subject: SubjectItem) => void;
  onQuickSimulate?: (slotTime: string) => void;
  isSimulating?: boolean;
  onResetSimulate?: () => void;
  todayClasses?: SubjectItem[];
  timeSlots?: TimeSlot[];
  hideNextClassCard?: boolean;
  canEditSchedule?: boolean;
  onOpenElectivesModal?: () => void;
  selectedElectiveName?: string;
  academicMode?: AcademicPeriodMode;
}

export const LivePairWidget: React.FC<LivePairWidgetProps> = ({
  activeInfo,
  onEdit,
  todayClasses = [],
  timeSlots,
  hideNextClassCard = false,
  canEditSchedule = false,
  onOpenElectivesModal,
  selectedElectiveName,
  academicMode = 'study',
}) => {
  const [copiedLink, setCopiedLink] = React.useState<string | null>(null);

  if (academicMode === 'vacation') {
    return (
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-600 via-cyan-600 to-emerald-600 text-white p-6 md:p-8 shadow-xl shadow-sky-900/15 flex flex-col sm:flex-row items-center justify-between gap-6 min-h-[175px]">
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-white/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex items-center gap-5">
          <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 text-white flex items-center justify-center shrink-0 backdrop-blur-md shadow-inner">
            <Sun className="w-7 h-7" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/20 border border-white/25 text-white text-[11px] font-bold uppercase tracking-wider mb-1.5">
              <span>Канікули</span>
            </div>
            <h3 className="text-xl md:text-2xl font-extrabold text-white tracking-tight font-display">
              Зараз тривають канікули!
            </h3>
            <p className="text-xs md:text-sm text-sky-50/90 mt-1 max-w-lg leading-relaxed">
              Звичайних занять за розкладом немає, нагадування поставлені на паузу. Відпочивайте та набирайтесь сил!
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleCopy = (url: string, type: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(type);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const { state, currentClass, nextClass, remainingMinutes, remainingSeconds, progressPercent } = activeInfo;
  const slots = timeSlots || TIME_SLOTS;
  const currentSlot = currentClass ? slots.find(s => s.id === currentClass.slotId) : null;
  const nextSlot = nextClass ? slots.find(s => s.id === nextClass.slotId) : null;
  const currentVideo = currentClass ? getVideoLinkInfo(currentClass) : null;
  const nextVideo = nextClass ? getVideoLinkInfo(nextClass) : null;

  // Render State 1: Ongoing Class
  if (state === 'ongoing' && currentClass && currentSlot) {
    return (
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-dark via-[#0d4d31] to-[#0a3824] text-white p-6 md:p-8 shadow-xl shadow-brand-dark/20 transition-all min-h-[270px] md:min-h-[285px] flex flex-col justify-center">
        {/* Decorative subtle background lighting */}
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-teal-400/10 blur-3xl pointer-events-none" />

        <div className={`relative z-10 grid items-stretch gap-6 md:gap-8 h-full ${hideNextClassCard ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 xl:grid-cols-3'}`}>
          
          {/* Left Column: Main Subject Details & Action Buttons */}
          <div className="space-y-3.5 max-w-lg flex flex-col justify-between h-full">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span>Зараз іде пара • {currentSlot.label}</span>
                </div>
                <span className="text-xs text-emerald-200/80 font-medium bg-black/25 px-2.5 py-1 rounded-full border border-white/10 font-mono">
                  {currentSlot.start} – {currentSlot.end}
                  {currentSlot.diffMinutes !== undefined && currentSlot.diffMinutes !== 0 && (
                    <span className="text-[10px] text-emerald-300 ml-1.5 opacity-90">
                      (Київ: {currentSlot.kyivStart})
                    </span>
                  )}
                </span>
                {currentClass.weekType !== 'all' && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                    {getWeekTypeLabel(currentClass.weekType)}
                  </span>
                )}
                {currentClass.subgroupId && (
                  <button
                    type="button"
                    onClick={onOpenElectivesModal}
                    className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-500/30 text-purple-200 border border-purple-400/30 hover:bg-purple-500/50 transition-colors flex items-center gap-1 cursor-pointer"
                    title="Підгрупа. Натисніть, щоб змінити у профілі"
                  >
                    <span>Підгрупа</span>
                    <ExternalLink className="w-2.5 h-2.5 opacity-70" />
                  </button>
                )}
              </div>

              <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white leading-snug">
                {currentClass.name}
              </h2>

              {currentClass.teacher && (
                <div className="flex items-center gap-2 text-emerald-100/90 text-sm font-medium">
                  <User className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>{currentClass.teacher}</span>
                </div>
              )}

              {currentClass.notes && (
                <p className="text-xs text-emerald-200/80 italic">
                  {currentClass.notes}
                </p>
              )}
            </div>

            {/* Action Buttons: Teams / Meet / Zoom / Classroom */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              {/* Teams Button */}
              {currentVideo?.teamsUrl && (
                <div className="flex items-center gap-1.5">
                  <a
                    href={currentVideo.teamsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackPairClick(currentClass.id)}
                    className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-[#5B5FC7] hover:bg-[#4F52B2] text-white font-bold text-xs sm:text-sm transition-all shadow-md active:scale-95"
                  >
                    <TeamsIcon className="w-4 h-4 shrink-0" />
                    <span>Teams</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                  </a>
                  <button
                    onClick={() => handleCopy(currentVideo.teamsUrl!, 'teams')}
                    className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                    title="Скопіювати посилання Teams"
                  >
                    {copiedLink === 'teams' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {/* Meet Button */}
              {currentVideo?.meetUrl && (
                <div className="flex items-center gap-1.5">
                  <a
                    href={currentVideo.meetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackPairClick(currentClass.id)}
                    className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-teal-400 text-brand-dark font-bold text-xs sm:text-sm hover:bg-teal-300 transition-all shadow-md active:scale-95"
                  >
                    <GoogleMeetIcon className="w-4 h-4 shrink-0" />
                    <span>Meet</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                  </a>
                  <button
                    onClick={() => handleCopy(currentVideo.meetUrl!, 'meet')}
                    className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                    title="Скопіювати посилання Meet"
                  >
                    {copiedLink === 'meet' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {/* Zoom Button */}
              {currentVideo?.zoomUrl && (
                <div className="flex items-center gap-1.5">
                  <a
                    href={currentVideo.zoomUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackPairClick(currentClass.id)}
                    className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-emerald-400 text-brand-dark font-bold text-xs sm:text-sm hover:bg-emerald-300 transition-all shadow-md active:scale-95"
                  >
                    <Video className="w-4 h-4 text-brand-dark" />
                    <span>Zoom</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                  </a>
                  <button
                    onClick={() => handleCopy(currentVideo.zoomUrl!, 'zoom')}
                    className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                    title="Скопіювати посилання Zoom"
                  >
                    {copiedLink === 'zoom' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              )}

              {!currentVideo?.hasTeams && !currentVideo?.hasMeet && !currentVideo?.hasZoom && canEditSchedule && (
                <button
                  onClick={() => onEdit(currentClass)}
                  className="flex items-center justify-center gap-2 py-2 px-4 rounded-2xl bg-black/25 hover:bg-black/40 text-white font-semibold text-xs border border-white/15 transition-all"
                >
                  <Video className="w-4 h-4 text-cyan-300" />
                  <span>+ Додати Teams / Meet / Zoom</span>
                </button>
              )}

              {/* Classroom Button */}
              {currentClass.classroomUrl ? (
                <div className="flex items-center gap-1.5">
                  <a
                    href={currentClass.classroomUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 py-2 px-4 rounded-2xl bg-black/25 hover:bg-black/40 text-white font-semibold text-xs border border-white/15 transition-all"
                  >
                    <BookOpen className="w-4 h-4 text-cyan-300" />
                    <span>Google Classroom</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                  </a>
                  <button
                    onClick={() => handleCopy(currentClass.classroomUrl!, 'classroom')}
                    className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                    title="Скопіювати посилання на Classroom"
                  >
                    {copiedLink === 'classroom' ? <Check className="w-3.5 h-3.5 text-cyan-300" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ) : canEditSchedule ? (
                <button
                  onClick={() => onEdit(currentClass)}
                  className="flex items-center justify-center gap-2 py-2 px-4 rounded-2xl bg-black/25 hover:bg-black/40 text-white/80 font-medium text-xs border border-white/15 transition-all"
                >
                  <BookOpen className="w-3.5 h-3.5 text-cyan-300/70" />
                  <span>+ Додати Classroom</span>
                </button>
              ) : null}

              {canEditSchedule && (
                <button
                  onClick={() => onEdit(currentClass)}
                  className="text-xs text-emerald-200/70 hover:text-white flex items-center gap-1 transition-colors px-2 py-1"
                  title="Налаштувати пару"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Змінити</span>
                </button>
              )}
            </div>
          </div>

          {/* Center/Right Column: Sleek Modern Timer with Vertical Divider */}
          <div className="md:border-l md:border-white/10 md:pl-8 lg:pl-10 flex flex-col justify-center items-center md:items-end w-full border-t border-white/10 pt-5 md:border-t-0 md:pt-0 h-full">
            <PairProgressGauge
              percent={progressPercent}
              elapsedMinutes={activeInfo.elapsedMinutes}
              elapsedSeconds={activeInfo.elapsedSeconds}
              remainingMinutes={remainingMinutes}
              remainingSeconds={remainingSeconds}
              startTime={currentSlot.start}
              endTime={currentSlot.end}
              mode="class"
              className="w-full max-w-sm"
            />
          </div>

          {/* Right Column: Calm, Sleek Next Class / Day Finish Card (rendered when not in 2-column dashboard) */}
          {!hideNextClassCard && (
            <div className="w-full flex justify-start xl:justify-end">
              {nextClass && nextSlot ? (
                <div className="w-full max-w-sm p-5 rounded-3xl bg-black/20 border border-white/10 backdrop-blur-md space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Наступна пара</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white/90 font-semibold text-[11px]">
                      {nextSlot.label} • {nextSlot.start}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-white leading-snug line-clamp-2">
                      {nextClass.name}
                    </h4>
                    {nextClass.teacher && (
                      <p className="text-xs text-emerald-200/70 mt-1 flex items-center gap-1.5 font-medium">
                        <User className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span className="truncate">{nextClass.teacher}</span>
                      </p>
                    )}
                  </div>

                  {nextVideo && (nextVideo.teamsUrl || nextVideo.meetUrl || nextVideo.zoomUrl) ? (
                    <div className="pt-0.5 flex flex-wrap gap-1.5">
                      {nextVideo.teamsUrl && (
                        <a
                          href={nextVideo.teamsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackPairClick(nextClass.id)}
                          className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-[#5B5FC7]/30 hover:bg-[#5B5FC7] text-white text-xs font-bold transition-all border border-[#5B5FC7]/40"
                        >
                          <TeamsIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>Teams заздалегідь</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                      )}
                      {nextVideo.meetUrl && (
                        <a
                          href={nextVideo.meetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackPairClick(nextClass.id)}
                          className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-teal-500/25 hover:bg-teal-500 text-white text-xs font-bold transition-all border border-teal-400/30"
                        >
                          <GoogleMeetIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>Meet заздалегідь</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                      )}
                      {nextVideo.zoomUrl && (
                        <a
                          href={nextVideo.zoomUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackPairClick(nextClass.id)}
                          className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-500/25 hover:bg-emerald-500 text-white text-xs font-bold transition-all border border-emerald-400/30"
                        >
                          <Video className="w-3.5 h-3.5 shrink-0" />
                          <span>Zoom заздалегідь</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-emerald-200/50 italic pt-0.5">
                      Перерва о {currentSlot.end}
                    </p>
                  )}
                </div>
              ) : (
                <div className="w-full max-w-sm p-5 rounded-3xl bg-black/20 border border-white/10 backdrop-blur-md space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-400" />
                      <span>Фінал дня</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 font-bold text-[11px] border border-amber-400/30">
                      Остання пара
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-white leading-snug">
                      Остання пара на сьогодні 🎉
                    </h4>
                    <p className="text-xs text-emerald-200/70 mt-1">
                      Після закінчення о <span className="font-bold text-white">{currentSlot.end}</span> навчальний день завершено.
                    </p>
                  </div>

                  {/* Calm, smooth progress line */}
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-emerald-200/80 font-medium">
                      <span>План на день:</span>
                      <span className="font-bold text-amber-300">
                        {todayClasses.length > 0 ? `${todayClasses.length} з ${todayClasses.length} (100%)` : 'Завершено'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div className="h-full bg-amber-400 rounded-full w-full" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    );
  }

  // Render State 2: Break between classes
  if (state === 'break' && nextClass && nextSlot) {
    return (
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1c1813] via-[#13110f] to-[#0a0a09] border border-amber-500/20 text-white p-6 md:p-8 shadow-xl shadow-amber-950/20 transition-all min-h-[270px] md:min-h-[285px] flex flex-col justify-center">
        {/* Decorative subtle background lighting (contained within solid dark card) */}
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-orange-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 items-stretch gap-6 md:gap-8 h-full">
          <div className="space-y-3.5 max-w-lg flex flex-col justify-between h-full">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
                  <Coffee className="w-3.5 h-3.5 text-amber-400" />
                  <span>Перерва між парами</span>
                </div>

                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-white/90 text-xs font-semibold backdrop-blur-sm">
                  {nextSlot.start} – {nextSlot.end} ({nextSlot.label})
                </span>

                {nextClass.subgroupId && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-500/30 text-purple-200 border border-purple-400/30 text-[11px] font-bold">
                    Підгрупа
                  </span>
                )}
              </div>

              <div>
                <div className="text-xs font-semibold text-amber-300/80 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Coffee className="w-3.5 h-3.5 text-amber-400" />
                  <span>Наступна пара</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug">
                  {nextClass.name}
                </h2>
              </div>

              {nextClass.teacher && (
                <div className="flex items-center gap-1.5 text-amber-100/80 text-xs sm:text-sm font-medium">
                  <User className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{nextClass.teacher}</span>
                </div>
              )}

              {nextClass.notes && (
                <p className="text-xs text-amber-200/80 italic">
                  {nextClass.notes}
                </p>
              )}
            </div>

            {/* Quick Action Links if available (Teams / Meet / Zoom / Classroom) */}
            {(nextVideo?.teamsUrl || nextVideo?.meetUrl || nextVideo?.zoomUrl || nextClass.classroomUrl || canEditSchedule) && (
              <div className="pt-2 flex flex-wrap items-center gap-2">
                {/* Teams Button */}
                {nextVideo?.teamsUrl && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={nextVideo.teamsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackPairClick(nextClass.id)}
                      className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-[#5B5FC7] hover:bg-[#4F52B2] text-white font-bold text-xs sm:text-sm transition-all shadow-md active:scale-95"
                    >
                      <TeamsIcon className="w-4 h-4 shrink-0" />
                      <span>Teams</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                    </a>
                    <button
                      onClick={() => handleCopy(nextVideo.teamsUrl!, 'teams')}
                      className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                      title="Скопіювати посилання Teams"
                    >
                      {copiedLink === 'teams' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {/* Meet Button */}
                {nextVideo?.meetUrl && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={nextVideo.meetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackPairClick(nextClass.id)}
                      className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-teal-400 text-brand-dark font-bold text-xs sm:text-sm hover:bg-teal-300 transition-all shadow-md active:scale-95"
                    >
                      <GoogleMeetIcon className="w-4 h-4 shrink-0" />
                      <span>Meet</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                    </a>
                    <button
                      onClick={() => handleCopy(nextVideo.meetUrl!, 'meet')}
                      className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                      title="Скопіювати посилання Meet"
                    >
                      {copiedLink === 'meet' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {/* Zoom Button */}
                {nextVideo?.zoomUrl && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={nextVideo.zoomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackPairClick(nextClass.id)}
                      className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-emerald-400 text-brand-dark font-bold text-xs sm:text-sm hover:bg-emerald-300 transition-all shadow-md active:scale-95"
                    >
                      <Video className="w-4 h-4 text-brand-dark" />
                      <span>Zoom</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                    </a>
                    <button
                      onClick={() => handleCopy(nextVideo.zoomUrl!, 'zoom')}
                      className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                      title="Скопіювати посилання Zoom"
                    >
                      {copiedLink === 'zoom' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {/* Classroom Button */}
                {nextClass.classroomUrl && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={nextClass.classroomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 py-2 px-4 rounded-2xl bg-black/25 hover:bg-black/40 text-white font-semibold text-xs border border-white/15 transition-all"
                    >
                      <BookOpen className="w-4 h-4 text-cyan-300" />
                      <span>Classroom</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                    </a>
                    <button
                      onClick={() => handleCopy(nextClass.classroomUrl!, 'classroom')}
                      className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                      title="Скопіювати посилання Classroom"
                    >
                      {copiedLink === 'classroom' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {canEditSchedule && (
                  <button
                    onClick={() => onEdit(nextClass)}
                    className="text-xs text-amber-200/70 hover:text-white flex items-center gap-1 transition-colors px-2 py-1"
                    title="Налаштувати пару"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Змінити</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="md:border-l md:border-white/10 md:pl-8 lg:pl-10 flex flex-col justify-center items-center md:items-end w-full border-t border-white/10 pt-5 md:border-t-0 md:pt-0 h-full">
            <PairProgressGauge
              percent={progressPercent}
              elapsedMinutes={activeInfo.elapsedMinutes}
              elapsedSeconds={activeInfo.elapsedSeconds}
              remainingMinutes={remainingMinutes}
              remainingSeconds={remainingSeconds}
              endTime={nextSlot.start}
              mode="break"
              className="w-full max-w-sm"
            />
          </div>
        </div>
      </div>
    );
  }

  // Render State 3: Before classes start
  if (state === 'before_day' && nextClass && nextSlot) {
    const totalSec = Math.max(0, Math.floor(remainingMinutes * 60 + remainingSeconds));
    const hours = Math.floor(totalSec / 3600);
    const minutes = Math.floor((totalSec % 3600) / 60);
    const seconds = totalSec % 60;
    const pad = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

    return (
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0c2b1d] via-[#092318] to-[#071911] border border-emerald-500/20 text-white p-6 md:p-8 shadow-xl shadow-brand-dark/15 transition-all min-h-[270px] md:min-h-[285px] flex flex-col justify-center">
        {/* Ambient subtle background glows */}
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 items-stretch gap-6 md:gap-8 h-full">
          {/* Left Column: Details about today's first class */}
          <div className="space-y-3.5 max-w-lg flex flex-col justify-between h-full">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Пари ще не розпочалися</span>
                </div>

                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 border border-white/10 text-white/90 text-xs font-semibold backdrop-blur-sm">
                  {nextSlot.start} – {nextSlot.end} ({nextSlot.label})
                </span>

                {nextClass.subgroupId && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-500/30 text-purple-200 border border-purple-400/30 text-[11px] font-bold">
                    Підгрупа
                  </span>
                )}
              </div>

              <div>
                <div className="text-xs font-semibold text-emerald-300/80 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-300" />
                  <span>Сьогодні перша пара</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug">
                  {nextClass.name}
                </h2>
              </div>

              {nextClass.teacher && (
                <div className="flex items-center gap-1.5 text-emerald-100/80 text-xs sm:text-sm font-medium">
                  <User className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{nextClass.teacher}</span>
                </div>
              )}

              {nextClass.notes && (
                <p className="text-xs text-emerald-200/80 italic">
                  {nextClass.notes}
                </p>
              )}
            </div>

            {/* Quick Action Links if available (Teams / Meet / Zoom / Classroom) */}
            {(nextVideo?.teamsUrl || nextVideo?.meetUrl || nextVideo?.zoomUrl || nextClass.classroomUrl || canEditSchedule) && (
              <div className="pt-2 flex flex-wrap items-center gap-2">
                {/* Teams Button */}
                {nextVideo?.teamsUrl && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={nextVideo.teamsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackPairClick(nextClass.id)}
                      className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-[#5B5FC7] hover:bg-[#4F52B2] text-white font-bold text-xs sm:text-sm transition-all shadow-md active:scale-95"
                    >
                      <TeamsIcon className="w-4 h-4 shrink-0" />
                      <span>Teams</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                    </a>
                    <button
                      onClick={() => handleCopy(nextVideo.teamsUrl!, 'teams')}
                      className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                      title="Скопіювати посилання Teams"
                    >
                      {copiedLink === 'teams' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {/* Meet Button */}
                {nextVideo?.meetUrl && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={nextVideo.meetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackPairClick(nextClass.id)}
                      className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-teal-400 text-brand-dark font-bold text-xs sm:text-sm hover:bg-teal-300 transition-all shadow-md active:scale-95"
                    >
                      <GoogleMeetIcon className="w-4 h-4 shrink-0" />
                      <span>Meet</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                    </a>
                    <button
                      onClick={() => handleCopy(nextVideo.meetUrl!, 'meet')}
                      className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                      title="Скопіювати посилання Meet"
                    >
                      {copiedLink === 'meet' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {/* Zoom Button */}
                {nextVideo?.zoomUrl && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={nextVideo.zoomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackPairClick(nextClass.id)}
                      className="flex items-center justify-center gap-2 py-2 px-3.5 rounded-2xl bg-emerald-400 text-brand-dark font-bold text-xs sm:text-sm hover:bg-emerald-300 transition-all shadow-md active:scale-95"
                    >
                      <Video className="w-4 h-4 text-brand-dark" />
                      <span>Zoom</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                    </a>
                    <button
                      onClick={() => handleCopy(nextVideo.zoomUrl!, 'zoom')}
                      className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                      title="Скопіювати посилання Zoom"
                    >
                      {copiedLink === 'zoom' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {/* Classroom Button */}
                {nextClass.classroomUrl && (
                  <div className="flex items-center gap-1.5">
                    <a
                      href={nextClass.classroomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 py-2 px-4 rounded-2xl bg-black/25 hover:bg-black/40 text-white font-semibold text-xs border border-white/15 transition-all"
                    >
                      <BookOpen className="w-4 h-4 text-cyan-300" />
                      <span>Classroom</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                    </a>
                    <button
                      onClick={() => handleCopy(nextClass.classroomUrl!, 'classroom')}
                      className="p-2 rounded-2xl bg-black/30 hover:bg-black/40 text-white border border-white/10 transition-colors"
                      title="Скопіювати посилання Classroom"
                    >
                      {copiedLink === 'classroom' ? <Check className="w-4 h-4 text-cyan-300" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                )}

                {canEditSchedule && (
                  <button
                    onClick={() => onEdit(nextClass)}
                    className="text-xs text-emerald-200/70 hover:text-white flex items-center gap-1 transition-colors px-2 py-1"
                    title="Налаштувати пару"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Змінити</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Sleek Modern Countdown with Vertical Divider */}
          <div className="md:border-l md:border-white/10 md:pl-8 lg:pl-10 flex flex-col justify-center items-center md:items-end w-full border-t border-white/10 pt-5 md:border-t-0 md:pt-0 h-full">
            {/* Top Badge: Starting Time */}
            <div className="flex items-center justify-center md:justify-end w-full mb-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold backdrop-blur-md shadow-xs bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Початок о {nextSlot.start}</span>
              </div>
            </div>

            {/* Subtitle */}
            <div className="w-full text-center md:text-right mt-1 mb-0.5">
              <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 select-none">
                Час до початку пари
              </span>
            </div>

            {/* Big Digits Countdown */}
            <div className="flex items-baseline justify-center md:justify-end gap-0.5 tracking-tight font-sans select-none my-0.5">
              {hours > 0 && (
                <div className="flex items-baseline">
                  <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-white font-mono tabular-nums tracking-tight">
                    {hours}
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-slate-400 lowercase ml-0.5 mr-2 sm:mr-2.5">
                    год
                  </span>
                </div>
              )}

              <div className="flex items-baseline">
                <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-white font-mono tabular-nums tracking-tight">
                  {hours > 0 ? pad(minutes) : minutes}
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-400 lowercase ml-0.5 mr-2 sm:mr-2.5">
                  хв
                </span>
              </div>

              <div className="flex items-baseline">
                <span className="text-3xl sm:text-4xl lg:text-5xl font-black text-emerald-400 font-mono tabular-nums tracking-tight drop-shadow-[0_0_14px_rgba(52,211,153,0.4)]">
                  {pad(seconds)}
                </span>
                <span className="text-xs sm:text-sm font-bold text-emerald-400/80 lowercase ml-0.5">
                  с
                </span>
              </div>
            </div>

            {/* Footer Summary */}
            <div className="w-full text-center md:text-right text-xs font-medium text-slate-300/90 mt-1 flex items-center justify-center md:justify-end gap-1.5 flex-wrap">
              <span>Перша пара дня</span>
              <span className="text-white/40">•</span>
              <span className="font-bold text-emerald-300">{nextSlot.label}</span>
            </div>

            {/* Subtle micro-progress indicator */}
            <div className="w-full max-w-[280px] md:max-w-xs h-1.5 bg-black/40 rounded-full overflow-hidden mt-3 p-[1px] border border-white/10 shadow-inner">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-300 w-full animate-pulse-subtle shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Render State 4 & 5: After classes or weekend
  return (
    <div className="relative overflow-hidden rounded-3xl bg-white dark:bg-gradient-to-br dark:from-brand-dark dark:via-[#0d4d31] dark:to-[#0a3824] border border-slate-200/80 dark:border-emerald-500/25 p-6 md:p-8 shadow-card dark:shadow-xl dark:shadow-brand-dark/20 flex flex-col sm:flex-row items-center justify-between gap-6 transition-all min-h-[160px]">
      {/* Decorative ambient background lighting in dark mode */}
      <div className="hidden dark:block absolute -top-16 -right-16 w-64 h-64 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />
      <div className="hidden dark:block absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-teal-400/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 flex items-center gap-5">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-brand-green dark:bg-white/10 dark:text-emerald-300 dark:border dark:border-white/15 flex items-center justify-center shrink-0 backdrop-blur-md shadow-inner">
          {state === 'weekend' ? <Coffee className="w-7 h-7" /> : <CheckCircle2 className="w-7 h-7" />}
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-400/20 border border-emerald-200 dark:border-emerald-400/30 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold uppercase tracking-wider mb-1.5 backdrop-blur-md">
            <span>{state === 'weekend' ? 'Вихідні' : 'День завершено'}</span>
          </div>
          <h3 className="text-lg md:text-xl font-bold text-slate-900 dark:text-white tracking-tight font-display">
            {state === 'weekend' ? 'Сьогодні вихідний день! 🎉' : 'На сьогодні всі пари закінчилися! 👏'}
          </h3>
          <p className="text-xs md:text-sm text-slate-600 dark:text-emerald-100/80 mt-1 max-w-lg leading-relaxed">
            {state === 'weekend' 
              ? 'Гарного відпочинку та продуктивного відновлення сил.'
              : 'Чудова робота сьогодні. Можна відпочити або переглянути розклад на наступні дні.'}
          </p>
        </div>
      </div>
    </div>
  );
};
