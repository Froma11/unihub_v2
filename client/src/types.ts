export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export type GroupRole = 'owner' | 'moderator' | 'member';
export type InstitutionType = 'university' | 'college' | 'school' | 'custom';

export interface SaturdayConfig {
  enabled: boolean;
  mode?: 'own' | 'duplicate';
  overrideDay?: DayOfWeek | 'auto' | 'off';
}

export type WeekType = 'all' | 'num' | 'denom';

export interface TimeSlot {
  id: number;
  label: string;
  start: string;
  end: string;
  startMinutes: number;
  endMinutes: number;
  kyivStart?: string;
  kyivEnd?: string;
  diffMinutes?: number;
}

export type DayTimeSlots = Partial<Record<DayOfWeek, TimeSlot[]>>;

export interface TimezoneInfo {
  timeZone: string;
  mode: 'auto' | 'manual';
  systemTimeZone: string;
  diffMinutesFromKyiv: number;
  diffLabel: string;
  cityName: string;
  countryName: string;
  flag: string;
  displayLabel: string;
  utcOffsetString: string;
}

export interface TimezoneOption {
  timeZone: string;
  label: string;
  city: string;
  country: string;
  flag: string;
}

export interface Discipline {
  id: string;
  name: string;
  teacher?: string;
  zoomUrl?: string;
  meetUrl?: string;
  teamsUrl?: string;
  classroomUrl?: string;
  notes?: string;
  room?: string;
  subgroupId?: string;
  updatedAt?: number;
}

export interface SubjectItem {
  id: string;
  day: DayOfWeek;
  slotId: number;
  weekType: WeekType;
  name: string;
  teacher: string;
  zoomUrl?: string;
  meetUrl?: string;
  teamsUrl?: string;
  classroomUrl?: string;
  notes?: string;
  room?: string;
  isHoliday?: boolean;
  subgroupId?: string;
}

export type ScheduleExceptionKind = 'cancel' | 'reschedule' | 'extra';

export interface ScheduleException {
  id: string;
  kind: ScheduleExceptionKind;
  date: string; // YYYY-MM-DD
  targetScheduleItemId?: string;
  newDate?: string; // YYYY-MM-DD
  slotId?: number;
  name?: string;
  teacher?: string;
  zoomUrl?: string;
  meetUrl?: string;
  teamsUrl?: string;
  classroomUrl?: string;
  notes?: string;
  room?: string;
  subgroupId?: string;
  reason?: string;
}

export interface ResolvedSubjectItem extends SubjectItem {
  exceptionId?: string;
  exceptionStatus?: 'cancelled' | 'moved_out' | 'moved_in' | 'override' | 'extra';
  exceptionDate?: string;
  movedFromDate?: string;
  movedToDate?: string;
  movedToSlotId?: number;
  exceptionReason?: string;
  baseScheduleItemId?: string;
}

export type ClassStatusState = 'ongoing' | 'break' | 'before_day' | 'after_day' | 'weekend';

export interface ActiveClassInfo {
  state: ClassStatusState;
  currentClass?: SubjectItem;
  nextClass?: SubjectItem;
  remainingMinutes: number;
  remainingSeconds: number;
  elapsedMinutes: number;
  elapsedSeconds: number;
  totalDurationMinutes: number;
  progressPercent: number;
  breakRemainingMinutes?: number;
  breakRemainingSeconds?: number;
}

export type ActiveTab =
  | 'dashboard'
  | 'announcements'
  | 'schedule'
  | 'links'
  | 'notes'
  | 'settings'
  | 'profile'
  | 'teachers'
  | 'marketplace';

export type MarketplaceItemType = 'order' | 'offer';
export type MarketplaceWorkType = 'lab' | 'coursework' | 'test' | 'practice' | 'consultation' | 'essay' | 'other';
export type MarketplaceStatus = 'open' | 'in_progress' | 'completed';

export interface MarketplaceItem {
  id: string;
  type: MarketplaceItemType;
  title: string;
  subjects: string[];
  subject?: string;
  workType: MarketplaceWorkType;
  description: string;
  price?: string;
  isNegotiable?: boolean;
  deadline?: string;
  telegramUsername: string;
  authorName: string;
  authorId?: string;
  isAnonymous?: boolean;
  isMine?: boolean;
  status: MarketplaceStatus;
  createdAt: number;
  updatedAt?: number;
}

export interface TeacherComment {
  id: string;
  authorNickname: string;
  authorId?: string;
  isAnonymous?: boolean;
  isMine?: boolean;
  text: string;
  createdAt: number;
  rating?: 'like' | 'dislike' | 'neutral';
}

export interface TeacherProfile {
  id: string;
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
  subjects: string[];
  likes: string[];
  dislikes: string[];
  comments: TeacherComment[];
  updatedAt?: number;
}

export type ContactCategory =
  | 'curator'
  | 'starosta'
  | 'dean'
  | 'dorm'
  | 'teacher'
  | 'administration'
  | 'medical'
  | 'other';

