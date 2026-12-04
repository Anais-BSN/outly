export type TabType = 'agenda' | 'discussion' | 'sondages' | 'galerie' | 'logistique' | 'partage_frais';

export interface UserProfile {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  email: string;
  handle: string; // @pseudo
  avatar: string;
  shares: number; // 1 to 20
  themePreference: 'light' | 'dark';
  birthDate?: string;
  emailVerified?: boolean;
  requiresEmailVerification?: boolean;
}

export interface Friend {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  handle: string;
  email: string;
  avatar: string;
  shares: number;
  status: 'accepted' | 'pending_sent' | 'pending_received';
}

export interface GroupMember {
  id: string;
  userId?: string;
  name: string;
  firstName?: string;
  lastName?: string;
  handle: string;
  avatar: string;
  shares: number;
  role: 'admin' | 'member';
  isVirtual?: boolean;
  isDeleted?: boolean;
  status?: string;
}

export interface Group {
  id: string;
  name: string;
  description: string;
  coverImage: string;
  members: GroupMember[];
  createdAt: string;
}

export type RSVPStatus = 'going' | 'maybe' | 'declined' | 'cant_go';

export interface EventCarpoolPassenger {
  userId: string;
  userName: string;
  userAvatar?: string;
}

export interface EventCarpool {
  id: string;
  eventId: string;
  groupId?: string;
  driverId: string;
  driverName: string;
  driverAvatar?: string;
  carLabel?: string;
  departureLocation?: string;
  seatsTotal: number;
  passengers: EventCarpoolPassenger[];
  notes?: string;
  createdAt?: string;
}

export type PlaylistPlatform = 'spotify' | 'deezer' | 'apple_music' | 'youtube_music' | 'other';

export interface EventPlaylist {
  id: string;
  eventId: string;
  groupId?: string;
  title: string;
  url: string;
  platform: PlaylistPlatform;
  addedById?: string;
  addedByName?: string;
  createdAt?: string;
}

export interface PublicEventSummary {
  id: string;
  title: string;
  startDateTime: string;
  endDateTime?: string;
  location: string;
  gpsUrl?: string;
  description: string;
  bannerImage?: string;
  groupName: string;
  organizerName: string;
  confirmedCount: number;
  maybeCount: number;
  token: string;
}

export type EventLinkCategory = 'logement' | 'restaurant' | 'billet' | 'itineraire' | 'autre';

export interface EventLink {
  id: string;
  eventId: string;
  groupId: string;
  title: string;
  category: EventLinkCategory;
  url: string;
  addedById?: string;
  addedByName?: string;
  createdAt?: string;
}

export interface EventItem {
  id: string;
  groupId: string;
  title: string;
  startDateTime: string; // ISO string
  endDateTime?: string; // ISO string
  location: string;
  gpsUrl?: string;
  description: string;
  bannerImage?: string;
  organizerId: string;
  organizerName: string;
  organizerAvatar: string;
  rsvp: Record<string, RSVPStatus>; // userId -> status
  reminder24h: boolean;
  publicRsvpToken?: string;
  carpools?: EventCarpool[];
  playlists?: EventPlaylist[];
  links?: EventLink[];
  duplicateFromEventId?: string;
  copiedTasks?: LogisticsTask[];
}

export interface EmojiReaction {
  emoji: string;
  users: string[]; // userIds
}

export interface ChatMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  timestamp: string; // ISO string
  text?: string;
  imageUrl?: string;
  imageUrls?: string[];
  readBy: string[]; // userIds
  reactions: EmojiReaction[];
  isSystem?: boolean;
  systemType?: 'event' | 'poll' | 'task' | 'settlement' | 'expense' | 'member_joined' | 'member_left' | 'call';
  callType?: 'audio' | 'video';
  callId?: string;
}

export interface PollVote {
  userId: string;
  userName: string;
  userAvatar: string;
  status: 'available' | 'unavailable' | 'yes' | 'no';
}

export interface PollOption {
  id: string;
  text: string;
  dateValue?: string; // start ISO string or date
  endDateValue?: string; // end ISO string or date
  startDate?: string; // start ISO string
  endDate?: string; // end ISO string
  votes: PollVote[];
}

