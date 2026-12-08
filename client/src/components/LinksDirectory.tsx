import React, { useState, useMemo } from 'react';
import { 
  Link2, 
  Video, 
  VideoOff,
  BookOpen, 
  User, 
  Save, 
  ExternalLink, 
  Copy, 
  Check, 
  Search, 
  Download, 
  Upload,
  Edit3,
  ChevronDown,
  X,
  Layers,
  ChevronsUpDown,
  GraduationCap,
  RotateCcw,
  AlertCircle,
  Lock,
  Plus,
  Trash2
} from 'lucide-react';
import { SubjectItem, DayOfWeek, WeekType, TimeSlot, Discipline, GroupSubgroup } from '../types';
import { DAYS, TIME_SLOTS } from '../utils/scheduleConstants';
import { DiscordIcon } from './DiscordIcon';
import { GoogleMeetIcon } from './GoogleMeetIcon';
import { TeamsIcon } from './TeamsIcon';

interface LinksDirectoryProps {
  schedule: SubjectItem[];
  disciplines?: Discipline[];
  onUpdateSubject: (subject: SubjectItem, syncAllOccurrences?: boolean) => void;
  onUpdateBatch?: (items: SubjectItem[]) => void;
  onUpdateDiscipline?: (discipline: Discipline) => void;
  onDeleteDiscipline?: (id: string) => void;
  onAddSubjectToSchedule?: (item: SubjectItem) => void;
  onExportJson: () => void;
  onImportJson: (json: string) => void;
  isEditMode?: boolean;
  setIsEditMode?: (value: boolean) => void;
  canEditSchedule?: boolean;
  discordUrl?: string;
  timeSlots?: TimeSlot[];
  subgroups?: GroupSubgroup[];
  selectedSubgroupId?: string;
  onOpenSubgroupsModal?: () => void;
}

export interface ScheduleSlotInfo {
  subjectId: string;
  day: DayOfWeek;
  dayName: string;
  dayShort: string;
  slotId: number;
  slotLabel: string;
  slotTime: string;
  weekType: WeekType;
  zoomUrl: string;
  meetUrl: string;
  teamsUrl?: string;
  classroomUrl: string;
  subgroupId?: string;
}

export interface UniqueSubjectGroup {
  key: string;
  name: string;
  teacher: string;
  room: string;
  zoomUrl: string;
  meetUrl: string;
  teamsUrl?: string;
  classroomUrl: string;
  defaultZoomUrl: string;
  defaultMeetUrl: string;
  defaultTeamsUrl?: string;
  defaultClassroomUrl: string;
  hasDifferentZoomLinks: boolean;
  sampleItem: SubjectItem;
  scheduleSlots: ScheduleSlotInfo[];
  subgroupId?: string;
}

/**
 * Cleans and sanitizes link input:
 * - Trims whitespace, tabs, and newlines
 * - Strips quotes (", '), backticks, and brackets (<, >, [, ])
 * - Removes accidental trailing periods/commas from copy-pasting
 * - Automatically prepends https:// if missing on valid domains (zoom.us, classroom.google.com, etc.)
 * - Extracts clean URL if user accidentally pasted text containing a URL
 */
