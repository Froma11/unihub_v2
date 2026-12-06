import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ActiveTab,
  AnnouncementPriority,
  AuthUser,
  AvatarFrameType,
  DayOfWeek,
  DayTimeSlots,
  GroupAnnouncement,
  GroupMember,
  GroupRole,
  GroupSettings,
  GroupSummary,
  ImportantContact,
  ImportantNote,
  InstitutionType,
  MarketplaceItem,
  MarketplaceStatus,
  OnlinePeer,
  SaturdayConfig,
  SubjectItem,
  TeacherProfile,
  TimeSlot,
  WeekType,
} from '../types';
import { InteractiveBackgroundGrid } from './InteractiveBackgroundGrid';
import { NotificationToast } from './NotificationToast';
import { TopNavbar } from './TopNavbar';
import { Sidebar } from './Sidebar';
import { MobileBottomNav } from './MobileBottomNav';
import { DashboardOverview } from './DashboardOverview';
import { WeeklyScheduleGrid } from './WeeklyScheduleGrid';
import { LinksDirectory } from './LinksDirectory';
import { NotesView } from './NotesView';
import { TeachersView } from './TeachersView';
import { MarketplaceView } from './MarketplaceView';
import { AnnouncementsView } from './AnnouncementsView';
import { ProfileView } from './ProfileView';
import { SettingsView } from './SettingsView';
import { AddSubjectModal } from './AddSubjectModal';
import { EditSubjectModal } from './EditSubjectModal';
import { BellsScheduleModal } from './BellsScheduleModal';
import { SaturdaySettingsModal } from './SaturdaySettingsModal';
import { TimezoneSelectorModal } from './TimezoneSelectorModal';
import { OnlineUsersModal } from './OnlineUsersModal';
import { ViewStudentProfileModal } from './ViewStudentProfileModal';
import { useAirAlert } from '../hooks/useAirAlert';
import { useTimezone } from '../hooks/useTimezone';
import { useTheme } from '../hooks/useTheme';
import { useClassNotifications } from '../hooks/useClassNotifications';
import {
  calculateCurrentWeekType,
  getActiveClassInfo,
  getDayOfWeekKey,
  resolveEffectiveSaturdayDay,
} from '../utils/scheduleUtils';
import { extractDisciplinesFromSchedule } from '../hooks/useGroupData';
import { normalizeGroupFeatures } from '../utils/groupFeatures';

