import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '../api/client';
import {
  GroupAnnouncement,
  GroupMember,
  GroupSummary,
  ImportantContact,
  ImportantNote,
  MarketplaceItem,
  ScheduleException,
  SubjectItem,
  TeacherProfile,
} from '../types';
import { WorkspaceActions, WorkspaceShell } from '../components/WorkspaceShell';

interface DemoPayload {
  group: GroupSummary;
  schedule: SubjectItem[];
  scheduleExceptions?: ScheduleException[];
  notes: ImportantNote[];
  contacts: ImportantContact[];
  teachers: TeacherProfile[];
  marketplace: MarketplaceItem[];
  announcements?: GroupAnnouncement[];
  members: GroupMember[];
}

export const DemoWorkspacePage: React.FC = () => {
  const navigate = useNavigate();
  const [group, setGroup] = useState<GroupSummary | null>(null);
  const [schedule, setSchedule] = useState<SubjectItem[]>([]);
  const [scheduleExceptions, setScheduleExceptions] = useState<ScheduleException[]>([]);
  const [notes, setNotes] = useState<ImportantNote[]>([]);
  const [contacts, setContacts] = useState<ImportantContact[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [marketplace, setMarketplace] = useState<MarketplaceItem[]>([]);
  const [announcements, setAnnouncements] = useState<GroupAnnouncement[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<DemoPayload>('/api/demo')
      .then((res) => {
        setGroup(res.group);
        setSchedule(res.schedule || []);
        setScheduleExceptions(res.scheduleExceptions || []);
        setNotes(res.notes || []);
        setContacts(res.contacts || []);
        setTeachers(res.teachers || []);
        setMarketplace(res.marketplace || []);
        setAnnouncements(res.announcements || []);
        setMembers(res.members || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !group) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F14] flex flex-col items-center justify-center gap-3 font-comfortaa text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-brand-green dark:text-emerald-400" />
        <span className="text-xs font-bold">Завантаження демо-простору...</span>
      </div>
    );
  }

  const actions: WorkspaceActions = {
    onUpdateGroup: async (patch) => {
      setGroup((prev) =>
        prev
          ? {
              ...prev,
              ...patch,
              settings: patch.settings ? { ...prev.settings, ...patch.settings } : prev.settings,
            }
          : prev
      );
    },
    onUpdateMembership: async (patch) => {
      setGroup((prev) => (prev ? { ...prev, ...patch } : prev));
    },
    onRegenerateInvite: async () => 'demo-invite',
    onChangeMemberRole: async () => {},
    onRemoveMember: async () => {},
    onAddScheduleItem: async (item) => {
      setSchedule((prev) => [...prev, { ...item, id: `demo-s-${Date.now()}` }]);
    },
    onUpdateScheduleItem: async (updated, syncAll) => {
      const targetNorm = updated.name.trim().toLowerCase();
      setSchedule((prev) =>
        prev.map((it) => {
          if (it.id === updated.id) return updated;
          if (syncAll && !it.isHoliday && it.name.trim().toLowerCase() === targetNorm) {
            return {
              ...it,
              teacher: updated.teacher,
              zoomUrl: updated.zoomUrl,
              meetUrl: updated.meetUrl,
              teamsUrl: updated.teamsUrl,
              classroomUrl: updated.classroomUrl,
            };
          }
          return it;
        })
      );
    },
    onDeleteScheduleItem: async (id) => {
      setSchedule((prev) => prev.filter((it) => it.id !== id));
    },
    onClearDaySchedule: async (day) => {
      setSchedule((prev) => prev.filter((it) => it.day !== day));
    },
    onImportSchedule: async (items) => {
      setSchedule(items);
    },
    onSaveScheduleException: async (payload) => {
      setScheduleExceptions((prev) => {
        if (payload.targetScheduleItemId) {
          const rest = prev.filter(
            (ex) =>
              !(
                ex.targetScheduleItemId === payload.targetScheduleItemId &&
                ex.date === payload.date
              )
          );
          return [...rest, { ...payload, id: `demo-ex-${Date.now()}` }];
        }
        if (payload.id) {
          return prev.map((ex) => (ex.id === payload.id ? { ...payload, id: payload.id } : ex));
        }
        return [...prev, { ...payload, id: `demo-ex-${Date.now()}` }];
      });
    },
    onDeleteScheduleException: async (exceptionId) => {
      setScheduleExceptions((prev) => prev.filter((ex) => ex.id !== exceptionId));
    },
    onAddNote: async (note) => {
      setNotes((prev) => [
        { ...note, id: `demo-n-${Date.now()}`, authorNickname: 'Гість', updatedAt: new Date().toLocaleDateString('uk-UA') },
        ...prev,
      ]);
    },
    onUpdateNote: async (note) => {
      setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...note, updatedAt: 'Щойно' } : n)));
    },
    onDeleteNote: async (id) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
    },
    onAddContact: async (c) => {
      setContacts((prev) => [{ ...c, id: `demo-c-${Date.now()}` }, ...prev]);
    },
    onUpdateContact: async (c) => {
      setContacts((prev) => prev.map((it) => (it.id === c.id ? c : it)));
    },
    onDeleteContact: async (id) => {
      setContacts((prev) => prev.filter((it) => it.id !== id));
    },
    onAddTeacher: async (data) => {
      setTeachers((prev) => [
        {
          id: `demo-t-${Date.now()}`,
          name: data.name,
          fullName: data.fullName,
          department: data.department,
          email: data.email,
          phone: data.phone,
          telegram: data.telegram,
          subjects: data.subjects || [],
          likes: [],
          dislikes: [],
          comments: [],
        },
        ...prev,
      ]);
    },
    onUpdateTeacher: async (id, updates) => {
      setTeachers((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
    },
    onDeleteTeacher: async (id) => {
      setTeachers((prev) => prev.filter((t) => t.id !== id));
    },
    onVoteTeacher: async (id, vote) => {
      setTeachers((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const uid = 'demo-guest';
          const likes = t.likes.filter((x) => x !== uid);
          const dislikes = t.dislikes.filter((x) => x !== uid);
          if (vote === 'like' && !t.likes.includes(uid)) likes.push(uid);
          if (vote === 'dislike' && !t.dislikes.includes(uid)) dislikes.push(uid);
          return { ...t, likes, dislikes };
        })
      );
    },
    onAddTeacherComment: async (id, comment) => {
      setTeachers((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                comments: [
                  ...t.comments,
                  {
                    id: `demo-cm-${Date.now()}`,
                    authorNickname: comment.isAnonymous ? 'Анонімний студент' : 'Гість (Демо)',
                    authorId: comment.isAnonymous ? undefined : 'demo-guest',
                    isAnonymous: Boolean(comment.isAnonymous),
                    isMine: true,
                    text: comment.text,
                    rating: comment.rating,
                    createdAt: Date.now(),
                  },
                ],
              }
            : t
        )
      );
    },
    onDeleteTeacherComment: async (id, commentId) => {
      setTeachers((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, comments: t.comments.filter((c) => c.id !== commentId) } : t
        )
      );
    },
    onCreateListing: async (listing) => {
      setMarketplace((prev) => [
        {
          ...listing,
          id: `demo-m-${Date.now()}`,
          authorId: listing.isAnonymous ? undefined : 'demo-guest',
          isMine: true,
          status: 'open',
          createdAt: Date.now(),
        },
        ...prev,
      ]);
    },
    onUpdateListing: async (id, updates) => {
      setMarketplace((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)));
    },
    onDeleteListing: async (id) => {
      setMarketplace((prev) => prev.filter((m) => m.id !== id));
    },
    onToggleListingStatus: async (id, next) => {
      setMarketplace((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, status: next || (m.status === 'open' ? 'completed' : 'open') } : m
        )
      );
    },
    onCreateAnnouncement: async (data) => {
      setAnnouncements((prev) => [
        {
          id: `demo-ann-${Date.now()}`,
          authorNickname: 'Гість (Демо)',
          ...data,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        ...prev,
      ]);
    },
    onUpdateAnnouncement: async (id, updates) => {
      setAnnouncements((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...updates, updatedAt: Date.now() } : a))
      );
    },
    onDeleteAnnouncement: async (id) => {
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    },
    onUpdateProfile: async () => {},
    onUploadAvatar: async () => '',
    onClearAvatar: async () => {},
    onLogout: async () => {},
  };

  return (
    <WorkspaceShell
      group={group}
      allGroups={[group]}
      members={members}
      schedule={schedule}
      scheduleExceptions={scheduleExceptions}
      notes={notes}
      contacts={contacts}
      teachers={teachers}
      marketplace={marketplace}
      announcements={announcements}
      user={null}
      onlinePeers={[]}
      onlineCount={members.length || 3}
      isDemo
      onSwitchGroup={() => {}}
      onGoWorkspaces={() => navigate('/')}
      onGoAuth={() => navigate('/auth?mode=register')}
      actions={actions}
    />
  );
};