export function sanitizeUrl(input: string | undefined | null): string {
  if (!input) return '';
  let cleaned = input.trim();
  if (!cleaned) return '';

  // Remove surrounding quotes, backticks, angle brackets or parentheses
  cleaned = cleaned.replace(/^[`"'<(\[]+|[`"'>)\]]+$/g, '').trim();

  // If user pasted text containing an http(s) URL (e.g. "Заходьте сюди: https://zoom.us/j/123"), extract it
  const urlMatch = cleaned.match(/(https?:\/\/[^\s"'<>]+)/i);
  if (urlMatch) {
    cleaned = urlMatch[1].trim();
  } else {
    // If no protocol was specified but it starts with domain-like pattern (e.g. "us05web.zoom.us/j/..." or "zoom.us/...")
    if (/^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/.*)?$/i.test(cleaned)) {
      cleaned = `https://${cleaned}`;
    }
  }

  // Remove trailing punctuation that often comes from sentence ending (. or , or ;)
  cleaned = cleaned.replace(/[.,;]+$/, '').trim();

  // Enforce http/https protocol to prevent javascript: or data: pseudo-protocols
  if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
    return '';
  }

  return cleaned;
}

/**
 * Validates that string is a valid HTTP/HTTPS URL or empty
 */
export function isValidUrl(url: string): boolean {
  if (!url) return true; // empty is allowed (clearing a link)
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const LinksDirectory: React.FC<LinksDirectoryProps> = ({
  schedule,
  disciplines = [],
  onUpdateSubject,
  onUpdateBatch,
  onUpdateDiscipline,
  onDeleteDiscipline,
  onAddSubjectToSchedule,
  onExportJson,
  onImportJson,
  isEditMode = false,
  setIsEditMode,
  canEditSchedule = false,
  discordUrl = 'https://discord.gg/',
  timeSlots,
  subgroups = [],
  selectedSubgroupId,
  onOpenSubgroupsModal,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [savedSuccessId, setSavedSuccessId] = useState<string | null>(null);
  
  // Track validation error messages: { [groupKey]: { zoom?: string; meet?: string; teams?: string; classroom?: string } }
  const [validationErrors, setValidationErrors] = useState<Record<string, { zoom?: string; meet?: string; teams?: string; classroom?: string }>>({});

  // Track which accordion cards are expanded (set of group keys)
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  // Group schedule and disciplines into UNIQUE disciplines (deduplicating by subject name)
  const uniqueSubjects: UniqueSubjectGroup[] = useMemo(() => {
    const map = new Map<string, UniqueSubjectGroup>();

    // 1. Seed from saved disciplines catalog (ensures 0-slot disciplines stay in catalog!)
    (disciplines || []).forEach(d => {
      if (!d.name || !d.name.trim()) return;
      const key = d.name.trim().toLowerCase();
      map.set(key, {
        key,
        name: d.name.trim(),
        teacher: d.teacher || '',
        room: d.room || '',
        zoomUrl: d.zoomUrl || '',
        meetUrl: d.meetUrl || '',
        teamsUrl: d.teamsUrl || '',
        classroomUrl: d.classroomUrl || '',
        defaultZoomUrl: d.zoomUrl || '',
        defaultMeetUrl: d.meetUrl || '',
        defaultTeamsUrl: d.teamsUrl || '',
        defaultClassroomUrl: d.classroomUrl || '',
        hasDifferentZoomLinks: false,
        subgroupId: d.subgroupId,
        sampleItem: {
          id: d.id,
          day: 'mon',
          slotId: 1,
          weekType: 'all',
          name: d.name.trim(),
          teacher: d.teacher || '',
          room: d.room || '',
          zoomUrl: d.zoomUrl || '',
          meetUrl: d.meetUrl || '',
          teamsUrl: d.teamsUrl || '',
          classroomUrl: d.classroomUrl || '',
          notes: d.notes || '',
          subgroupId: d.subgroupId,
        },
        scheduleSlots: [],
      });
    });

    // 2. Overlay schedule occurrences
    schedule
      .filter(item => !item.isHoliday)
      .forEach(item => {
        const key = item.name.trim().toLowerCase();
        const dayMeta = DAYS.find(d => d.id === item.day);
        const slots = timeSlots || TIME_SLOTS;
        const slotMeta = slots.find(s => s.id === item.slotId);
        const itemSubgroupId = item.subgroupId;

        const slotInfo: ScheduleSlotInfo = {
          subjectId: item.id,
          day: item.day,
          dayName: dayMeta?.name || item.day,
          dayShort: dayMeta?.shortName || item.day,
          slotId: item.slotId,
          slotLabel: slotMeta?.label || `${item.slotId} пара`,
          slotTime: slotMeta ? `${slotMeta.start}-${slotMeta.end}` : '',
          weekType: item.weekType,
          zoomUrl: item.zoomUrl || '',
          meetUrl: item.meetUrl || '',
          teamsUrl: item.teamsUrl || '',
          classroomUrl: item.classroomUrl || '',
          subgroupId: itemSubgroupId,
        };

        if (!map.has(key)) {
          map.set(key, {
            key,
            name: item.name.trim(),
            teacher: item.teacher || '',
            room: item.room || '',
            zoomUrl: item.zoomUrl || '',
            meetUrl: item.meetUrl || '',
            teamsUrl: item.teamsUrl || '',
            classroomUrl: item.classroomUrl || '',
            defaultZoomUrl: item.zoomUrl || '',
            defaultMeetUrl: item.meetUrl || '',
            defaultTeamsUrl: item.teamsUrl || '',
            defaultClassroomUrl: item.classroomUrl || '',
            hasDifferentZoomLinks: false,
            sampleItem: item,
            scheduleSlots: [slotInfo],
            subgroupId: itemSubgroupId,
          });
        } else {
          const group = map.get(key)!;
          group.scheduleSlots.push(slotInfo);
          if (!group.subgroupId && itemSubgroupId) group.subgroupId = itemSubgroupId;
          if (!group.room && item.room) group.room = item.room;
          if (!group.zoomUrl && item.zoomUrl) {
            group.zoomUrl = item.zoomUrl;
            group.defaultZoomUrl = item.zoomUrl;
          }
          if (!group.meetUrl && item.meetUrl) {
            group.meetUrl = item.meetUrl;
            group.defaultMeetUrl = item.meetUrl;
          }
          if (!group.teamsUrl && item.teamsUrl) {
            group.teamsUrl = item.teamsUrl;
            group.defaultTeamsUrl = item.teamsUrl;
          }
          if (!group.classroomUrl && item.classroomUrl) {
            group.classroomUrl = item.classroomUrl;
            group.defaultClassroomUrl = item.classroomUrl;
          }
          if (!group.teacher && item.teacher) group.teacher = item.teacher;
        }
      });

    // Check if any group has differing non-empty video (Zoom/Meet/Teams) urls across slots
    map.forEach(group => {
      if (group.scheduleSlots.length <= 1) {
        group.hasDifferentZoomLinks = false;
        return;
      }
      const hasAnyVideo = group.scheduleSlots.some(s =>
        Boolean(s.zoomUrl?.trim() || s.meetUrl?.trim() || s.teamsUrl?.trim())
      );
      if (!hasAnyVideo) {
        group.hasDifferentZoomLinks = false;
        return;
      }
      const signatures = new Set(
        group.scheduleSlots.map(s =>
          `${(s.zoomUrl || '').trim()}|${(s.meetUrl || '').trim()}|${(s.teamsUrl || '').trim()}`
        )
      );
      group.hasDifferentZoomLinks = signatures.size > 1;
    });

    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  }, [schedule, disciplines, timeSlots]);

  // Local state for common links & metadata
  const [localLinks, setLocalLinks] = useState<Record<string, { 
    zoom: string; 
    meet: string;
    teams: string;
    classroom: string; 
    name: string; 
    teacher: string; 
    room: string;
    isPerDayMode: boolean;
    videoPlatform: 'zoom' | 'meet' | 'teams' | 'none';
  }>>({});

  // Local state for slot-specific zoom, meet, and teams URLs
  const [slotZooms, setSlotZooms] = useState<Record<string, string>>({});
  const [slotMeets, setSlotMeets] = useState<Record<string, string>>({});
  const [slotTeams, setSlotTeams] = useState<Record<string, string>>({});
  const [showAllElectives, setShowAllElectives] = useState(false);

  // Sync localLinks & slotZooms & slotMeets & slotTeams with uniqueSubjects
  React.useEffect(() => {
    setLocalLinks(prev => {
      const next: Record<string, { zoom: string; meet: string; teams: string; classroom: string; name: string; teacher: string; room: string; isPerDayMode: boolean; videoPlatform: 'zoom' | 'meet' | 'teams' | 'none' }> = {};
      uniqueSubjects.forEach(group => {
        const prevItem = prev[group.key];
        const defaultPlatform: 'zoom' | 'meet' | 'teams' | 'none' = group.defaultTeamsUrl?.trim()
          ? 'teams'
          : group.defaultMeetUrl?.trim()
          ? 'meet'
          : group.defaultZoomUrl?.trim()
          ? 'zoom'
          : 'none';

        next[group.key] = {
          zoom: prevItem?.zoom !== undefined ? prevItem.zoom : group.defaultZoomUrl,
          meet: prevItem?.meet !== undefined ? prevItem.meet : group.defaultMeetUrl,
          teams: prevItem?.teams !== undefined ? prevItem.teams : (group.defaultTeamsUrl || ''),
          classroom: prevItem?.classroom !== undefined ? prevItem.classroom : group.defaultClassroomUrl,
          name: prevItem?.name !== undefined ? prevItem.name : group.name,
          teacher: prevItem?.teacher !== undefined ? prevItem.teacher : group.teacher,
          room: prevItem?.room !== undefined ? prevItem.room : group.room,
          isPerDayMode: prevItem?.isPerDayMode !== undefined ? prevItem.isPerDayMode : group.hasDifferentZoomLinks,
          videoPlatform: prevItem?.videoPlatform !== undefined ? prevItem.videoPlatform : defaultPlatform,
        };
      });
      return next;
    });

    setSlotZooms(prev => {
      const next: Record<string, string> = {};
      uniqueSubjects.forEach(group => {
        group.scheduleSlots.forEach(slot => {
          next[slot.subjectId] = prev[slot.subjectId] !== undefined ? prev[slot.subjectId] : slot.zoomUrl;
        });
      });
      return next;
    });

    setSlotMeets(prev => {
      const next: Record<string, string> = {};
      uniqueSubjects.forEach(group => {
        group.scheduleSlots.forEach(slot => {
          next[slot.subjectId] = prev[slot.subjectId] !== undefined ? prev[slot.subjectId] : slot.meetUrl;
        });
      });
      return next;
    });

    setSlotTeams(prev => {
      const next: Record<string, string> = {};
      uniqueSubjects.forEach(group => {
        group.scheduleSlots.forEach(slot => {
          next[slot.subjectId] = prev[slot.subjectId] !== undefined ? prev[slot.subjectId] : (slot.teamsUrl || '');
        });
      });
      return next;
    });
  }, [uniqueSubjects]);

  const toggleExpand = (key: string) => {
    setExpandedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedKeys(new Set(uniqueSubjects.map(s => s.key)));
  };

  const collapseAll = () => {
    setExpandedKeys(new Set());
  };

  const filteredItems = uniqueSubjects.filter(item => {
    if (!showAllElectives && selectedSubgroupId && selectedSubgroupId !== 'all') {
      if (item.subgroupId && item.subgroupId !== selectedSubgroupId) {
        return false;
      }
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.teacher.toLowerCase().includes(q)
    );
  });

  const handleCopy = (e: React.MouseEvent, text: string, id: string) => {
    e.stopPropagation();
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Check if a card has unsaved changes compared to actual schedule
  const checkIfDirty = (group: UniqueSubjectGroup): boolean => {
    const local = localLinks[group.key];
    if (!local) return false;

    if (isEditMode) {
      if (local.name.trim() !== group.name.trim()) return true;
      if (local.teacher.trim() !== group.teacher.trim()) return true;
      if ((local.room || '').trim() !== (group.room || '').trim()) return true;
    }

    if (local.isPerDayMode !== group.hasDifferentZoomLinks) return true;

    const defaultPlatform: 'zoom' | 'meet' | 'teams' | 'none' = group.defaultTeamsUrl?.trim()
      ? 'teams'
      : group.defaultMeetUrl?.trim()
      ? 'meet'
      : group.defaultZoomUrl?.trim()
      ? 'zoom'
      : 'none';
    if (local.videoPlatform && local.videoPlatform !== defaultPlatform) return true;

    if (local.isPerDayMode) {
      for (const slot of group.scheduleSlots) {
        const slotVal = slotZooms[slot.subjectId] !== undefined ? slotZooms[slot.subjectId] : slot.zoomUrl;
        if (sanitizeUrl(slotVal) !== sanitizeUrl(slot.zoomUrl)) return true;
        const slotMeetVal = slotMeets[slot.subjectId] !== undefined ? slotMeets[slot.subjectId] : slot.meetUrl;
        if (sanitizeUrl(slotMeetVal) !== sanitizeUrl(slot.meetUrl)) return true;
        const slotTeamsVal = slotTeams[slot.subjectId] !== undefined ? slotTeams[slot.subjectId] : (slot.teamsUrl || '');
        if (sanitizeUrl(slotTeamsVal) !== sanitizeUrl(slot.teamsUrl || '')) return true;
      }
    } else {
      if (local.videoPlatform === 'none') {
        if (group.defaultZoomUrl || group.defaultMeetUrl || group.defaultTeamsUrl) return true;
      } else {
        if (sanitizeUrl(local.zoom) !== sanitizeUrl(group.defaultZoomUrl)) return true;
        if (sanitizeUrl(local.meet) !== sanitizeUrl(group.defaultMeetUrl)) return true;
        if (sanitizeUrl(local.teams) !== sanitizeUrl(group.defaultTeamsUrl || '')) return true;
      }
    }

    if (sanitizeUrl(local.classroom) !== sanitizeUrl(group.defaultClassroomUrl)) return true;

    return false;
  };

  // Revert card inputs back to original saved schedule state
  const handleRevertItem = (group: UniqueSubjectGroup) => {
    const defaultPlatform: 'zoom' | 'meet' | 'teams' | 'none' = group.defaultTeamsUrl?.trim()
      ? 'teams'
      : group.defaultMeetUrl?.trim()
      ? 'meet'
      : group.defaultZoomUrl?.trim()
      ? 'zoom'
      : 'none';

    setLocalLinks(prev => ({
      ...prev,
      [group.key]: {
        zoom: group.defaultZoomUrl,
        meet: group.defaultMeetUrl,
        teams: group.defaultTeamsUrl || '',
        classroom: group.defaultClassroomUrl,
        name: group.name,
        teacher: group.teacher,
        room: group.room,
        isPerDayMode: group.hasDifferentZoomLinks,
        videoPlatform: defaultPlatform,
      }
    }));

    setSlotZooms(prev => {
      const next = { ...prev };
      group.scheduleSlots.forEach(slot => {
        next[slot.subjectId] = slot.zoomUrl;
      });
      return next;
    });

    setSlotMeets(prev => {
      const next = { ...prev };
      group.scheduleSlots.forEach(slot => {
        next[slot.subjectId] = slot.meetUrl;
      });
      return next;
    });

    setSlotTeams(prev => {
      const next = { ...prev };
      group.scheduleSlots.forEach(slot => {
        next[slot.subjectId] = slot.teamsUrl || '';
      });
      return next;
    });

    setValidationErrors(prev => {
      const next = { ...prev };
      delete next[group.key];
      return next;
    });
  };

  // On blur sanitization helpers
  const handleZoomBlur = (groupKey: string) => {
    const current = localLinks[groupKey];
    if (!current) return;
    const clean = sanitizeUrl(current.zoom);
    if (clean !== current.zoom) {
      setLocalLinks(prev => ({
        ...prev,
        [groupKey]: { ...current, zoom: clean }
      }));
    }
  };

  const handleTeamsBlur = (groupKey: string) => {
    const current = localLinks[groupKey];
    if (!current) return;
    const clean = sanitizeUrl(current.teams);
    if (clean !== current.teams) {
      setLocalLinks(prev => ({
        ...prev,
        [groupKey]: { ...current, teams: clean }
      }));
    }
  };

  const handleMeetBlur = (groupKey: string) => {
    const current = localLinks[groupKey];
    if (!current) return;
    const clean = sanitizeUrl(current.meet);
    if (clean !== current.meet) {
      setLocalLinks(prev => ({
        ...prev,
        [groupKey]: { ...current, meet: clean }
      }));
    }
  };

  const handleClassroomBlur = (groupKey: string) => {
    const current = localLinks[groupKey];
    if (!current) return;
    const clean = sanitizeUrl(current.classroom);
    if (clean !== current.classroom) {
      setLocalLinks(prev => ({
        ...prev,
        [groupKey]: { ...current, classroom: clean }
      }));
    }
  };

  const handleSlotZoomBlur = (subjectId: string) => {
    const current = slotZooms[subjectId] || '';
    const clean = sanitizeUrl(current);
    if (clean !== current) {
      setSlotZooms(prev => ({
        ...prev,
        [subjectId]: clean
      }));
    }
  };

  const handleSlotMeetBlur = (subjectId: string) => {
    const current = slotMeets[subjectId] || '';
    const clean = sanitizeUrl(current);
    if (clean !== current) {
      setSlotMeets(prev => ({
        ...prev,
        [subjectId]: clean
      }));
    }
  };

  const handleSlotTeamsBlur = (subjectId: string) => {
    const current = slotTeams[subjectId] || '';
    const clean = sanitizeUrl(current);
    if (clean !== current) {
      setSlotTeams(prev => ({
        ...prev,
        [subjectId]: clean
      }));
    }
  };

  // Save handler - only updates server and schedule when user explicitly clicks Save
  const handleSaveItem = (group: UniqueSubjectGroup) => {
    const local = localLinks[group.key];
    if (!local) return;

    // 1. Preserve all non-empty URLs across Zoom, Meet & Teams unless explicitly switched to 'none'
    const platform = local.videoPlatform || 'none';
    const sanitizedZoom = platform === 'none' ? '' : sanitizeUrl(local.zoom);
    const sanitizedMeet = platform === 'none' ? '' : sanitizeUrl(local.meet);
    const sanitizedTeams = platform === 'none' ? '' : sanitizeUrl(local.teams);
    const sanitizedClassroom = sanitizeUrl(local.classroom);

    // 2. Validate URLs
    const errors: { zoom?: string; meet?: string; teams?: string; classroom?: string } = {};
    if (sanitizedZoom && !isValidUrl(sanitizedZoom)) {
      errors.zoom = 'Некоректний формат адреси Zoom';
    }
    if (sanitizedMeet && !isValidUrl(sanitizedMeet)) {
      errors.meet = 'Некоректний формат адреси Google Meet';
    }
    if (sanitizedTeams && !isValidUrl(sanitizedTeams)) {
      errors.teams = 'Некоректний формат адреси Teams';
    }
    if (sanitizedClassroom && !isValidUrl(sanitizedClassroom)) {
      errors.classroom = 'Некоректний формат адреси Classroom';
    }

    // Check slot zooms & meets & teams if per-day mode is active
    const sanitizedSlotZooms: Record<string, string> = {};
    const sanitizedSlotMeets: Record<string, string> = {};
    const sanitizedSlotTeams: Record<string, string> = {};
    if (local.isPerDayMode) {
      for (const slot of group.scheduleSlots) {
        const rawZ = slotZooms[slot.subjectId] !== undefined ? slotZooms[slot.subjectId] : slot.zoomUrl;
        const cleanZ = sanitizeUrl(rawZ);
        if (cleanZ && !isValidUrl(cleanZ)) {
          errors.zoom = `Некоректне посилання Zoom для ${slot.dayName}`;
        }
        sanitizedSlotZooms[slot.subjectId] = cleanZ;

        const rawM = slotMeets[slot.subjectId] !== undefined ? slotMeets[slot.subjectId] : slot.meetUrl;
        const cleanM = sanitizeUrl(rawM);
        if (cleanM && !isValidUrl(cleanM)) {
          errors.meet = `Некоректне посилання Meet для ${slot.dayName}`;
        }
        sanitizedSlotMeets[slot.subjectId] = cleanM;

        const rawT = slotTeams[slot.subjectId] !== undefined ? slotTeams[slot.subjectId] : (slot.teamsUrl || '');
        const cleanT = sanitizeUrl(rawT);
        if (cleanT && !isValidUrl(cleanT)) {
          errors.teams = `Некоректне посилання Teams для ${slot.dayName}`;
        }
        sanitizedSlotTeams[slot.subjectId] = cleanT;
      }
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(prev => ({
        ...prev,
        [group.key]: errors,
      }));
      return;
    }

    // Clear validation error on successful validation
    setValidationErrors(prev => {
      const next = { ...prev };
      delete next[group.key];
      return next;
    });

    const newName = isEditMode ? (local.name.trim() || group.name) : group.name;
    const newTeacher = isEditMode ? local.teacher.trim() : group.teacher;
    const newRoom = isEditMode ? (local.room || '').trim() : group.room;

    if (local.isPerDayMode) {
      // Per-day mode: save each slot's specific links
      const updatedSlots: SubjectItem[] = group.scheduleSlots.map(slot => {
        const fullItem = schedule.find(it => it.id === slot.subjectId) || group.sampleItem;
        const slotZoom = sanitizedSlotZooms[slot.subjectId] ?? '';
        const slotMeet = sanitizedSlotMeets[slot.subjectId] ?? '';
        const slotTeam = sanitizedSlotTeams[slot.subjectId] ?? '';
        return {
          ...fullItem,
          name: newName,
          teacher: newTeacher,
          room: newRoom,
          zoomUrl: slotZoom,
          meetUrl: slotMeet,
          teamsUrl: slotTeam,
          classroomUrl: sanitizedClassroom,
        };
      });

      if (onUpdateBatch) {
        onUpdateBatch(updatedSlots);
      } else {
        updatedSlots.forEach(it => onUpdateSubject(it, false));
      }
    } else {
      // Shared mode: apply clean sanitized URLs to all slots of this subject
      const updatedSlots: SubjectItem[] = group.scheduleSlots.map(slot => {
        const fullItem = schedule.find(it => it.id === slot.subjectId) || group.sampleItem;
        return {
          ...fullItem,
          name: newName,
          teacher: newTeacher,
          room: newRoom,
          zoomUrl: sanitizedZoom,
          meetUrl: sanitizedMeet,
          teamsUrl: sanitizedTeams,
          classroomUrl: sanitizedClassroom,
        };
      });

      if (onUpdateBatch) {
        onUpdateBatch(updatedSlots);
      } else {
        onUpdateSubject({
          ...group.sampleItem,
          name: newName,
          teacher: newTeacher,
          room: newRoom,
          zoomUrl: sanitizedZoom,
          meetUrl: sanitizedMeet,
          teamsUrl: sanitizedTeams,
          classroomUrl: sanitizedClassroom,
        }, true);
      }
    }

    // Only update discipline catalog directly if this subject has 0 slots in the active schedule.
    // If it has slots, onUpdateBatch updates the schedule items and keeps disciplines synchronized.
    if (group.scheduleSlots.length === 0 && onUpdateDiscipline) {
      onUpdateDiscipline({
        id: group.sampleItem.id,
        name: newName,
        teacher: newTeacher,
        room: newRoom,
        zoomUrl: sanitizedZoom,
        meetUrl: sanitizedMeet,
        teamsUrl: sanitizedTeams,
        classroomUrl: sanitizedClassroom,
      });
    }

    // Update local state to reflect clean sanitized values
    setLocalLinks(prev => ({
      ...prev,
      [group.key]: {
        ...local,
        name: newName,
        teacher: newTeacher,
        room: newRoom,
        zoom: sanitizedZoom,
        meet: sanitizedMeet,
        teams: sanitizedTeams,
        classroom: sanitizedClassroom,
      }
    }));

    if (local.isPerDayMode) {
      setSlotZooms(prev => ({
        ...prev,
        ...sanitizedSlotZooms
      }));
      setSlotMeets(prev => ({
        ...prev,
        ...sanitizedSlotMeets
      }));
      setSlotTeams(prev => ({
        ...prev,
        ...sanitizedSlotTeams
      }));
    }

    setSavedSuccessId(group.key);
    setTimeout(() => setSavedSuccessId(null), 2000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        onImportJson(content);
      }
    };
    reader.readAsText(file);
  };

  // Calculate unique stats from the REAL saved schedule
  const totalSubjectsCount = uniqueSubjects.length;
  const totalMeetConfigured = uniqueSubjects.filter(s => !!s.meetUrl).length;
  const totalZoomConfigured = uniqueSubjects.filter(s => !!s.zoomUrl).length;
  const totalTeamsConfigured = uniqueSubjects.filter(s => !!s.teamsUrl).length;
  const totalClassroomConfigured = uniqueSubjects.filter(s => !!s.classroomUrl).length;

  const isAllExpanded = uniqueSubjects.length > 0 && expandedKeys.size === uniqueSubjects.length;

  return (
    <div className="max-w-[1040px] mx-auto w-full space-y-4">
      {/* Header Banner - Compact & Contained */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-brand-lightGreen dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-tight">
                Керування посиланнями на пари
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Централізований редактор посилань. Зміни зберігаються для всіх одногрупників лише після натискання «Зберегти».
              </p>
            </div>
          </div>

          {/* Quick Actions (Edit, Export, Import) */}
          <div className="flex flex-wrap items-center gap-2">
            {canEditSchedule ? (
              <>
                {setIsEditMode && (
                  <button
                    type="button"
                    onClick={() => setIsEditMode(!isEditMode)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer ${
                      isEditMode
                        ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/20 ring-2 ring-amber-400/40'
                        : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                    title={isEditMode ? 'Завершити редагування назв та викладачів' : 'Редагувати назви предметів та викладачів'}
                  >
                    {isEditMode ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />}
                    <span>{isEditMode ? 'Готово' : 'Редагувати дані'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onExportJson}
                  className="p-2 sm:px-3 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Завантажити резервну копію у JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Експорт</span>
                </button>

                <label className="p-2 sm:px-3 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Імпорт</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </>
            ) : (
              <div
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-400 dark:text-slate-500 bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 select-none shrink-0"
                title="Редагування закріплено за адміністратором та уповноваженими студентами"
              >
                <Lock className="w-3.5 h-3.5 opacity-70" />
                <span>Посилання захищено</span>
              </div>
            )}
          </div>
        </div>

        {/* Completion Status Metrics */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 font-semibold">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
              <GoogleMeetIcon className="w-3.5 h-3.5" />
              <span>Meet: {totalMeetConfigured} із {totalSubjectsCount}</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
              <Video className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Zoom: {totalZoomConfigured} із {totalSubjectsCount}</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5B5FC7]/10 text-[#5B5FC7] dark:text-[#8D90E2] border border-[#5B5FC7]/30">
              <TeamsIcon className="w-3.5 h-3.5" />
              <span>Teams: {totalTeamsConfigured} із {totalSubjectsCount}</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200/60 dark:border-sky-800/60">
              <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Classroom: {totalClassroomConfigured} із {totalSubjectsCount}</span>
            </div>

            <a
              href={discordUrl || 'https://discord.gg/'}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-[#5865F2] hover:bg-[#5865F2]/10 transition-colors"
            >
              <DiscordIcon className="w-3.5 h-3.5" />
              <span>Discord групи</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
          </div>

          {/* Toggle All Accordions Button */}
          <button
            type="button"
            onClick={isAllExpanded ? collapseAll : expandAll}
            className="text-xs font-bold text-slate-500 hover:text-brand-green dark:hover:text-emerald-400 flex items-center gap-1.5 cursor-pointer ml-auto transition-colors"
          >
            <ChevronsUpDown className="w-3.5 h-3.5" />
            <span>{isAllExpanded ? 'Згорнути всі' : 'Розгорнути всі'}</span>
          </button>
        </div>
      </div>

      {/* Edit Mode Active Banner */}
      {canEditSchedule && isEditMode && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-medium animate-fade-in">
          <Edit3 className="w-4 h-4 text-amber-500 shrink-0" />
          <span>
            <strong>Режим редагування:</strong> тепер ви можете змінювати назви предметів і ПІБ викладачів. Обов'язково натисніть «Зберегти зміни» після завершення.
          </span>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Пошук серед предметів чи викладачів..."
          className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-brand-green focus:outline-none transition-all shadow-sm"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Subgroups Filter Toggle Bar */}
      {subgroups.length > 0 && uniqueSubjects.some(s => !!s.subgroupId) && selectedSubgroupId && selectedSubgroupId !== 'all' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-800/60 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-purple-900 dark:text-purple-200">Підгрупи / вибіркові:</span>
            <button
              type="button"
              onClick={() => setShowAllElectives(!showAllElectives)}
              className={`px-3 py-1 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                showAllElectives
                  ? 'bg-purple-600 hover:bg-purple-700 text-white shadow-sm'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              }`}
            >
              <span>{showAllElectives ? 'Всі предмети ▾' : 'Тільки моя підгрупа ✓'}</span>
            </button>
          </div>
          {onOpenSubgroupsModal && (
            <button
              type="button"
              onClick={onOpenSubgroupsModal}
              className="text-xs text-purple-600 dark:text-purple-400 hover:underline font-bold cursor-pointer"
            >
              Змінити підгрупу ⚙️
            </button>
          )}
        </div>
      )}

      {/* Accordion Items List */}
      <div className="space-y-2.5 sm:space-y-3">
        {filteredItems.map((group) => {
          const local = localLinks[group.key] || { 
            zoom: group.zoomUrl, 
            meet: group.meetUrl,
            teams: group.teamsUrl || '',
            classroom: group.classroomUrl, 
            name: group.name, 
            teacher: group.teacher,
            isPerDayMode: group.hasDifferentZoomLinks
          };
          const isSaved = savedSuccessId === group.key;
          const isExpanded = expandedKeys.has(group.key);
          const isDirty = checkIfDirty(group);

          // Status badges strictly reflect the real saved schedule so uncommitted typing never misleads
          const hasSavedMeet = local.isPerDayMode
            ? group.scheduleSlots.some(s => !!s.meetUrl?.trim())
            : !!group.defaultMeetUrl?.trim();
          const hasSavedZoom = local.isPerDayMode
            ? group.scheduleSlots.some(s => !!s.zoomUrl?.trim())
            : !!group.defaultZoomUrl?.trim();
          const hasSavedTeams = local.isPerDayMode
            ? group.scheduleSlots.some(s => !!s.teamsUrl?.trim())
            : !!group.defaultTeamsUrl?.trim();
          const hasSavedClassroom = !!group.defaultClassroomUrl?.trim();

          const groupErrors = validationErrors[group.key] || {};

          return (
            <div
              key={group.key}
              className={`rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border transition-all duration-200 overflow-hidden shadow-sm ${
                isExpanded
                  ? 'border-brand-green/40 dark:border-emerald-500/40 shadow-md ring-1 ring-brand-green/20 dark:ring-emerald-500/20'
                  : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {/* Accordion Summary Header (Strictly pixel-aligned grid columns) */}
              <div
                onClick={() => toggleExpand(group.key)}
                className="p-3.5 sm:p-5 flex items-center justify-between gap-3 sm:gap-4 cursor-pointer select-none transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
              >
                {/* Left: Discipline Name & Teacher (Clean, minimal, no clutter) */}
                <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-1">
                  <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
                    isExpanded 
                      ? 'bg-brand-green text-white shadow-md shadow-brand-green/20' 
                      : 'bg-emerald-50 dark:bg-emerald-950/40 text-brand-green dark:text-emerald-400'
                  }`}>
                    <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>

                  <div className="min-w-0 flex-1 pr-1 sm:pr-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-900 dark:text-white text-xs sm:text-base leading-snug truncate" title={group.name}>
                        {group.name}
                      </h3>
                      {group.subgroupId && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-400/30 shrink-0">
                          {subgroups.find(sg => sg.id === group.subgroupId)?.name || 'Підгрупа'}
                        </span>
                      )}
                      {group.hasDifferentZoomLinks && (
                        <span className="hidden md:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                          Різні
                        </span>
                      )}
                      {group.scheduleSlots.length === 0 && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 shrink-0">
                          В каталозі (0 пар)
                        </span>
                      )}
                      {isDirty && !isSaved && (
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0 animate-pulse">
                          ● Змінено
                        </span>
                      )}
                    </div>

                    {group.teacher && (
                      <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1 font-medium truncate">
                        <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{group.teacher}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Status Pills strictly aligned by fixed width column, Chevron */}
                <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                  {/* Video Platform Status Chip */}
                  {hasSavedTeams ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const url = group.defaultTeamsUrl || group.scheduleSlots.find(s => s.teamsUrl)?.teamsUrl;
                        if (url) window.open(url, '_blank', 'noopener,noreferrer');
                      }}
                      className="w-8 h-8 sm:w-auto sm:px-2.5 sm:py-1 rounded-xl bg-[#5B5FC7]/15 dark:bg-[#5B5FC7]/30 border border-[#5B5FC7]/60 text-[#5B5FC7] dark:text-[#8D90E2] text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer" 
                      title={`Відкрити Microsoft Teams: ${group.defaultTeamsUrl || ''}`}
                    >
                      <TeamsIcon className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Teams</span>
                    </button>
                  ) : hasSavedMeet ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const url = group.defaultMeetUrl || group.scheduleSlots.find(s => s.meetUrl)?.meetUrl;
                        if (url) window.open(url, '_blank', 'noopener,noreferrer');
                      }}
                      className="w-8 h-8 sm:w-auto sm:px-2.5 sm:py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300/80 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer" 
                      title={`Відкрити Google Meet: ${group.defaultMeetUrl || ''}`}
                    >
                      <GoogleMeetIcon className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Meet</span>
                    </button>
                  ) : hasSavedZoom ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const url = group.defaultZoomUrl || group.scheduleSlots.find(s => s.zoomUrl)?.zoomUrl;
                        if (url) window.open(url, '_blank', 'noopener,noreferrer');
                      }}
                      className="w-8 h-8 sm:w-auto sm:px-2.5 sm:py-1 rounded-xl bg-blue-500/15 dark:bg-blue-950/60 border border-blue-400/60 dark:border-blue-600/60 text-blue-600 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer" 
                      title={`Відкрити Zoom: ${group.defaultZoomUrl || ''}`}
                    >
                      <Video className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Zoom</span>
                    </button>
                  ) : (
                    <div 
                      className="w-8 h-8 sm:w-auto sm:px-2 sm:py-1 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/80/50 text-slate-400 dark:text-slate-400 text-xs font-medium flex items-center justify-center gap-1.5 shrink-0 opacity-40 cursor-default" 
                      title="Відеозв'язок не налаштовано"
                    >
                      <Video className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Без відео</span>
                    </div>
                  )}

                  {/* Classroom Status Chip */}
                  {hasSavedClassroom ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const url = group.defaultClassroomUrl || group.classroomUrl;
                        if (url) window.open(url, '_blank', 'noopener,noreferrer');
                      }}
                      className="w-8 h-8 sm:w-auto sm:px-2.5 sm:py-1 rounded-xl bg-sky-500/15 dark:bg-sky-950/60 border border-sky-400/60 dark:border-sky-600/60 text-sky-600 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer" 
                      title={`Відкрити Classroom: ${group.defaultClassroomUrl || ''}`}
                    >
                      <BookOpen className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Class</span>
                    </button>
                  ) : (
                    <div 
                      className="w-8 h-8 sm:w-auto sm:px-2 sm:py-1 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/80/50 text-slate-400 dark:text-slate-400 text-xs font-medium flex items-center justify-center gap-1.5 shrink-0 opacity-40 cursor-default" 
                      title="Classroom не налаштовано"
                    >
                      <BookOpen className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">Немає</span>
                    </div>
                  )}

                  {/* Expanding Chevron Icon */}
                  <div className="w-7 h-7 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0 transition-colors">
                    <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${isExpanded ? 'rotate-180 text-brand-green dark:text-emerald-400' : ''}`} />
                  </div>
                </div>
              </div>

              {/* Accordion Expandable Editor Panel (Smooth Slide-Down via CSS Grid) */}
              <div
                className="grid transition-all duration-300 ease-in-out"
                style={{ gridTemplateRows: isExpanded ? '1fr' : '0fr' }}
              >
                <div className="overflow-hidden">
                  <div className="px-3.5 pb-4 sm:px-6 sm:pb-6 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-4 bg-slate-50/40 dark:bg-slate-900/40">

                    {/* Notice if 0 slots currently in schedule */}
                    {group.scheduleSlots.length === 0 && (
                      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                            Цей предмет збережено в каталозі (зараз 0 пар у розкладі)
                          </p>
                          <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-0.5">
                            Всі збережені посилання на Zoom, Meet, Classroom залишаються в безпеці.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {canEditSchedule && onAddSubjectToSchedule && (
                            <button
                              type="button"
                              onClick={() => onAddSubjectToSchedule(group.sampleItem)}
                              className="px-3 py-1.5 rounded-xl bg-brand-green hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Додати в розклад</span>
                            </button>
                          )}
                          {canEditSchedule && isEditMode && onDeleteDiscipline && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Видалити «${group.name}» з каталогу предметів назавжди?`)) {
                                  onDeleteDiscipline(group.sampleItem.id);
                                }
                              }}
                              className="p-1.5 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors border border-red-200 dark:border-red-800"
                              title="Видалити з каталогу назавжди"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Optional Name/Teacher/Room Edit Inputs when isEditMode is true */}
                    {canEditSchedule && isEditMode && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-400/40 dark:border-amber-500/30">
                        <div>
                          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1">
                            Назва предмета
                          </label>
                          <input
                            type="text"
                            value={local.name}
                            onChange={(e) => setLocalLinks({
                              ...localLinks,
                              [group.key]: { ...local, name: e.target.value }
                            })}
                            placeholder="Назва предмета"
                            className="w-full px-3 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1">
                            ПІБ викладача
                          </label>
                          <input
                            type="text"
                            value={local.teacher}
                            onChange={(e) => setLocalLinks({
                              ...localLinks,
                              [group.key]: { ...local, teacher: e.target.value }
                            })}
                            placeholder="ПІБ викладача"
                            className="w-full px-3 py-1.5 text-xs font-medium rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-1">
                            Аудиторія / Кабінет
                          </label>
                          <input
                            type="text"
                            value={local.room || ''}
                            onChange={(e) => setLocalLinks({
                              ...localLinks,
                              [group.key]: { ...local, room: e.target.value }
                            })}
                            placeholder="Ауд. 204, корп. 1"
                            className="w-full px-3 py-1.5 text-xs font-medium rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}

                    {/* Mode Toggle for subjects with multiple days/occurrences */}
                    {group.scheduleSlots.length > 1 && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60">
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 px-1 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-brand-green dark:text-emerald-400" />
                          <span>Формат посилань (відео):</span>
                        </span>
                        {canEditSchedule ? (
                          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-xl text-xs font-bold w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => {
                                const firstZoom = group.scheduleSlots.map(s => slotZooms[s.subjectId] || s.zoomUrl).find(Boolean) || local.zoom;
                                const firstMeet = group.scheduleSlots.map(s => slotMeets[s.subjectId] || s.meetUrl).find(Boolean) || local.meet;
                                const firstTeams = group.scheduleSlots.map(s => slotTeams[s.subjectId] || s.teamsUrl).find(Boolean) || local.teams;
                                setLocalLinks({
                                  ...localLinks,
                                  [group.key]: {
                                    ...local,
                                    isPerDayMode: false,
                                    zoom: firstZoom || local.zoom,
                                    meet: firstMeet || local.meet,
                                    teams: firstTeams || local.teams,
                                  }
                                });
                              }}
                              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition-all cursor-pointer text-center ${
                                !local.isPerDayMode
                                  ? 'bg-white dark:bg-slate-700 text-brand-green dark:text-emerald-400 shadow-sm font-extrabold'
                                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              Спільне
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLocalLinks({
                                  ...localLinks,
                                  [group.key]: { ...local, isPerDayMode: true }
                                });
                                // Pre-populate slot values from current shared link if empty
                                setSlotZooms(prev => {
                                  const next = { ...prev };
                                  group.scheduleSlots.forEach(slot => {
                                    if (!next[slot.subjectId] && local.zoom) {
                                      next[slot.subjectId] = local.zoom;
                                    }
                                  });
                                  return next;
                                });
                                setSlotMeets(prev => {
                                  const next = { ...prev };
                                  group.scheduleSlots.forEach(slot => {
                                    if (!next[slot.subjectId] && local.meet) {
                                      next[slot.subjectId] = local.meet;
                                    }
                                  });
                                  return next;
                                });
                                setSlotTeams(prev => {
                                  const next = { ...prev };
                                  group.scheduleSlots.forEach(slot => {
                                    if (!next[slot.subjectId] && local.teams) {
                                      next[slot.subjectId] = local.teams;
                                    }
                                  });
                                  return next;
                                });
                              }}
                              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded-lg transition-all cursor-pointer text-center ${
                                local.isPerDayMode
                                  ? 'bg-brand-green text-white shadow-sm font-extrabold'
                                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              По днях ({group.scheduleSlots.length})
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                            {local.isPerDayMode ? `По днях (${group.scheduleSlots.length})` : 'Спільне'}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Editor Form: 2 Balanced Columns (Video Connection + Google Classroom) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      {/* Column 1: Unified Video Connection Editor */}
                      {(() => {
                        const activeVideoUrl = local.videoPlatform === 'zoom' 
                          ? local.zoom 
                          : local.videoPlatform === 'meet' 
                          ? local.meet 
                          : local.videoPlatform === 'teams' 
                          ? local.teams 
                          : '';

                        return (
                          <div className="space-y-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
                            <div className="space-y-3">
                              {/* Column Header */}
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                  {local.videoPlatform === 'teams' ? (
                                    <TeamsIcon className="w-4 h-4 text-[#5B5FC7]" />
                                  ) : local.videoPlatform === 'meet' ? (
                                    <GoogleMeetIcon className="w-4 h-4" />
                                  ) : local.videoPlatform === 'none' ? (
                                    <VideoOff className="w-4 h-4 text-slate-400" />
                                  ) : (
                                    <Video className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                  )}
                                  <span>Відеозв'язок</span>
                                </span>

                                {/* Test & Copy buttons if a link is entered and not in per-day mode */}
                                {!local.isPerDayMode && activeVideoUrl && (
                                  <div className="flex items-center gap-2">
                                    {isValidUrl(activeVideoUrl) && (
                                      <a
                                        href={activeVideoUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                                      >
                                        <span>Тест</span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => handleCopy(e, activeVideoUrl, `video-card-${group.key}`)}
                                      className="text-[11px] text-slate-400 hover:text-emerald-600 flex items-center gap-1 cursor-pointer"
                                    >
                                      {copiedId === `video-card-${group.key}` ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                      <span>{copiedId === `video-card-${group.key}` ? 'Скопійовано' : 'Копія'}</span>
                                    </button>
                                  </div>
                                )}
                              </div>

                              {/* Video Platform Switcher Buttons */}
                              {canEditSchedule && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs font-bold">
                                  <button
                                    type="button"
                                    onClick={() => setLocalLinks({
                                      ...localLinks,
                                      [group.key]: { ...local, videoPlatform: 'zoom' }
                                    })}
                                    className={`py-1.5 px-1 rounded-lg text-center flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                      local.videoPlatform === 'zoom'
                                        ? 'bg-blue-600 text-white shadow-sm font-bold'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    <Video className="w-3.5 h-3.5 shrink-0" />
                                    <span>Zoom</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setLocalLinks({
                                      ...localLinks,
                                      [group.key]: { ...local, videoPlatform: 'meet' }
                                    })}
                                    className={`py-1.5 px-1 rounded-lg text-center flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                      local.videoPlatform === 'meet'
                                        ? 'bg-emerald-600 text-white shadow-sm font-bold'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    <GoogleMeetIcon className="w-3.5 h-3.5 shrink-0" />
                                    <span>Meet</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setLocalLinks({
                                      ...localLinks,
                                      [group.key]: { ...local, videoPlatform: 'teams' }
                                    })}
                                    className={`py-1.5 px-1 rounded-lg text-center flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                      local.videoPlatform === 'teams'
                                        ? 'bg-[#5B5FC7] text-white shadow-sm font-bold'
                                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    <TeamsIcon className="w-3.5 h-3.5 shrink-0" />
                                    <span>Teams</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setLocalLinks({
                                      ...localLinks,
                                      [group.key]: { ...local, videoPlatform: 'none' }
                                    })}
                                    className={`py-1.5 px-1 rounded-lg text-center flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                      local.videoPlatform === 'none'
                                        ? 'bg-slate-600 text-white shadow-sm font-bold'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                  >
                                    <VideoOff className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">Немає</span>
                                  </button>
                                </div>
                              )}

                              {/* Dynamic Input based on Selected Platform */}
                              {local.videoPlatform === 'none' ? (
                                <div className="py-4 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700/60 text-center">
                                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                    Відеозв'язок вимкнено (очні пари або без дзвінків)
                                  </p>
                                </div>
                              ) : local.videoPlatform === 'zoom' ? (
                                !local.isPerDayMode ? (
                                  <div className="space-y-1">
                                    <div className="relative">
                                      <input
                                        type="text"
                                        disabled={!canEditSchedule}
                                        readOnly={!canEditSchedule}
                                        value={local.zoom}
                                        onChange={(e) => {
                                          if (!canEditSchedule) return;
                                          setLocalLinks({
                                            ...localLinks,
                                            [group.key]: { ...local, zoom: e.target.value }
                                          });
                                          if (groupErrors.zoom) {
                                            setValidationErrors(prev => ({
                                              ...prev,
                                              [group.key]: { ...prev[group.key], zoom: undefined }
                                            }));
                                          }
                                        }}
                                        onBlur={() => canEditSchedule && handleZoomBlur(group.key)}
                                        placeholder={canEditSchedule ? "Вставте посилання на Zoom: https://zoom.us/j/..." : "Посилання не вказано"}
                                        className={`w-full pl-3 ${canEditSchedule ? 'pr-8' : 'pr-3'} py-2 text-xs rounded-xl border transition-colors ${
                                          !canEditSchedule
                                            ? 'bg-slate-100/70 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 cursor-default select-all'
                                            : groupErrors.zoom
                                            ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none'
                                            : 'border-slate-200 dark:border-slate-700 focus:border-blue-500 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none'
                                        }`}
                                      />
                                      {canEditSchedule && local.zoom && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLocalLinks({
                                              ...localLinks,
                                              [group.key]: { ...local, zoom: '' }
                                            });
                                          }}
                                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                          title="Очистити поле"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    {groupErrors.zoom && (
                                      <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 flex items-center gap-1 animate-fade-in">
                                        <AlertCircle className="w-3 h-3 shrink-0" />
                                        <span>{groupErrors.zoom}</span>
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  /* Per-day slot zooms */
                                  <div className="space-y-2 pt-1">
                                    {group.scheduleSlots.map((slot) => {
                                      const slotVal = slotZooms[slot.subjectId] !== undefined ? slotZooms[slot.subjectId] : slot.zoomUrl;
                                      return (
                                        <div key={slot.subjectId} className="space-y-1">
                                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                            <span>{slot.dayName} ({slot.slotLabel})</span>
                                            {slotVal && isValidUrl(slotVal) && (
                                              <a href={slotVal} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline flex items-center gap-0.5">
                                                <span>Тест</span>
                                                <ExternalLink className="w-2.5 h-2.5" />
                                              </a>
                                            )}
                                          </div>
                                          <div className="relative">
                                            <input
                                              type="text"
                                              disabled={!canEditSchedule}
                                              readOnly={!canEditSchedule}
                                              value={slotVal}
                                              onChange={(e) => canEditSchedule && setSlotZooms({ ...slotZooms, [slot.subjectId]: e.target.value })}
                                              onBlur={() => canEditSchedule && handleSlotZoomBlur(slot.subjectId)}
                                              placeholder={canEditSchedule ? `Zoom для ${slot.dayName}...` : "Посилання не вказано"}
                                              className={`w-full pl-3 ${canEditSchedule ? 'pr-8' : 'pr-3'} py-1.5 text-xs rounded-xl border ${
                                                !canEditSchedule
                                                  ? 'bg-slate-100/70 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 cursor-default select-all'
                                                  : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none bg-slate-50 dark:bg-slate-800'
                                              }`}
                                            />
                                            {canEditSchedule && slotVal && (
                                              <button
                                                type="button"
                                                onClick={() => setSlotZooms({ ...slotZooms, [slot.subjectId]: '' })}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                                title="Очистити поле"
                                              >
                                                <X className="w-3 h-3" />
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )
                              ) : local.videoPlatform === 'meet' ? (
                                !local.isPerDayMode ? (
                                  <div className="space-y-1">
                                    <div className="relative">
                                      <input
                                        type="text"
                                        disabled={!canEditSchedule}
                                        readOnly={!canEditSchedule}
                                        value={local.meet}
                                        onChange={(e) => {
                                          if (!canEditSchedule) return;
                                          setLocalLinks({
                                            ...localLinks,
                                            [group.key]: { ...local, meet: e.target.value }
                                          });
                                          if (groupErrors.meet) {
                                            setValidationErrors(prev => ({
                                              ...prev,
                                              [group.key]: { ...prev[group.key], meet: undefined }
                                            }));
                                          }
                                        }}
                                        onBlur={() => canEditSchedule && handleMeetBlur(group.key)}
                                        placeholder={canEditSchedule ? "Вставте посилання на Meet: https://meet.google.com/..." : "Посилання не вказано"}
                                        className={`w-full pl-3 ${canEditSchedule ? 'pr-8' : 'pr-3'} py-2 text-xs rounded-xl border transition-colors ${
                                          !canEditSchedule
                                            ? 'bg-slate-100/70 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 cursor-default select-all'
                                            : groupErrors.meet
                                            ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none'
                                            : 'border-slate-200 dark:border-slate-700 focus:border-emerald-500 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none'
                                        }`}
                                      />
                                      {canEditSchedule && local.meet && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLocalLinks({
                                              ...localLinks,
                                              [group.key]: { ...local, meet: '' }
                                            });
                                          }}
                                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                          title="Очистити поле"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    {groupErrors.meet && (
                                      <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 flex items-center gap-1 animate-fade-in">
                                        <AlertCircle className="w-3 h-3 shrink-0" />
                                        <span>{groupErrors.meet}</span>
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  /* Per-day slot meets */
                                  <div className="space-y-2 pt-1">
                                    {group.scheduleSlots.map((slot) => {
                                      const slotVal = slotMeets[slot.subjectId] !== undefined ? slotMeets[slot.subjectId] : slot.meetUrl;
                                      return (
                                        <div key={slot.subjectId} className="space-y-1">
                                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                            <span>{slot.dayName} ({slot.slotLabel})</span>
                                            {slotVal && isValidUrl(slotVal) && (
                                              <a href={slotVal} target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:underline flex items-center gap-0.5">
                                                <span>Тест</span>
                                                <ExternalLink className="w-2.5 h-2.5" />
                                              </a>
                                            )}
                                          </div>
                                          <div className="relative">
                                            <input
                                              type="text"
                                              disabled={!canEditSchedule}
                                              readOnly={!canEditSchedule}
                                              value={slotVal}
                                              onChange={(e) => canEditSchedule && setSlotMeets({ ...slotMeets, [slot.subjectId]: e.target.value })}
                                              onBlur={() => canEditSchedule && handleSlotMeetBlur(slot.subjectId)}
                                              placeholder={canEditSchedule ? `Meet для ${slot.dayName}...` : "Посилання не вказано"}
                                              className={`w-full pl-3 ${canEditSchedule ? 'pr-8' : 'pr-3'} py-1.5 text-xs rounded-xl border ${
                                                !canEditSchedule
                                                  ? 'bg-slate-100/70 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 cursor-default select-all'
                                                  : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none bg-slate-50 dark:bg-slate-800'
                                              }`}
                                            />
                                            {canEditSchedule && slotVal && (
                                              <button
                                                type="button"
                                                onClick={() => setSlotMeets({ ...slotMeets, [slot.subjectId]: '' })}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                                title="Очистити поле"
                                              >
                                                <X className="w-3 h-3" />
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )
                              ) : (
                                /* Teams */
                                !local.isPerDayMode ? (
                                  <div className="space-y-1">
                                    <div className="relative">
                                      <input
                                        type="text"
                                        disabled={!canEditSchedule}
                                        readOnly={!canEditSchedule}
                                        value={local.teams}
                                        onChange={(e) => {
                                          if (!canEditSchedule) return;
                                          setLocalLinks({
                                            ...localLinks,
                                            [group.key]: { ...local, teams: e.target.value }
                                          });
                                          if (groupErrors.teams) {
                                            setValidationErrors(prev => ({
                                              ...prev,
                                              [group.key]: { ...prev[group.key], teams: undefined }
                                            }));
                                          }
                                        }}
                                        onBlur={() => canEditSchedule && handleTeamsBlur(group.key)}
                                        placeholder={canEditSchedule ? "Вставте посилання на Teams: https://teams.microsoft.com/..." : "Посилання не вказано"}
                                        className={`w-full pl-3 ${canEditSchedule ? 'pr-8' : 'pr-3'} py-2 text-xs rounded-xl border transition-colors ${
                                          !canEditSchedule
                                            ? 'bg-slate-100/70 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 cursor-default select-all'
                                            : groupErrors.teams
                                            ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none'
                                            : 'border-slate-200 dark:border-slate-700 focus:border-[#5B5FC7] bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none'
                                        }`}
                                      />
                                      {canEditSchedule && local.teams && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLocalLinks({
                                              ...localLinks,
                                              [group.key]: { ...local, teams: '' }
                                            });
                                          }}
                                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                          title="Очистити поле"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                    {groupErrors.teams && (
                                      <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 flex items-center gap-1 animate-fade-in">
                                        <AlertCircle className="w-3 h-3 shrink-0" />
                                        <span>{groupErrors.teams}</span>
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  /* Per-day slot teams */
                                  <div className="space-y-2 pt-1">
                                    {group.scheduleSlots.map((slot) => {
                                      const slotVal = slotTeams[slot.subjectId] !== undefined ? slotTeams[slot.subjectId] : (slot.teamsUrl || '');
                                      return (
                                        <div key={slot.subjectId} className="space-y-1">
                                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                            <span>{slot.dayName} ({slot.slotLabel})</span>
                                            {slotVal && isValidUrl(slotVal) && (
                                              <a href={slotVal} target="_blank" rel="noopener noreferrer" className="text-[#5B5FC7] hover:underline flex items-center gap-0.5">
                                                <span>Тест</span>
                                                <ExternalLink className="w-2.5 h-2.5" />
                                              </a>
                                            )}
                                          </div>
                                          <div className="relative">
                                            <input
                                              type="text"
                                              disabled={!canEditSchedule}
                                              readOnly={!canEditSchedule}
                                              value={slotVal}
                                              onChange={(e) => canEditSchedule && setSlotTeams({ ...slotTeams, [slot.subjectId]: e.target.value })}
                                              onBlur={() => canEditSchedule && handleSlotTeamsBlur(slot.subjectId)}
                                              placeholder={canEditSchedule ? `Teams для ${slot.dayName}...` : "Посилання не вказано"}
                                              className={`w-full pl-3 ${canEditSchedule ? 'pr-8' : 'pr-3'} py-1.5 text-xs rounded-xl border ${
                                                !canEditSchedule
                                                  ? 'bg-slate-100/70 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 cursor-default select-all'
                                                  : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-[#5B5FC7] focus:outline-none bg-slate-50 dark:bg-slate-800'
                                              }`}
                                            />
                                            {canEditSchedule && slotVal && (
                                              <button
                                                type="button"
                                                onClick={() => setSlotTeams({ ...slotTeams, [slot.subjectId]: '' })}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                                title="Очистити поле"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )
                              )}
                            </div>

                            <p className="text-[10px] text-slate-400 dark:text-slate-500 pt-1">
                              Оберіть платформу, на якій проходять дзвінки для цієї дисципліни.
                            </p>
                          </div>
                        );
                      })()}

                      {/* Column 2: Google Classroom Editor */}
                      <div className="space-y-3 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                              <BookOpen className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                              <span>Google Classroom</span>
                            </span>

                            {local.classroom && (
                              <div className="flex items-center gap-2">
                                {isValidUrl(local.classroom) && (
                                  <a
                                    href={local.classroom}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
                                  >
                                    <span>Тест</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => handleCopy(e, local.classroom, `class-card-${group.key}`)}
                                  className="text-[11px] text-slate-400 hover:text-sky-600 flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedId === `class-card-${group.key}` ? <Check className="w-3 h-3 text-sky-500" /> : <Copy className="w-3 h-3" />}
                                  <span>{copiedId === `class-card-${group.key}` ? 'Скопійовано' : 'Копія'}</span>
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="space-y-1">
                            <div className="relative">
                              <input
                                type="text"
                                disabled={!canEditSchedule}
                                readOnly={!canEditSchedule}
                                value={local.classroom}
                                onChange={(e) => {
                                  if (!canEditSchedule) return;
                                  setLocalLinks({
                                    ...localLinks,
                                    [group.key]: { ...local, classroom: e.target.value }
                                  });
                                  if (groupErrors.classroom) {
                                    setValidationErrors(prev => ({
                                      ...prev,
                                      [group.key]: { ...prev[group.key], classroom: undefined }
                                    }));
                                  }
                                }}
                                onBlur={() => canEditSchedule && handleClassroomBlur(group.key)}
                                placeholder={canEditSchedule ? "Вставте посилання: https://classroom.google.com/..." : "Посилання не вказано"}
                                className={`w-full pl-3 ${canEditSchedule ? 'pr-8' : 'pr-3'} py-2 text-xs rounded-xl border transition-colors ${
                                  !canEditSchedule
                                    ? 'bg-slate-100/70 dark:bg-slate-800/50 border-slate-200/60 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 cursor-default select-all'
                                    : groupErrors.classroom
                                    ? 'border-rose-500 focus:border-rose-500 ring-1 ring-rose-500/20 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none'
                                    : 'border-slate-200 dark:border-slate-700 focus:border-sky-500 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none'
                                }`}
                              />
                              {canEditSchedule && local.classroom && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setLocalLinks({
                                      ...localLinks,
                                      [group.key]: { ...local, classroom: '' }
                                    });
                                  }}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                  title="Очистити поле"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            {groupErrors.classroom && (
                              <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 flex items-center gap-1 animate-fade-in">
                                <AlertCircle className="w-3 h-3 shrink-0" />
                                <span>{groupErrors.classroom}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <p className="text-[10px] text-slate-400 dark:text-slate-500 pt-1">
                          Спільне посилання для курсу Classroom з завданнями та матеріалами.
                        </p>
                      </div>

                    </div>

                    {/* Bottom Action Bar for Expanded Item: Cancel button + Save button */}
                    <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleExpand(group.key)}
                          className="w-full sm:w-auto py-2 px-3 text-center text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer rounded-xl bg-slate-100 sm:bg-transparent dark:bg-slate-800 sm:dark:bg-transparent transition-colors"
                        >
                          Згорнути
                        </button>
                        {canEditSchedule && isDirty && (
                          <button
                            type="button"
                            onClick={() => handleRevertItem(group)}
                            className="w-full sm:w-auto py-2 px-3 text-center text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer rounded-xl transition-colors flex items-center justify-center gap-1.5"
                            title="Скинути незбережені зміни до початкового стану"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Скасувати зміни</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-3 justify-end">
                        {canEditSchedule ? (
                          <>
                            {isDirty && !isSaved && (
                              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                                <span>Є незбережені зміни</span>
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => handleSaveItem(group)}
                              className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer ${
                                isSaved
                                  ? 'bg-emerald-600 text-white'
                                  : isDirty
                                  ? 'bg-brand-green hover:bg-emerald-700 text-white shadow-md shadow-brand-green/25 ring-2 ring-emerald-500/30'
                                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-brand-green hover:text-white'
                              }`}
                            >
                              {isSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                              <span>{isSaved ? 'Збережено для всіх!' : isDirty ? 'Зберегти зміни' : 'Зберегти'}</span>
                            </button>
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500 py-1.5 px-3 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 select-none">
                            <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
                            <span>Редагування посилань закріплено за старостою</span>
                          </div>
                        )}
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