export interface WorkspaceActions {
  onUpdateGroup: (patch: {
    name?: string;
    description?: string;
    institutionType?: InstitutionType;
    inviteEnabled?: boolean;
    settings?: Partial<GroupSettings>;
  }) => Promise<void>;
  onUpdateMembership: (patch: { groupTitle?: string; selectedSubgroupId?: string | null }) => Promise<void>;
  onRegenerateInvite: () => Promise<string | void>;
  onChangeMemberRole: (targetUserId: string, role: GroupRole) => Promise<void>;
  onRemoveMember: (targetUserId: string) => Promise<void>;
  onDeleteGroup?: () => Promise<void>;
  onAddScheduleItem: (item: Omit<SubjectItem, 'id'>) => Promise<void>;
  onUpdateScheduleItem: (updated: SubjectItem, syncAllOccurrences?: boolean) => Promise<void>;
  onDeleteScheduleItem: (id: string) => Promise<void>;
  onClearDaySchedule: (day: DayOfWeek) => Promise<void>;
  onImportSchedule: (items: SubjectItem[]) => Promise<void>;
  onAddNote: (note: Omit<ImportantNote, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateNote: (note: ImportantNote) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onAddContact: (contact: Omit<ImportantContact, 'id'>) => Promise<void>;
  onUpdateContact: (contact: ImportantContact) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
  onAddTeacher: (data: {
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
  }) => Promise<void>;
  onUpdateTeacher: (teacherId: string, updates: Partial<TeacherProfile>) => Promise<void>;
  onDeleteTeacher: (teacherId: string) => Promise<void>;
  onVoteTeacher: (teacherId: string, vote: 'like' | 'dislike') => Promise<void>;
  onAddTeacherComment: (
    teacherId: string,
    comment: { text: string; rating?: 'like' | 'dislike' | 'neutral' }
  ) => Promise<void>;
  onDeleteTeacherComment: (teacherId: string, commentId: string) => Promise<void>;
  onCreateListing: (listing: Omit<MarketplaceItem, 'id' | 'createdAt' | 'status'>) => Promise<void>;
  onUpdateListing: (id: string, updates: Partial<MarketplaceItem>) => Promise<void>;
  onDeleteListing: (id: string) => Promise<void>;
  onToggleListingStatus: (id: string, nextStatus?: MarketplaceStatus) => Promise<void>;
  onCreateAnnouncement: (data: {
    title: string;
    content: string;
    priority: AnnouncementPriority;
    isPinned: boolean;
  }) => Promise<void>;
  onUpdateAnnouncement: (
    id: string,
    updates: Partial<{ title: string; content: string; priority: AnnouncementPriority; isPinned: boolean }>
  ) => Promise<void>;
  onDeleteAnnouncement: (id: string) => Promise<void>;
  onUpdateProfile: (updates: { nickname?: string; avatarFrame?: AvatarFrameType }) => Promise<void>;
  onUploadAvatar: (dataUrl: string) => Promise<string>;
  onClearAvatar: () => Promise<void>;
  onLogout: () => Promise<void>;
}

interface WorkspaceShellProps {
  group: GroupSummary;
  allGroups: GroupSummary[];
  members: GroupMember[];
  schedule: SubjectItem[];
  notes: ImportantNote[];
  contacts: ImportantContact[];
  teachers: TeacherProfile[];
  marketplace: MarketplaceItem[];
  announcements: GroupAnnouncement[];
  user: AuthUser | null;
  liveTimeSpentSeconds?: number;
  onlinePeers: OnlinePeer[];
  onlineCount: number;
  isDemo?: boolean;
  onSwitchGroup: (slug: string) => void;
  onGoWorkspaces: () => void;
  onGoAuth: () => void;
  actions: WorkspaceActions;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  group,
  allGroups,
  members,
  schedule,
  notes,
  contacts,
  teachers,
  marketplace,
  announcements,
  user,
  liveTimeSpentSeconds,
  onlinePeers,
  onlineCount,
  isDemo = false,
  onSwitchGroup,
  onGoWorkspaces,
  onGoAuth,
  actions,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const { darkMode, setDarkMode } = useTheme();

  // Live clock + optional time simulation
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [simulatedTimeOffset, setSimulatedTimeOffset] = useState<number | null>(null);
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const effectiveDate = useMemo(
    () => new Date(nowMs + (simulatedTimeOffset || 0)),
    [nowMs, simulatedTimeOffset]
  );

  // Schedule & Group Settings
  const canEditSchedule = isDemo || group.myRole === 'owner' || group.myRole === 'moderator';
  const canModerate = isDemo || group.myRole === 'owner' || group.myRole === 'moderator';
  const canCreateNotes =
    isDemo || canModerate || (group.settings.notesPolicy || 'all') === 'all';

  const features = useMemo(
    () => normalizeGroupFeatures(group.settings?.features),
    [group.settings?.features]
  );

  useEffect(() => {
    if (
      (activeTab === 'schedule' && !features.schedule) ||
      (activeTab === 'links' && !features.links) ||
      (activeTab === 'announcements' && !features.announcements) ||
      (activeTab === 'notes' && !features.notes) ||
      (activeTab === 'teachers' && !features.teachers) ||
      (activeTab === 'marketplace' && !features.marketplace)
    ) {
      setActiveTab('dashboard');
    }
  }, [activeTab, features]);

  const isParityEnabled = group.settings.parityEnabled !== false;
  const saturdayConfig: SaturdayConfig = group.settings.saturdayConfig || {
    enabled: false,
    mode: 'own',
    overrideDay: 'auto',
  };

  const timezone = useTimezone(
    effectiveDate,
    group.settings.timeSlots,
    group.settings.dayTimeSlots
  );