export interface Poll {
  id: string;
  groupId: string;
  title: string;
  type: 'date' | 'choice';
  description?: string;
  createdBy: string;
  creatorName: string;
  creatorAvatar: string;
  createdAt: string;
  options: PollOption[];
  isClosed?: boolean;
  convertedEventId?: string;
}

export interface GalleryItem {
  id: string;
  groupId: string;
  eventId?: string | null;
  imageUrl: string;
  uploaderId: string;
  uploaderName: string;
  uploaderAvatar: string;
  caption?: string;
  timestamp: string;
}

export type TaskCategory = 'Matériel' | 'Nourriture' | 'Organisation' | 'Autre';

export interface LogisticsTask {
  id: string;
  groupId: string;
  eventId?: string | null;
  title: string;
  quantity: string;
  assignedToId: string | null;
  assignedToName: string | null;
  assignedToAvatar: string | null;
  completed: boolean;
  category: TaskCategory;
  createdBy: string;
  createdAt: string;
}

export type ExpenseCategory = 'Restaurant' | 'Courses' | 'Transport' | 'Logement' | 'Activités' | 'Autre';

export interface Expense {
  id: string;
  groupId: string;
  eventId?: string | null;
  title: string;
  amount: number;
  paidById: string;
  paidByName: string;
  paidByAvatar: string;
  category: ExpenseCategory;
  date: string;
  splitMode: 'all' | 'custom';
  participantIds: string[];
  sharesSnapshot: Record<string, number>; // userId -> shares at expense time
  createdAt: string;
}

export interface DebtSettlement {
  id: string;
  groupId: string;
  fromUserId: string;
  fromUserName: string;
  fromUserAvatar: string;
  fromUserFirstName?: string;
  fromUserLastName?: string;
  toUserId: string;
  toUserName: string;
  toUserAvatar: string;
  toUserFirstName?: string;
  toUserLastName?: string;
  amount: number;
  status: 'pending' | 'settled';
  settledAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type NotificationType =
  | 'reminder'
  | 'invite'
  | 'chat'
  | 'expense'
  | 'poll'
  | 'task'
  | 'rsvp'
  | 'group'
  | 'friend'
  | 'support'
  | 'support_admin'
  | 'warning';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  groupId?: string;
  eventId?: string;
}

export type CallType = 'audio' | 'video';

export interface CallParticipant {
  userId: string;
  userName: string;
  userAvatar: string;
  joinedAt: string;
  muted?: boolean;
  isMuted?: boolean;
  isSpeaking?: boolean;
  videoOff?: boolean;
}

export interface GroupCallSession {
  callId: string;
  groupId: string;
  type: CallType;
  initiatorId: string;
  initiatorName: string;
  initiatorAvatar: string;
  startedAt: string;
  participants: CallParticipant[];
  active: boolean;
}

export type ReportTargetType = 'event' | 'message' | 'photo' | 'user';
export type ReportReason = 'inappropriate' | 'harassment' | 'spam' | 'fake_profile' | 'other';
export type ReportStatus = 'pending' | 'resolved' | 'ignored';

export type ReportActionTaken = 'warned' | 'user_deleted' | null;

export interface ModerationReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  targetUserId?: string | null;
  targetUserName?: string | null;
  targetUserHandle?: string | null;
  targetUserEmail?: string | null;
  targetUserExists?: boolean;
  targetLabel?: string;
  groupId?: string | null;
  reason: ReportReason;
  comment?: string;
  status: ReportStatus;
  actionTaken?: ReportActionTaken;
  actionAt?: string | null;
  warningMessage?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface BlockedUser {
  blockedId: string;
  blockedName: string;
  createdAt?: string;
}

export interface SupportMessage {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  userAvatar?: string;
  senderRole: 'user' | 'admin';
  senderId: string;
  senderName: string;
  content: string;
  readByUser: boolean;
  readByAdmin: boolean;
  createdAt: string;
}

export interface SupportConversation {
  userId: string;
  userName: string;
  userEmail: string;
  userAvatar?: string;
  unreadCount: number;
  lastMessage: string;
  lastSenderRole: 'user' | 'admin';
  lastMessageAt: string;
  messages: SupportMessage[];
}
