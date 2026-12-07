import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGroupData } from '../hooks/useGroupData';
import { useGroupPresence } from '../hooks/useGroupPresence';
import { WorkspaceActions, WorkspaceShell } from '../components/WorkspaceShell';

export const GroupWorkspacePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    user,
    groups,
    isLoading: authLoading,
    liveTimeSpentSeconds,
    refreshMe,
    logout,
    updateProfile,
    trackPairClickStat,
    uploadAvatar,
    clearAvatar,
  } = useAuth();

  useEffect(() => {
    if (!authLoading && !user) {
      const target = `${location.pathname}${location.search}`;
      navigate(`/auth?redirect=${encodeURIComponent(target)}`, { replace: true });
    }
  }, [authLoading, user, navigate, location.pathname, location.search]);

  const groupData = useGroupData(user ? slug : undefined, () => {
    void refreshMe();
    navigate('/workspaces', { replace: true });
  });
  const { onlinePeers, onlineCount } = useGroupPresence(
    groupData.group?.id,
    user?.id,
    Boolean(groupData.group?.id && user?.id)
  );

  // Track unique pair clicks cleanly via atomic backend counter (15s anti-double-click guard per pair)
  useEffect(() => {
    if (!user) return;
    const recentClicks = new Map<string, number>();
    const onClick = (ev: Event) => {
      const customEv = ev as CustomEvent<{ id?: string }>;
      const pairId = customEv.detail?.id || 'default';
      const now = Date.now();
      const last = recentClicks.get(pairId) || 0;
      if (now - last < 15_000) return;
      recentClicks.set(pairId, now);
      void trackPairClickStat();
    };
    window.addEventListener('unihub_pair_click', onClick);
    return () => window.removeEventListener('unihub_pair_click', onClick);
  }, [user?.id, trackPairClickStat]);

  if (authLoading || groupData.isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] flex flex-col items-center justify-center gap-3 font-comfortaa text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-brand-green dark:text-emerald-400" />
        <span className="text-xs font-bold">Завантаження простору групи...</span>
      </div>
    );
  }

  if (groupData.error || !groupData.group) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] flex items-center justify-center p-4 font-comfortaa">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 text-center shadow-card space-y-4">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">Немає доступу або групу не знайдено</h1>
          <p className="text-xs text-slate-500">{groupData.error || 'Можливо, вас видалили з групи або посилання невірне.'}</p>
          <Link
            to="/workspaces"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-brand-green text-white text-xs font-bold"
          >
            До моїх просторів
          </Link>
        </div>
      </div>
    );
  }

  const actions: WorkspaceActions = {
    onUpdateGroup: async (patch) => {
      await groupData.updateGroupSettings(patch);
      await refreshMe();
    },
    onUpdateMembership: async (patch) => {
      await groupData.updateMembership(patch);
      await refreshMe();
    },
    onRegenerateInvite: () => groupData.regenerateInviteCode(),
    onChangeMemberRole: (targetUserId, role) => groupData.changeMemberRole(targetUserId, role),
    onRemoveMember: async (targetUserId) => {
      await groupData.removeMember(targetUserId);
      if (targetUserId === user?.id) {
        await refreshMe();
        navigate('/workspaces', { replace: true });
      }
    },
    onDeleteGroup: async () => {
      await groupData.deleteGroup();
      await refreshMe();
      navigate('/workspaces', { replace: true });
    },
    onAddScheduleItem: (item) => groupData.addScheduleItem(item),
    onUpdateScheduleItem: (updated, syncAll) => groupData.updateScheduleItem(updated, syncAll),
    onDeleteScheduleItem: (id) => groupData.deleteScheduleItem(id),
    onClearDaySchedule: (day) => groupData.clearDaySchedule(day),
    onImportSchedule: (items) => groupData.importSchedule(items),
    onSaveScheduleException: (payload) => groupData.saveScheduleException(payload),
    onDeleteScheduleException: (exceptionId) => groupData.deleteScheduleException(exceptionId),
    onAddNote: async (note) => {
      await groupData.addNote(note);
      await refreshMe();
    },
    onUpdateNote: (note) => groupData.updateNote(note),
    onDeleteNote: (id) => groupData.deleteNote(id),
    onAddContact: (contact) => groupData.addContact(contact),
    onUpdateContact: (contact) => groupData.updateContact(contact),
    onDeleteContact: (id) => groupData.deleteContact(id),
    onAddTeacher: (data) => groupData.addTeacher(data),
    onUpdateTeacher: (teacherId, updates) => groupData.updateTeacher(teacherId, updates),
    onDeleteTeacher: (teacherId) => groupData.deleteTeacher(teacherId),
    onVoteTeacher: (teacherId, vote) => groupData.voteTeacher(teacherId, vote),
    onAddTeacherComment: (teacherId, comment) => groupData.addTeacherComment(teacherId, comment),
    onDeleteTeacherComment: (teacherId, commentId) => groupData.deleteTeacherComment(teacherId, commentId),
    onCreateListing: (listing) => groupData.createListing(listing),
    onUpdateListing: (id, updates) => groupData.updateListing(id, updates),
    onDeleteListing: (id) => groupData.deleteListing(id),
    onToggleListingStatus: (id, nextStatus) => groupData.toggleListingStatus(id, nextStatus),
    onCreateAnnouncement: (data) => groupData.createAnnouncement(data),
    onUpdateAnnouncement: (id, updates) => groupData.updateAnnouncement(id, updates),
    onDeleteAnnouncement: (id) => groupData.deleteAnnouncement(id),
    onUpdateProfile: (updates) => updateProfile(updates),
    onUploadAvatar: (dataUrl) => uploadAvatar(dataUrl),
    onClearAvatar: () => clearAvatar(),
    onLogout: async () => {
      await logout();
      navigate('/', { replace: true });
    },
  };

  return (
    <WorkspaceShell
      group={groupData.group}
      allGroups={groups}
      members={groupData.members}
      schedule={groupData.schedule}
      scheduleExceptions={groupData.scheduleExceptions}
      notes={groupData.notes}
      contacts={groupData.contacts}
      teachers={groupData.teachers}
      marketplace={groupData.marketplace}
      announcements={groupData.announcements}
      user={user}
      liveTimeSpentSeconds={liveTimeSpentSeconds}
      onlinePeers={onlinePeers}
      onlineCount={onlineCount}
      isDemo={false}
      onSwitchGroup={(nextSlug) => navigate(`/g/${nextSlug}`)}
      onGoWorkspaces={() => navigate('/workspaces')}
      onGoAuth={() => navigate('/auth')}
      actions={actions}
    />
  );
};