  const localDate = timezone.targetEffectiveDate;
  const currentWeekType = isParityEnabled
    ? calculateCurrentWeekType(
        localDate,
        group.settings.anchorMonday,
        group.settings.anchorWeekType || 'num'
      )
    : 'num';

  const currentDayKey = getDayOfWeekKey(localDate, saturdayConfig);
  const saturdayMappedDay =
    currentDayKey === 'sat'
      ? resolveEffectiveSaturdayDay(saturdayConfig, localDate)
      : null;

  const activeTimeSlots = useMemo(() => {
    const dayKeyForSlots = saturdayMappedDay || (currentDayKey === 'weekend' ? 'mon' : currentDayKey);
    const customDaySlots = timezone.dayTimeSlots?.[dayKeyForSlots];
    return customDaySlots && customDaySlots.length > 0 ? customDaySlots : timezone.timeSlots;
  }, [timezone.dayTimeSlots, timezone.timeSlots, currentDayKey, saturdayMappedDay]);

  const selectedSubgroupId = group.selectedSubgroupId || undefined;
  const selectedSubgroupObj = group.settings.subgroups?.find((s) => s.id === selectedSubgroupId);
  const academicMode = group.settings.academicMode || 'study';

  const activeClassInfo = useMemo(
    () =>
      getActiveClassInfo(
        schedule,
        localDate,
        currentWeekType,
        activeTimeSlots,
        saturdayConfig,
        isParityEnabled,
        selectedSubgroupId
      ),
    [schedule, localDate, currentWeekType, activeTimeSlots, saturdayConfig, isParityEnabled, selectedSubgroupId]
  );

  const [filterWeek, setFilterWeek] = useState<'current' | 'all' | 'num' | 'denom'>('current');
  const [isEditMode, setIsEditMode] = useState(false);

  // Air Alerts + Class Notifications
  const alertState = useAirAlert(
    group.settings.alertRegion || 'Дніпропетровська область',
    group.settings.alertDistrict || '',
    features.airAlerts !== false
  );

  const notifications = useClassNotifications(
    schedule,
    localDate,
    currentWeekType,
    activeTimeSlots,
    saturdayConfig,
    saturdayMappedDay,
    isParityEnabled,
    selectedSubgroupId
  );

  // Modals (mounted on demand!)
  const [addModalDefaults, setAddModalDefaults] = useState<{
    open: boolean;
    day: DayOfWeek;
    slotId: number;
    weekType: WeekType;
    subgroupId?: string;
  }>({ open: false, day: 'mon', slotId: 1, weekType: 'all' });

  const [subjectToEdit, setSubjectToEdit] = useState<SubjectItem | null>(null);
  const [isBellsOpen, setIsBellsOpen] = useState(false);
  const [isSaturdayOpen, setIsSaturdayOpen] = useState(false);
  const [isTimezoneOpen, setIsTimezoneOpen] = useState(false);
  const [isOnlineOpen, setIsOnlineOpen] = useState(false);
  const [viewedPeer, setViewedPeer] = useState<OnlinePeer | null>(null);

  const disciplines = useMemo(
    () => extractDisciplinesFromSchedule(schedule, group.settings.disciplines || []),
    [schedule, group.settings.disciplines]
  );

  const handleQuickSimulate = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return;
    const target = new Date(nowMs);
    target.setHours(h, m, 0, 0);
    setSimulatedTimeOffset(target.getTime() - nowMs);
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      groupName: group.name,
      schedule,
      notes,
      contacts,
      settings: group.settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unihub-${group.slug}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (jsonStr: string) => {
    const parsed = JSON.parse(jsonStr);
    const rawItems: SubjectItem[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.schedule)
      ? parsed.schedule
      : [];
    if (rawItems.length === 0) {
      throw new Error('JSON не містить масиву розкладу');
    }
    await actions.onImportSchedule(rawItems);
  };

  const handleSaveBells = async (newSlots: TimeSlot[], newDaySlots?: DayTimeSlots) => {
    await actions.onUpdateGroup({
      settings: {
        timeSlots: newSlots,
        dayTimeSlots: newDaySlots || {},
      },
    });
  };

