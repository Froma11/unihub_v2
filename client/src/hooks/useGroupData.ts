import { useState, useEffect, useCallback, useRef } from 'react';
import {
  AnnouncementPriority,
  Discipline,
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
  ScheduleException,
  SubjectItem,
  TeacherProfile,
} from '../types';
import { ApiError, apiRequest } from '../api/client';

export function extractDisciplinesFromSchedule(
  scheduleItems: SubjectItem[],
  currentDisciplines: Discipline[] = []
): Discipline[] {
  const map = new Map<string, Discipline>();
  for (const d of currentDisciplines) {
    if (d?.name?.trim()) {
      map.set(d.name.trim().toLowerCase(), d);
    }
  }
  for (const it of scheduleItems) {
    if (!it.isHoliday && it.name?.trim()) {
      const key = it.name.trim().toLowerCase();
      const ex = map.get(key);
      map.set(key, {
        id: ex?.id || `disc-${key.replace(/[^a-z0-9а-яіїєґ]/gi, '_') || Date.now()}`,
        name: it.name.trim(),
        teacher: it.teacher?.trim() || ex?.teacher || '',
        zoomUrl: it.zoomUrl?.trim() || ex?.zoomUrl || '',
        meetUrl: it.meetUrl?.trim() || ex?.meetUrl || '',
        teamsUrl: it.teamsUrl?.trim() || ex?.teamsUrl || '',
        classroomUrl: it.classroomUrl?.trim() || ex?.classroomUrl || '',
        notes: ex?.notes || '',
        room: it.room?.trim() || ex?.room || '',
        subgroupId: it.subgroupId || ex?.subgroupId,
        updatedAt: Math.max(ex?.updatedAt || 0, Date.now()),
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
}

export function useGroupData(slugOrId: string | undefined, onAccessRevoked?: () => void) {
  const [group, setGroup] = useState<GroupSummary | null>(null);
  const [schedule, setSchedule] = useState<SubjectItem[]>([]);
  const [scheduleExceptions, setScheduleExceptions] = useState<ScheduleException[]>([]);
  const [notes, setNotes] = useState<ImportantNote[]>([]);
  const [contacts, setContacts] = useState<ImportantContact[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [marketplace, setMarketplace] = useState<MarketplaceItem[]>([]);
  const [announcements, setAnnouncements] = useState<GroupAnnouncement[]>([]);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);
  const revokedRef = useRef(onAccessRevoked);
  revokedRef.current = onAccessRevoked;
  const prevFeaturesRef = useRef<Record<string, boolean | undefined>>({});

  const syncMembersAndRoleQuiet = useCallback(async (groupId: string) => {
    try {
      const [gRes, mRes] = await Promise.all([
        apiRequest<{ group: GroupSummary }>(`/api/groups/${groupId}`),
        apiRequest<{ members: GroupMember[] }>(`/api/groups/${groupId}/members`),
      ]);
      setGroup(gRes.group);
      setMembers(mRes.members || []);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
        revokedRef.current?.();
      }
    }
  }, []);

  const loadAll = useCallback(async () => {
    if (!slugOrId) return;
    setIsLoading(true);
    setError(null);
    try {
      const gRes = await apiRequest<{ group: GroupSummary }>(`/api/groups/${encodeURIComponent(slugOrId)}`);
      const g = gRes.group;
      setGroup(g);
      prevFeaturesRef.current = { ...(g.settings?.features || {}) };

      const [schedRes, notesRes, membersRes, teachersRes, marketRes, annRes] = await Promise.all([
        apiRequest<{ items: SubjectItem[]; exceptions?: ScheduleException[] }>(`/api/groups/${g.id}/schedule`),
        g.settings.features?.notes !== false
          ? apiRequest<{ notes: ImportantNote[]; contacts: ImportantContact[] }>(`/api/groups/${g.id}/notes`)
          : Promise.resolve({ notes: [], contacts: [] }),
        apiRequest<{ members: GroupMember[] }>(`/api/groups/${g.id}/members`),
        g.settings.features?.teachers !== false
          ? apiRequest<{ teachers: TeacherProfile[] }>(`/api/groups/${g.id}/teachers`)
          : Promise.resolve({ teachers: [] }),
        g.settings.features?.marketplace !== false
          ? apiRequest<{ items: MarketplaceItem[] }>(`/api/groups/${g.id}/marketplace`)
          : Promise.resolve({ items: [] }),
        g.settings.features?.announcements !== false
          ? apiRequest<{ announcements: GroupAnnouncement[] }>(`/api/groups/${g.id}/announcements`).catch(() => ({
              announcements: [],
            }))
          : Promise.resolve({ announcements: [] }),
      ]);

      setSchedule(schedRes.items || []);
      setScheduleExceptions(schedRes.exceptions || []);
      setNotes(notesRes.notes || []);
      setContacts(notesRes.contacts || []);
      setMembers(membersRes.members || []);
      setTeachers(teachersRes.teachers || []);
      setMarketplace(marketRes.items || []);
      setAnnouncements(annRes.announcements || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити дані групи');
    } finally {
      setIsLoading(false);
    }
  }, [slugOrId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Real-time SSE bus for active group
  useEffect(() => {
    if (!group?.id) return;
    const es = new EventSource(`/api/groups/${group.id}/events`, { withCredentials: true });
    esRef.current = es;

    es.addEventListener('init', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (Array.isArray(data?.presence)) {
          window.dispatchEvent(new CustomEvent('unihub_v2_sse_presence', { detail: data.presence }));
        }
      } catch {}
    });

    es.addEventListener('presence', (e: MessageEvent) => {
      try {
        window.dispatchEvent(new CustomEvent('unihub_v2_sse_presence', { detail: JSON.parse(e.data) }));
      } catch {}
    });

    es.addEventListener('schedule', (e: MessageEvent) => {
      try {
        const items = JSON.parse(e.data);
        if (Array.isArray(items)) setSchedule(items);
      } catch {}
    });

    es.addEventListener('schedule_exceptions', (e: MessageEvent) => {
      try {
        const list = JSON.parse(e.data);
        if (Array.isArray(list)) setScheduleExceptions(list);
      } catch {}
    });

    es.addEventListener('notes', (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        if (Array.isArray(data?.notes)) setNotes(data.notes);
        if (Array.isArray(data?.contacts)) setContacts(data.contacts);
      } catch {}
    });

    es.addEventListener('teachers', (e: MessageEvent) => {
      try {
        const list = JSON.parse(e.data);
        if (Array.isArray(list)) {
          setTeachers((prev) => {
            const mineByCommentId = new Map<string, boolean>();
            for (const t of prev) {
              for (const c of t.comments || []) {
                if (c.isMine !== undefined) mineByCommentId.set(c.id, c.isMine);
              }
            }
            return list.map((t: TeacherProfile) => ({
              ...t,
              comments: (t.comments || []).map((c) => ({
                ...c,
                ...(c.isMine === undefined && mineByCommentId.has(c.id) ? { isMine: mineByCommentId.get(c.id) } : {}),
              })),
            }));
          });
        }
      } catch {}
    });

    es.addEventListener('marketplace', (e: MessageEvent) => {
      try {
        const list = JSON.parse(e.data);
        if (Array.isArray(list)) {
          setMarketplace((prev) => {
            const mineById = new Map<string, boolean>();
            for (const it of prev) {
              if (it.isMine !== undefined) mineById.set(it.id, it.isMine);
            }
            return list.map((it: MarketplaceItem) => ({
              ...it,
              ...(it.isMine === undefined && mineById.has(it.id) ? { isMine: mineById.get(it.id) } : {}),
            }));
          });
        }
      } catch {}
    });

    es.addEventListener('announcements', (e: MessageEvent) => {
      try {
        const list = JSON.parse(e.data);
        if (Array.isArray(list)) setAnnouncements(list);
      } catch {}
    });

    es.addEventListener('settings', (e: MessageEvent) => {
      try {
        const updated = JSON.parse(e.data);
        if (updated?.id) {
          setGroup((prev) =>
            prev
              ? {
                  ...prev,
                  ...updated,
                  myRole: prev.myRole,
                  groupTitle: prev.groupTitle,
                  selectedSubgroupId: prev.selectedSubgroupId,
                }
              : prev
          );
          const prevFeatures = prevFeaturesRef.current;
          const nextFeatures: Record<string, boolean | undefined> = updated?.settings?.features || {};
          // Quietly sync only modules that were just re-enabled
          if (prevFeatures.notes === false && nextFeatures.notes !== false) {
            apiRequest<{ notes: ImportantNote[]; contacts: ImportantContact[] }>(`/api/groups/${group.id}/notes`)
              .then((r) => {
                setNotes(r.notes || []);
                setContacts(r.contacts || []);
              })
              .catch(() => {});
          }
          if (prevFeatures.teachers === false && nextFeatures.teachers !== false) {
            apiRequest<{ teachers: TeacherProfile[] }>(`/api/groups/${group.id}/teachers`)
              .then((r) => setTeachers(r.teachers || []))
              .catch(() => {});
          }
          if (prevFeatures.marketplace === false && nextFeatures.marketplace !== false) {
            apiRequest<{ items: MarketplaceItem[] }>(`/api/groups/${group.id}/marketplace`)
              .then((r) => setMarketplace(r.items || []))
              .catch(() => {});
          }
          if (prevFeatures.announcements === false && nextFeatures.announcements !== false) {
            apiRequest<{ announcements: GroupAnnouncement[] }>(`/api/groups/${group.id}/announcements`)
              .then((r) => setAnnouncements(r.announcements || []))
              .catch(() => {});
          }
          prevFeaturesRef.current = { ...nextFeatures };
        }
      } catch {}
    });

    es.addEventListener('members_changed', () => {
      void syncMembersAndRoleQuiet(group.id);
    });

    es.addEventListener('group_deleted', () => {
      revokedRef.current?.();
    });

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [group?.id, syncMembersAndRoleQuiet]);

  // Group settings & membership actions
  const updateGroupSettings = async (
    payload: {
      name?: string;
      description?: string;
      institutionType?: InstitutionType;
      inviteEnabled?: boolean;
      settings?: Partial<GroupSettings>;
    }
  ) => {
    if (!group) return;
    const res = await apiRequest<{ group: GroupSummary }>(`/api/groups/${group.id}/settings`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setGroup((prev) => (prev ? { ...prev, ...res.group } : res.group));
  };

  const updateMembership = async (updates: {
    groupTitle?: string;
    selectedSubgroupId?: string | null;
    visitedPairIds?: string[];
  }) => {
    if (!group) return;
    const res = await apiRequest<{ groupTitle: string; selectedSubgroupId: string | null; visitedPairIds: string[] }>(
      `/api/groups/${group.id}/membership`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
    setGroup((prev) =>
      prev
        ? {
            ...prev,
            groupTitle: res.groupTitle,
            selectedSubgroupId: res.selectedSubgroupId,
            visitedPairIds: res.visitedPairIds,
          }
        : prev
    );
  };

  const regenerateInviteCode = async () => {
    if (!group) return '';
    const res = await apiRequest<{ inviteCode: string }>(`/api/groups/${group.id}/invite/regenerate`, {
      method: 'POST',
    });
    setGroup((prev) => (prev ? { ...prev, inviteCode: res.inviteCode } : prev));
    return res.inviteCode;
  };

  const changeMemberRole = async (targetUserId: string, role: GroupRole) => {
    if (!group) return;
    await apiRequest(`/api/groups/${group.id}/members/${targetUserId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    await syncMembersAndRoleQuiet(group.id);
  };

  const removeMember = async (targetUserId: string) => {
    if (!group) return;
    await apiRequest(`/api/groups/${group.id}/members/${targetUserId}`, {
      method: 'DELETE',
    });
    setMembers((prev) => prev.filter((m) => m.userId !== targetUserId));
  };

  const deleteGroup = async () => {
    if (!group) return;
    await apiRequest(`/api/groups/${group.id}`, { method: 'DELETE' });
  };

  // Schedule actions
  const addScheduleItem = async (item: Omit<SubjectItem, 'id'>) => {
    if (!group) return;
    const res = await apiRequest<{ items: SubjectItem[] }>(`/api/groups/${group.id}/schedule`, {
      method: 'POST',
      body: JSON.stringify(item),
    });
    setSchedule(res.items);
  };

  const updateScheduleItem = async (updated: SubjectItem, syncAll = false) => {
    if (!group) return;
    if (syncAll) {
      const next = schedule.map((it) => {
        if (it.id === updated.id) return updated;
        if (it.name.trim().toLowerCase() === updated.name.trim().toLowerCase()) {
          return {
            ...it,
            teacher: updated.teacher,
            zoomUrl: updated.zoomUrl,
            meetUrl: updated.meetUrl,
            teamsUrl: updated.teamsUrl,
            classroomUrl: updated.classroomUrl,
            room: updated.room,
          };
        }
        return it;
      });
      const res = await apiRequest<{ items: SubjectItem[]; exceptions?: ScheduleException[] }>(
        `/api/groups/${group.id}/schedule/import`,
        {
          method: 'POST',
          body: JSON.stringify({ schedule: next }),
        }
      );
      setSchedule(res.items);
      if (res.exceptions) setScheduleExceptions(res.exceptions);
      return;
    }

    const res = await apiRequest<{ items: SubjectItem[] }>(`/api/groups/${group.id}/schedule/${updated.id}`, {
      method: 'PATCH',
      body: JSON.stringify(updated),
    });
    setSchedule(res.items);
  };

  const deleteScheduleItem = async (id: string) => {
    if (!group) return;
    const res = await apiRequest<{ items: SubjectItem[]; exceptions?: ScheduleException[] }>(
      `/api/groups/${group.id}/schedule/${id}`,
      {
        method: 'DELETE',
      }
    );
    setSchedule(res.items);
    if (res.exceptions) setScheduleExceptions(res.exceptions);
  };

  const clearDaySchedule = async (day: string) => {
    if (!group) return;
    const res = await apiRequest<{ items: SubjectItem[]; exceptions?: ScheduleException[] }>(
      `/api/groups/${group.id}/schedule/day/${day}`,
      {
        method: 'DELETE',
      }
    );
    setSchedule(res.items);
    if (res.exceptions) setScheduleExceptions(res.exceptions);
  };

  const importSchedule = async (items: SubjectItem[]) => {
    if (!group) return;
    const res = await apiRequest<{ items: SubjectItem[]; exceptions?: ScheduleException[] }>(
      `/api/groups/${group.id}/schedule/import`,
      {
        method: 'POST',
        body: JSON.stringify({ schedule: items }),
      }
    );
    setSchedule(res.items);
    if (res.exceptions) setScheduleExceptions(res.exceptions);
  };

  const saveScheduleException = async (payload: Omit<ScheduleException, 'id'> & { id?: string }) => {
    if (!group) return;
    const res = await apiRequest<{ exception: ScheduleException; exceptions: ScheduleException[] }>(
      `/api/groups/${group.id}/schedule/exceptions`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    setScheduleExceptions(res.exceptions || []);
  };

  const deleteScheduleException = async (exceptionId: string) => {
    if (!group) return;
    const res = await apiRequest<{ exceptions: ScheduleException[] }>(
      `/api/groups/${group.id}/schedule/exceptions/${encodeURIComponent(exceptionId)}`,
      { method: 'DELETE' }
    );
    setScheduleExceptions(res.exceptions || []);
  };

  // Notes & Contacts actions
  const addNote = async (note: Omit<ImportantNote, 'id' | 'updatedAt'>) => {
    if (!group) return;
    const res = await apiRequest<{ notes: ImportantNote[]; contacts: ImportantContact[] }>(
      `/api/groups/${group.id}/notes`,
      {
        method: 'POST',
        body: JSON.stringify(note),
      }
    );
    setNotes(res.notes);
    setContacts(res.contacts);
  };

  const updateNote = async (note: ImportantNote) => {
    if (!group) return;
    const res = await apiRequest<{ notes: ImportantNote[]; contacts: ImportantContact[] }>(
      `/api/groups/${group.id}/notes/${note.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(note),
      }
    );
    setNotes(res.notes);
    setContacts(res.contacts);
  };

  const deleteNote = async (noteId: string) => {
    if (!group) return;
    const res = await apiRequest<{ notes: ImportantNote[]; contacts: ImportantContact[] }>(
      `/api/groups/${group.id}/notes/${noteId}`,
      { method: 'DELETE' }
    );
    setNotes(res.notes);
    setContacts(res.contacts);
  };

  const addContact = async (contact: Omit<ImportantContact, 'id'>) => {
    if (!group) return;
    const res = await apiRequest<{ notes: ImportantNote[]; contacts: ImportantContact[] }>(
      `/api/groups/${group.id}/contacts`,
      {
        method: 'POST',
        body: JSON.stringify(contact),
      }
    );
    setNotes(res.notes);
    setContacts(res.contacts);
  };

  const updateContact = async (contact: ImportantContact) => {
    if (!group) return;
    const res = await apiRequest<{ notes: ImportantNote[]; contacts: ImportantContact[] }>(
      `/api/groups/${group.id}/contacts/${contact.id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(contact),
      }
    );
    setNotes(res.notes);
    setContacts(res.contacts);
  };

  const deleteContact = async (contactId: string) => {
    if (!group) return;
    const res = await apiRequest<{ notes: ImportantNote[]; contacts: ImportantContact[] }>(
      `/api/groups/${group.id}/contacts/${contactId}`,
      { method: 'DELETE' }
    );
    setNotes(res.notes);
    setContacts(res.contacts);
  };

  // Teachers actions
  const addTeacher = async (payload: Partial<TeacherProfile> & { name: string }) => {
    if (!group) return;
    const res = await apiRequest<{ teachers: TeacherProfile[] }>(`/api/groups/${group.id}/teachers`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setTeachers(res.teachers);
  };

  const updateTeacher = async (teacherId: string, updates: Partial<TeacherProfile>) => {
    if (!group) return;
    const res = await apiRequest<{ teachers: TeacherProfile[] }>(`/api/groups/${group.id}/teachers/${teacherId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    setTeachers(res.teachers);
  };

  const deleteTeacher = async (teacherId: string) => {
    if (!group) return;
    const res = await apiRequest<{ teachers: TeacherProfile[] }>(`/api/groups/${group.id}/teachers/${teacherId}`, {
      method: 'DELETE',
    });
    setTeachers(res.teachers);
  };

  const voteTeacher = async (teacherId: string, vote: 'like' | 'dislike' | 'none') => {
    if (!group) return;
    const res = await apiRequest<{ teachers: TeacherProfile[] }>(`/api/groups/${group.id}/teachers/${teacherId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ vote }),
    });
    setTeachers(res.teachers);
  };

  const addTeacherComment = async (
    teacherId: string,
    comment: { text: string; rating?: 'like' | 'dislike' | 'neutral'; isAnonymous?: boolean }
  ) => {
    if (!group) return;
    const res = await apiRequest<{ teachers: TeacherProfile[] }>(
      `/api/groups/${group.id}/teachers/${teacherId}/comments`,
      {
        method: 'POST',
        body: JSON.stringify(comment),
      }
    );
    setTeachers(res.teachers);
  };

  const deleteTeacherComment = async (teacherId: string, commentId: string) => {
    if (!group) return;
    const res = await apiRequest<{ teachers: TeacherProfile[] }>(
      `/api/groups/${group.id}/teachers/${teacherId}/comments/${commentId}`,
      { method: 'DELETE' }
    );
    setTeachers(res.teachers);
  };

  // Marketplace actions
  const createListing = async (listing: Omit<MarketplaceItem, 'id' | 'createdAt' | 'status' | 'authorName'>) => {
    if (!group) return;
    const res = await apiRequest<{ items: MarketplaceItem[] }>(`/api/groups/${group.id}/marketplace`, {
      method: 'POST',
      body: JSON.stringify(listing),
    });
    setMarketplace(res.items);
  };

  const updateListing = async (id: string, updates: Partial<MarketplaceItem>) => {
    if (!group) return;
    const res = await apiRequest<{ items: MarketplaceItem[] }>(`/api/groups/${group.id}/marketplace/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    setMarketplace(res.items);
  };

  const deleteListing = async (id: string) => {
    if (!group) return;
    const res = await apiRequest<{ items: MarketplaceItem[] }>(`/api/groups/${group.id}/marketplace/${id}`, {
      method: 'DELETE',
    });
    setMarketplace(res.items);
  };

  const toggleListingStatus = async (id: string, nextStatus?: MarketplaceStatus) => {
    const cur = marketplace.find((m) => m.id === id);
    if (!cur) return;
    const status = nextStatus || (cur.status === 'open' ? 'completed' : 'open');
    await updateListing(id, { status });
  };

  // Announcements actions (moderator+)
  const createAnnouncement = async (data: {
    title: string;
    content: string;
    priority: AnnouncementPriority;
    isPinned: boolean;
  }) => {
    if (!group) return;
    const res = await apiRequest<{ announcements: GroupAnnouncement[] }>(`/api/groups/${group.id}/announcements`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setAnnouncements(res.announcements);
  };

  const updateAnnouncement = async (
    id: string,
    updates: Partial<{ title: string; content: string; priority: AnnouncementPriority; isPinned: boolean }>
  ) => {
    if (!group) return;
    const res = await apiRequest<{ announcements: GroupAnnouncement[] }>(`/api/groups/${group.id}/announcements/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    setAnnouncements(res.announcements);
  };

  const deleteAnnouncement = async (id: string) => {
    if (!group) return;
    const res = await apiRequest<{ announcements: GroupAnnouncement[] }>(`/api/groups/${group.id}/announcements/${id}`, {
      method: 'DELETE',
    });
    setAnnouncements(res.announcements);
  };

  return {
    group,
    schedule,
    scheduleExceptions,
    notes,
    contacts,
    teachers,
    marketplace,
    announcements,
    members,
    isLoading,
    error,
    reload: loadAll,
    updateGroupSettings,
    updateMembership,
    regenerateInviteCode,
    changeMemberRole,
    removeMember,
    deleteGroup,
    addScheduleItem,
    updateScheduleItem,
    deleteScheduleItem,
    clearDaySchedule,
    importSchedule,
    saveScheduleException,
    deleteScheduleException,
    addNote,
    updateNote,
    deleteNote,
    addContact,
    updateContact,
    deleteContact,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    voteTeacher,
    addTeacherComment,
    deleteTeacherComment,
    createListing,
    updateListing,
    deleteListing,
    toggleListingStatus,
    createAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
  };
}