export interface ImportantContact {
  id: string;
  authorId?: string;
  name: string;
  role: string;
  category: ContactCategory;
  phone: string;
  secondaryPhone?: string;
  email?: string;
  telegram?: string;
  room?: string;
  notes?: string;
  isPinned?: boolean;
}

export type AnnouncementPriority = 'normal' | 'important' | 'urgent';

export interface GroupAnnouncement {
  id: string;
  authorId?: string;
  authorNickname: string;
  title: string;
  content: string;
  priority: AnnouncementPriority;
  isPinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export type NoteTag = 'study' | 'finance' | 'dorm' | 'session' | 'general';
export type NoteColor = 'emerald' | 'indigo' | 'amber' | 'rose' | 'sky' | 'purple';

export interface NoteAttachment {
  url: string;
  name: string;
  size: number;
  mimeType: string;
}

export interface ImportantNote {
  id: string;
  authorId?: string;
  authorNickname?: string;
  title: string;
  content: string;
  images?: string[];
  attachments?: NoteAttachment[];
  tag: NoteTag;
  color?: NoteColor;
  isPinned?: boolean;
  updatedAt: string;
}

export type AvatarFrameType =
  | 'none'
  | 'neon'
  | 'cyber'
  | 'cyberpunk'
  | 'fire'
  | 'gold'
  | 'cosmic'
  | 'electric'
  | 'matrix';

export interface UserStats {
  timeSpentSeconds?: number;
  notesCreatedCount?: number;
  linksEditedCount?: number;
  pairClicksCount?: number;
  siteVisitsCount?: number;
  registeredAt?: number;
}

export interface TelegramNotificationPrefs {
  enabled: boolean;
  leadMinutes: number;
}

export interface AuthUser {
  id: string;
  email: string | null;
  hasPassword?: boolean;
  nickname: string;
  avatarUrl: string | null;
  avatarFrame: AvatarFrameType;
  googleLinked: boolean;
  telegramLinked: boolean;
  telegramUsername: string | null;
  telegramNotifications?: TelegramNotificationPrefs;
  stats: UserStats;
  createdAt: string;
}

export interface UserSessionInfo {
  id: string;
  deviceLabel: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface GroupSubgroup {
  id: string;
  name: string;
  shortName?: string;
}

export interface GroupFeatures {
  schedule?: boolean;
  links?: boolean;
  announcements?: boolean;
  teachers: boolean;
  marketplace: boolean;
  notes: boolean;
  airAlerts: boolean;
}

export type AcademicPeriodMode = 'study' | 'session' | 'vacation';

export interface GroupSettings {
  timeSlots: TimeSlot[];
  dayTimeSlots: DayTimeSlots;
  parityEnabled: boolean;
  anchorMonday: string | null;
  anchorWeekType: 'num' | 'denom';
  academicMode?: AcademicPeriodMode;
  saturdayConfig: SaturdayConfig;
  discordUrl: string;
  alertRegion: string;
  alertDistrict?: string;
  notesPolicy: 'all' | 'moderators';
  features: GroupFeatures;
  subgroups: GroupSubgroup[];
  disciplines: Discipline[];
}

export interface GroupSummary {
  id: string;
  slug: string;
  name: string;
  institutionType: InstitutionType;
  description: string;
  inviteCode: string;
  inviteEnabled: boolean;
  settings: GroupSettings;
  myRole: GroupRole;
  groupTitle: string;
  selectedSubgroupId: string | null;
  visitedPairIds?: string[];
  memberCount: number;
}

export interface GroupMember {
  userId: string;
  nickname: string;
  avatarUrl: string | null;
  avatarFrame: AvatarFrameType;
  role: GroupRole;
  groupTitle: string;
  selectedSubgroupId: string | null;
  joinedAt: string;
  stats: UserStats;
}

export interface InvitePreview {
  code: string;
  groupId: string;
  slug: string;
  name: string;
  institutionType: InstitutionType;
  description: string;
  inviteEnabled: boolean;
  memberCount: number;
}

export interface OnlinePeer {
  userId: string;
  nickname: string;
  avatarUrl: string | null;
  avatarFrame: AvatarFrameType;
  role: GroupRole;
  groupTitle: string;
  stats?: UserStats;
  lastSeen: number;
  isSelf?: boolean;
}

export interface NotificationSettings {
  enabled: boolean;
  leadMinutes: number;
  soundEnabled: boolean;
  browserNotificationEnabled: boolean;
}

export interface ActiveToastNotification {
  id: string;
  title: string;
  subjectName: string;
  teacher?: string;
  slotLabel: string;
  timeRange: string;
  zoomUrl?: string;
  meetUrl?: string;
  teamsUrl?: string;
  classroomUrl?: string;
  leadMinutes: number;
}

export interface AuthProviders {
  email: boolean;
  google: boolean;
  telegram: boolean;
  telegramBotUsername: string | null;
  telegramBotId?: string | null;
}