  const handleUpdateSaturday = async (updates: Partial<SaturdayConfig>) => {
    await actions.onUpdateGroup({
      settings: {
        saturdayConfig: { ...saturdayConfig, ...updates },
      },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100 font-comfortaa flex flex-col relative">
      <InteractiveBackgroundGrid darkMode={darkMode} />

      <NotificationToast notification={notifications.activeToast} onDismiss={notifications.dismissToast} />

      {isDemo && (
        <div className="relative z-20 bg-gradient-to-r from-brand-green to-emerald-700 text-white px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-center gap-3 text-center">
          <span>Демо-простір UniHub 2.0 — редагуйте розклад, нотатки та викладачів локально без реєстрації</span>
          <Link
            to="/auth?mode=register"
            className="px-3 py-1 rounded-full bg-white text-emerald-800 hover:bg-emerald-50 transition-colors"
          >
            Створити свою групу →
          </Link>
        </div>
      )}

      <div className="relative z-10 flex-1 max-w-[1850px] w-full mx-auto px-2 sm:px-4 md:px-6 py-2 sm:py-4 flex gap-4 md:gap-6 items-start">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          group={group}
          allGroups={allGroups}
          onSwitchGroup={onSwitchGroup}
          onGoWorkspaces={onGoWorkspaces}
          user={user}
          isDemo={isDemo}
          onlineCount={onlineCount}
          onOpenOnlineModal={() => setIsOnlineOpen(true)}
        />

        <div className="flex-1 min-w-0 flex flex-col min-h-[calc(100vh-2rem)]">
          <TopNavbar
            alertState={alertState}
            showAirAlert={features.airAlerts !== false}
            effectiveDate={localDate}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            simulatedTimeOffset={simulatedTimeOffset}
            setSimulatedTimeOffset={setSimulatedTimeOffset}
            currentUser={user}
            onlineCount={onlineCount}
            onOpenOnlineModal={() => setIsOnlineOpen(true)}
            discordUrl={group.settings.discordUrl}
            timezone={timezone}
            onOpenTimezoneModal={() => setIsTimezoneOpen(true)}
            saturdayMappedDay={saturdayMappedDay}
            academicMode={academicMode}
          />

          <main className="flex-1 py-4 sm:py-6 pb-24 md:pb-10">
            <div className={activeTab === 'dashboard' ? 'block' : 'hidden'}>
              <DashboardOverview
                schedule={schedule}
                effectiveDate={localDate}
                currentWeekType={currentWeekType}
                activeClassInfo={activeClassInfo}
                onEditSubject={(subj) => {
                  if (canEditSchedule) setSubjectToEdit(subj);
                }}
                onViewAllWeek={() => setActiveTab('schedule')}
                onNavigateLinks={features.links ? () => setActiveTab('links') : undefined}
                onNavigateNotes={features.notes ? () => setActiveTab('notes') : undefined}
                onNavigateTeachers={features.teachers ? () => setActiveTab('teachers') : undefined}
                onNavigateAnnouncements={features.announcements ? () => setActiveTab('announcements') : undefined}
                showScheduleModule={features.schedule}
                showLinksModule={features.links}
                showAnnouncementsModule={features.announcements}
                announcements={announcements}
                canManageAnnouncements={canModerate}
                onQuickSimulate={handleQuickSimulate}
                isSimulating={simulatedTimeOffset !== null}
                onResetSimulate={() => setSimulatedTimeOffset(null)}
                isEditMode={isEditMode}
                timeSlots={activeTimeSlots}
                timezone={timezone}
                onOpenTimezoneModal={() => setIsTimezoneOpen(true)}
                saturdayConfig={saturdayConfig}
                saturdayMappedDay={saturdayMappedDay}
                onOpenSaturdayModal={() => setIsSaturdayOpen(true)}
                isParityEnabled={isParityEnabled}
                canEditSchedule={canEditSchedule}
                onOpenElectivesModal={() => setActiveTab('profile')}
                selectedElectiveName={selectedSubgroupObj?.name}
                selectedElectiveId={selectedSubgroupId}
                academicMode={academicMode}
              />
            </div>

            {features.announcements && (
              <div className={activeTab === 'announcements' ? 'block' : 'hidden'}>
                <AnnouncementsView
                  announcements={announcements}
                  canManage={canModerate}
                  onCreateAnnouncement={actions.onCreateAnnouncement}
                  onUpdateAnnouncement={actions.onUpdateAnnouncement}
                  onDeleteAnnouncement={actions.onDeleteAnnouncement}
                />
              </div>
            )}

            {features.schedule && (
              <div className={activeTab === 'schedule' ? 'block' : 'hidden'}>
                <WeeklyScheduleGrid
                  schedule={schedule}
                  effectiveDate={localDate}
                  currentWeekType={currentWeekType}
                  filterWeek={filterWeek}
                  setFilterWeek={setFilterWeek}
                  onEdit={(subj) => {
                    if (canEditSchedule) setSubjectToEdit(subj);
                  }}
                  onAddSlot={(day, slotId, weekType = 'all', subgroupId) => {
                    if (!canEditSchedule) return;
                    setAddModalDefaults({
                      open: true,
                      day,
                      slotId,
                      weekType,
                      subgroupId,
                    });
                  }}
                  onClearDay={canEditSchedule ? (day) => void actions.onClearDaySchedule(day) : undefined}
                  currentActivePairId={activeClassInfo.currentClass?.id}
                  isEditMode={isEditMode}
                  setIsEditMode={setIsEditMode}
                  canEditSchedule={canEditSchedule}
                  timeSlots={timezone.timeSlots}
                  dayTimeSlots={timezone.dayTimeSlots}
                  timezone={timezone}
                  onOpenTimezoneModal={() => setIsTimezoneOpen(true)}
                  saturdayConfig={saturdayConfig}
                  saturdayMappedDay={saturdayMappedDay}
                  onOpenSaturdayModal={() => setIsSaturdayOpen(true)}
                  onOpenBellsModal={() => setIsBellsOpen(true)}
                  isParityEnabled={isParityEnabled}
                  selectedElectiveId={selectedSubgroupId}
                  onOpenElectivesModal={() => setActiveTab('profile')}
                />
              </div>
            )}

            {features.links && (
              <div className={activeTab === 'links' ? 'block' : 'hidden'}>
                <LinksDirectory
                  schedule={schedule}
                  disciplines={disciplines}
                  onUpdateSubject={(item, syncAll) => void actions.onUpdateScheduleItem(item, syncAll)}
                  onUpdateBatch={(items) => {
                    void Promise.all(items.map((it) => actions.onUpdateScheduleItem(it, false)));
                  }}
                  onAddSubjectToSchedule={(item) => void actions.onAddScheduleItem(item)}
                  onExportJson={handleExportJson}
                  onImportJson={(json) => void handleImportJson(json)}
                  isEditMode={isEditMode}
                  setIsEditMode={setIsEditMode}
                  canEditSchedule={canEditSchedule}
                  discordUrl={group.settings.discordUrl}
                  timeSlots={timezone.timeSlots}
                  subgroups={group.settings.subgroups}
                  selectedSubgroupId={selectedSubgroupId}
                  onOpenSubgroupsModal={() => setActiveTab('profile')}
                />
              </div>
            )}

            {features.notes !== false && (
              <div className={activeTab === 'notes' ? 'block' : 'hidden'}>
                <NotesView
                  contacts={contacts}
                  notes={notes}
                  groupId={isDemo ? undefined : group.id}
                  currentUserId={user?.id}
                  canModerate={canModerate}
                  canCreate={canCreateNotes}
                  onAddContact={(c) => actions.onAddContact(c)}
                  onUpdateContact={(c) => actions.onUpdateContact(c)}
                  onDeleteContact={(id) => actions.onDeleteContact(id)}
                  onTogglePinContact={(id) => {
                    const target = contacts.find((c) => c.id === id);
                    if (target) return actions.onUpdateContact({ ...target, isPinned: !target.isPinned });
                  }}
                  onAddNote={(n) => actions.onAddNote(n)}
                  onUpdateNote={(n) => actions.onUpdateNote(n)}
                  onDeleteNote={(id) => actions.onDeleteNote(id)}
                  onTogglePinNote={(id) => {
                    const target = notes.find((n) => n.id === id);
                    if (target) return actions.onUpdateNote({ ...target, isPinned: !target.isPinned });
                  }}
                  onExportJson={handleExportJson}
                  onImportJson={canModerate ? (j) => void handleImportJson(j) : undefined}
                />
              </div>
            )}

            {features.teachers !== false && (
              <div className={activeTab === 'teachers' ? 'block' : 'hidden'}>
                <TeachersView
                  teachers={teachers}
                  currentUserId={user?.id}
                  currentUserNickname={user?.nickname}
                  isRegistered={Boolean(user) || isDemo}
                  onNavigateProfile={() => (isDemo ? onGoAuth() : setActiveTab('profile'))}
                  isAdmin={canModerate}
                  onToggleLike={(teacherId) => void actions.onVoteTeacher(teacherId, 'like')}
                  onToggleDislike={(teacherId) => void actions.onVoteTeacher(teacherId, 'dislike')}
                  onAddComment={(teacherId, comment) => void actions.onAddTeacherComment(teacherId, comment)}
                  onDeleteComment={(teacherId, commentId) => void actions.onDeleteTeacherComment(teacherId, commentId)}
                  onUpdateTeacher={(teacherId, updates) => void actions.onUpdateTeacher(teacherId, updates)}
                  onAddTeacher={(data) => void actions.onAddTeacher(data)}
                  onDeleteTeacher={(teacherId) => void actions.onDeleteTeacher(teacherId)}
                />
              </div>
            )}

            {features.marketplace !== false && (
              <div className={activeTab === 'marketplace' ? 'block' : 'hidden'}>
                <MarketplaceView
                  items={marketplace}
                  schedule={schedule}
                  currentUserId={user?.id}
                  currentUserNickname={user?.nickname}
                  isRegistered={Boolean(user) || isDemo}
                  onNavigateProfile={() => (isDemo ? onGoAuth() : setActiveTab('profile'))}
                  isAdmin={canModerate}
                  onCreateListing={(listing) => void actions.onCreateListing(listing)}
                  onUpdateListing={(id, updates) => void actions.onUpdateListing(id, updates)}
                  onDeleteListing={(id) => void actions.onDeleteListing(id)}
                  onToggleStatus={(id, next) => void actions.onToggleListingStatus(id, next)}
                />
              </div>
            )}

            <div className={activeTab === 'profile' ? 'block' : 'hidden'}>
              <ProfileView
                user={user}
                group={group}
                liveTimeSpentSeconds={liveTimeSpentSeconds}
                isDemo={isDemo}
                onUpdateProfile={actions.onUpdateProfile}
                onUploadAvatar={actions.onUploadAvatar}
                onClearAvatar={actions.onClearAvatar}
                onUpdateMembership={actions.onUpdateMembership}
                onLogout={actions.onLogout}
                onGoAuth={onGoAuth}
              />
            </div>

            <div className={activeTab === 'settings' ? 'block' : 'hidden'}>
              <SettingsView
                group={group}
                members={members}
                currentUserId={user?.id}
                isDemo={isDemo}
                timezoneInfo={timezone.metadata}
                notificationSettings={notifications.settings}
                onUpdateNotificationSettings={notifications.updateSettings}
                onTestNotification={notifications.testNotification}
                onRequestBrowserPermission={notifications.requestPermission}
                onOpenBellsModal={() => setIsBellsOpen(true)}
                onOpenSaturdayModal={() => setIsSaturdayOpen(true)}
                onOpenTimezoneModal={() => setIsTimezoneOpen(true)}
                onUpdateGroup={actions.onUpdateGroup}
                onUpdateMembership={actions.onUpdateMembership}
                onRegenerateInvite={actions.onRegenerateInvite}
                onChangeMemberRole={actions.onChangeMemberRole}
                onRemoveMember={actions.onRemoveMember}
                onViewMemberProfile={(member) =>
                  setViewedPeer({
                    userId: member.userId,
                    nickname: member.nickname,
                    avatarUrl: member.avatarUrl,
                    avatarFrame: member.avatarFrame,
                    role: member.role,
                    groupTitle: member.groupTitle,
                    stats: member.stats,
                    lastSeen: Date.now(),
                    isSelf: member.userId === user?.id,
                  })
                }
                onDeleteGroup={actions.onDeleteGroup}
                onExportJson={handleExportJson}
                onImportScheduleJson={canModerate ? handleImportJson : undefined}
              />
            </div>
          </main>
        </div>
      </div>

      <MobileBottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        features={features}
      />

      {/* Lazy / On-Demand Modals */}
      {addModalDefaults.open && (
        <AddSubjectModal
          isOpen={addModalDefaults.open}
          onClose={() => setAddModalDefaults((s) => ({ ...s, open: false }))}
          onAdd={(item) => void actions.onAddScheduleItem(item)}
          defaultDay={addModalDefaults.day}
          defaultSlotId={addModalDefaults.slotId}
          defaultWeekType={addModalDefaults.weekType}
          defaultSubgroupId={addModalDefaults.subgroupId}
          selectedSubgroupId={selectedSubgroupId}
          subgroups={group.settings.subgroups}
          timeSlots={timezone.baseKyivSlots}
          disciplines={disciplines}
          onOpenBellsModal={() => {
            setAddModalDefaults((s) => ({ ...s, open: false }));
            setIsBellsOpen(true);
          }}
          isParityEnabled={isParityEnabled}
        />
      )}

      {subjectToEdit && (
        <EditSubjectModal
          subject={subjectToEdit}
          isOpen={Boolean(subjectToEdit)}
          onClose={() => setSubjectToEdit(null)}
          onSave={(updated, syncAll) => void actions.onUpdateScheduleItem(updated, syncAll)}
          onDelete={(id) => void actions.onDeleteScheduleItem(id)}
          onDuplicate={(subj, targetDay, targetSlotId, targetWeekType) =>
            void actions.onAddScheduleItem({
              ...subj,
              day: targetDay,
              slotId: targetSlotId,
              weekType: targetWeekType || subj.weekType,
            })
          }
          allSchedule={schedule}
          timeSlots={timezone.baseKyivSlots}
          onOpenBellsModal={() => {
            setSubjectToEdit(null);
            setIsBellsOpen(true);
          }}
          isParityEnabled={isParityEnabled}
          subgroups={group.settings.subgroups}
          selectedSubgroupId={selectedSubgroupId}
        />
      )}

      {isBellsOpen && (
        <BellsScheduleModal
          isOpen={isBellsOpen}
          onClose={() => setIsBellsOpen(false)}
          timeSlots={timezone.baseKyivSlots}
          dayTimeSlots={group.settings.dayTimeSlots}
          onSaveTimeSlots={(slots, daySlots) => void handleSaveBells(slots, daySlots)}
        />
      )}

      {isSaturdayOpen && (
        <SaturdaySettingsModal
          isOpen={isSaturdayOpen}
          onClose={() => setIsSaturdayOpen(false)}
          saturdayConfig={saturdayConfig}
          onUpdateConfig={(u) => void handleUpdateSaturday(u)}
          effectiveDate={localDate}
          currentWeekType={currentWeekType}
        />
      )}

      {isTimezoneOpen && (
        <TimezoneSelectorModal
          isOpen={isTimezoneOpen}
          onClose={() => setIsTimezoneOpen(false)}
          timezone={timezone}
        />
      )}

      {isOnlineOpen && (
        <OnlineUsersModal
          isOpen={isOnlineOpen}
          onClose={() => setIsOnlineOpen(false)}
          onlineUsers={onlinePeers}
          onViewProfile={(peer) => {
            setIsOnlineOpen(false);
            setViewedPeer(peer);
          }}
        />
      )}

      {viewedPeer && (
        <ViewStudentProfileModal
          isOpen={Boolean(viewedPeer)}
          onClose={() => setViewedPeer(null)}
          student={viewedPeer}
          member={members.find((m) => m.userId === viewedPeer.userId) || null}
          isCurrentUser={viewedPeer.userId === user?.id}
          onGoToOwnProfile={() => {
            setViewedPeer(null);
            setActiveTab('profile');
          }}
        />
      )}
    </div>
  );
};
