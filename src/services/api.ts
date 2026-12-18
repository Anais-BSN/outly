import { Capacitor } from '@capacitor/core';
import { DEFAULT_APP_ORIGIN, getFrontendOrigin } from '../utils/env';
import {
  UserProfile,
  Friend,
  Group,
  GroupMember,
  EventItem,
  EventCarpool,
  EventPlaylist,
  EventScheduleItem,
  PublicEventSummary,
  ChatMessage,
  Poll,
  GalleryItem,
  LogisticsTask,
  Expense,
  DebtSettlement,
  AppNotification,
} from '../types';

/**
 * URL de repli par défaut (utilisée uniquement hors navigateur HTTP/HTTPS, ex. Capacitor natif)
 */
export const PROD_HOST_BASE = DEFAULT_APP_ORIGIN;
export const PROD_API_BASE = `${DEFAULT_APP_ORIGIN}/api`;

/**
 * Résout dynamiquement l'URL de base de l'hôte Outlys (sans /api) :
 * - Sur navigateur web -> window.location.origin (ex: https://test.outlys.fr, https://outlys.fr, http://localhost:...)
 * - Si VITE_API_URL est explicitement configurée -> cette URL
 * - Sur mobile natif Capacitor -> VITE_API_URL ou repli https://outlys.fr
 */
export const getHostBaseUrl = (): string => {
  const envApiUrl = (((import.meta as any).env?.VITE_API_URL as string) || '').trim();
  if (envApiUrl) {
    return envApiUrl.replace(/\/+$/, '').replace(/\/api$/, '');
  }

  if (Capacitor.isNativePlatform()) {
    return PROD_HOST_BASE;
  }

  return getFrontendOrigin();
};

/**
 * Résout dynamiquement l'URL de base des endpoints API (/api)
 */
export const getApiBaseUrl = (): string => {
  const envApiUrl = (((import.meta as any).env?.VITE_API_URL as string) || '').trim();
  if (envApiUrl) {
    const clean = envApiUrl.replace(/\/+$/, '');
    return clean.endsWith('/api') ? clean : `${clean}/api`;
  }

  if (Capacitor.isNativePlatform()) {
    return PROD_API_BASE;
  }

  return `${getFrontendOrigin()}/api`;
};

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const apiBase = getApiBaseUrl();
  let fullUrl: string;

  if (url.startsWith('http://') || url.startsWith('https://')) {
    fullUrl = url;
  } else {
    const normalizedPath = url.startsWith('/') ? url : `/${url}`;
    fullUrl = `${apiBase}${normalizedPath}`;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/plain, */*',
    ...(options?.headers as Record<string, string>),
  };

  const fetchOptions: RequestInit = {
    method: options?.method || 'GET',
    credentials: 'include',
    ...options,
    headers,
  };

  console.log('[API Call]', fullUrl);

  const response = await fetch(fullUrl, fetchOptions);

  const rawText = await response.text();
  let data: any = null;

  if (rawText && rawText.trim().length > 0) {
    try {
      data = JSON.parse(rawText);
    } catch {
      console.error(`[API Error] Réponse non-JSON reçue depuis ${fullUrl}:`, rawText.slice(0, 150));
      if (!response.ok) {
        throw new Error(`Erreur serveur (${response.status}) : Impossible de joindre l'API Outlys.`);
      }
      throw new Error(`Format de réponse invalide reçu du serveur.`);
    }
  }

  if (!response.ok) {
    let errorMsg = `Erreur requête (${response.status})`;
    const rawError = data?.error !== undefined ? data.error : data?.message;
    if (typeof rawError === 'string' && rawError.trim()) {
      errorMsg = rawError;
    } else if (rawError && typeof rawError === 'object') {
      if (typeof rawError.message === 'string' && rawError.message.trim()) {
        errorMsg = rawError.message;
      } else if (typeof rawError.error === 'string' && rawError.error.trim()) {
        errorMsg = rawError.error;
      } else {
        try {
          const stringified = JSON.stringify(rawError);
          errorMsg = stringified !== '{}' ? stringified : `Erreur requête (${response.status})`;
        } catch {
          errorMsg = `Erreur requête (${response.status})`;
        }
      }
    }
    const error = new Error(errorMsg);
    (error as any).status = response.status;
    (error as any).data = data;
    throw error;
  }

  return (data !== null && data !== undefined ? data : null) as T;
}

export const api = {
  // 1. Authentification & Profil Utilisateur
  async getUser(userId: string): Promise<UserProfile> {
    return request<UserProfile>(`/user/me?userId=${encodeURIComponent(userId)}`);
  },

  async getAllUsers(): Promise<UserProfile[]> {
    const res = await request<UserProfile[]>('/users');
    return Array.isArray(res) ? res : [];
  },

  async checkHandle(handle: string): Promise<{ available: boolean }> {
    return request<{ available: boolean }>(`/auth/check-handle?handle=${encodeURIComponent(handle)}`);
  },

  async register(data: {
    name?: string;
    firstName?: string;
    lastName?: string;
    email: string;
    handle?: string;
    password?: string;
    avatar?: string;
    birthDate?: string;
    parentalConsent?: boolean;
    website?: string;
    website_hp?: string;
    honeypot?: string;
  }): Promise<UserProfile> {
    const registerUrl = '/auth/register';
    console.log('[Auth] Initiating register request to:', `${getApiBaseUrl()}${registerUrl}`);
    return request<UserProfile>(registerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(data),
    });
  },

  async login(emailOrHandle: string, password?: string): Promise<UserProfile> {
    const loginUrl = '/auth/login';

    console.log('[Auth] Initiating login request to:', `${getApiBaseUrl()}${loginUrl}`);

    return request<UserProfile>(loginUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ emailOrHandle, password }),
    });
  },

  async loginWithGoogle(data: {
    email: string;
    name?: string;
    firstName?: string;
    lastName?: string;
    avatar?: string;
    googleId?: string;
  }): Promise<UserProfile> {
    const googleLoginUrl = '/auth/google';
    console.log('[Auth] Initiating Google login request to:', `${getApiBaseUrl()}${googleLoginUrl}`);
    return request<UserProfile>(googleLoginUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(data),
    });
  },

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> {
    return request<{ success: boolean; message: string }>(`/users/${userId}/password`, {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async forgotPassword(email: string): Promise<{ success: boolean; message: string }> {
    const forgotUrl = '/auth/forgot-password';
    console.log('[Auth] Initiating forgot-password request to:', `${getApiBaseUrl()}${forgotUrl}`);
    return request<{ success: boolean; message: string }>(forgotUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ email }),
    });
  },

  async verifyResetToken(token: string): Promise<{ valid: boolean; email?: string; firstName?: string; error?: string }> {
    const verifyUrl = `/auth/verify-reset-token/${encodeURIComponent(token)}`;
    console.log('[Auth] Initiating verify-reset-token request to:', `${getApiBaseUrl()}${verifyUrl}`);
    return request<{ valid: boolean; email?: string; firstName?: string; error?: string }>(verifyUrl);
  },

  async resetPassword(token: string, password: string): Promise<{ success: boolean; message: string }> {
    const resetUrl = '/auth/reset-password';
    console.log('[Auth] Initiating reset-password request to:', `${getApiBaseUrl()}${resetUrl}`);
    return request<{ success: boolean; message: string }>(resetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ token, password }),
    });
  },

  async verifyEmail(token: string): Promise<{ success: boolean; message: string; user?: UserProfile }> {
    return request<{ success: boolean; message: string; user?: UserProfile }>(
      `/auth/verify-email?token=${encodeURIComponent(token)}`
    );
  },

  async resendVerificationEmail(
    email: string
  ): Promise<{ success: boolean; message: string; alreadyVerified?: boolean; cooldownSeconds?: number }> {
    return request(`/auth/resend-verification`, {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async updateUser(id: string, data: Partial<UserProfile>): Promise<UserProfile> {
    return request<UserProfile>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteUser(id: string): Promise<{ success: boolean; userId: string }> {
    return request<{ success: boolean; userId: string }>(`/users/${id}`, {
      method: 'DELETE',
    });
  },

  // 2. Amis & Recherche d'utilisateurs
  async getFriends(userId: string): Promise<Friend[]> {
    const res = await request<Friend[]>(`/friends?userId=${encodeURIComponent(userId)}`);
    return Array.isArray(res) ? res : [];
  },

  async searchUsers(query: string, currentUserId?: string): Promise<UserProfile[]> {
    const userParam = currentUserId ? `&userId=${encodeURIComponent(currentUserId)}` : '';
    const res = await request<UserProfile[]>(`/users/search?q=${encodeURIComponent(query.trim())}${userParam}`);
    return Array.isArray(res) ? res : [];
  },

  async sendFriendRequest(handleOrEmail: string, userId: string): Promise<Friend> {
    return request<Friend>('/friends', {
      method: 'POST',
      body: JSON.stringify({ handleOrEmail, userId }),
    });
  },

  async sendBatchFriendRequests(handlesOrEmails: string[], userId: string): Promise<{ success: boolean; count: number; results: any[] }> {
    return request<{ success: boolean; count: number; results: any[] }>('/friends/invite', {
      method: 'POST',
      body: JSON.stringify({ handlesOrEmails, userId }),
    });
  },

  async acceptFriendRequest(friendId: string, userId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/friends/${friendId}`, {
      method: 'PUT',
      body: JSON.stringify({ userId, status: 'accepted' }),
    });
  },

  async declineFriendRequest(friendId: string, userId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/friends/${friendId}?userId=${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },

  async deleteFriend(friendId: string, userId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/friends/${friendId}?userId=${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },

  // 3. Groupes & Membres
  async getGroups(userId?: string): Promise<Group[]> {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    const res = await request<Group[]>(`/groups${query}`);
    return Array.isArray(res) ? res : [];
  },

  async getGroup(groupId: string): Promise<Group> {
    return request<Group>(`/groups/${groupId}`);
  },

  async createGroup(
    groupData: Partial<Group>,
    invitedFriendIds: string[],
    creatorId: string
  ): Promise<Group> {
    return request<Group>('/groups', {
      method: 'POST',
      body: JSON.stringify({
        ...groupData,
        creatorId,
        invitedFriendIds,
      }),
    });
  },

  async addGroupMember(
    groupId: string,
    userId: string,
    role: string = 'member',
    authorId?: string
  ): Promise<any> {
    return request<any>(`/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId, role, authorId }),
    });
  },

  async addVirtualMember(
    groupId: string,
    data: { name?: string; firstName?: string; avatar?: string; shares?: number }
  ): Promise<any> {
    return request<any>(`/groups/${groupId}/virtual-member`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async mergeGroupMember(
    groupId: string,
    virtualUserId: string,
    targetUserId: string,
    role: string = 'member'
  ): Promise<any> {
    return request<any>(`/groups/${groupId}/merge-member`, {
      method: 'POST',
      body: JSON.stringify({ virtualUserId, targetUserId, role }),
    });
  },

  async updateGroup(groupId: string, data: Partial<Group> & { authorId?: string }): Promise<Group> {
    return request<Group>(`/groups/${groupId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteGroup(groupId: string, authorId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/groups/${groupId}?authorId=${encodeURIComponent(authorId)}`, {
      method: 'DELETE',
    });
  },

  async leaveGroup(groupId: string, userId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/groups/${groupId}/members/${userId}?authorId=${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },

  async removeGroupMember(groupId: string, userId: string, authorId: string): Promise<{
    success: boolean;
    demotedToVirtual?: boolean;
    virtualMember?: GroupMember;
    group?: Group;
    expenses?: Expense[];
    settlements?: DebtSettlement[];
  }> {
    return request<{
      success: boolean;
      demotedToVirtual?: boolean;
      virtualMember?: GroupMember;
      group?: Group;
      expenses?: Expense[];
      settlements?: DebtSettlement[];
    }>(`/groups/${groupId}/members/${userId}?authorId=${encodeURIComponent(authorId)}`, {
      method: 'DELETE',
      body: JSON.stringify({ authorId }),
    });
  },

  // 4. Événements & RSVP & Édition
  async getEvents(groupId?: string, userId?: string): Promise<EventItem[]> {
    const params = new URLSearchParams();
    if (groupId) params.append('groupId', groupId);
    if (userId) params.append('userId', userId);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await request<EventItem[]>(`/events${query}`);
    return Array.isArray(res) ? res : [];
  },

  async createEvent(eventData: Partial<EventItem>): Promise<EventItem> {
    return request<EventItem>('/events', {
      method: 'POST',
      body: JSON.stringify(eventData),
    });
  },

  async updateEvent(id: string, eventData: Partial<EventItem>): Promise<EventItem> {
    return request<EventItem>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(eventData),
    });
  },

  async deleteEvent(id: string): Promise<{ success: boolean; eventId: string }> {
    return request<{ success: boolean; eventId: string }>(`/events/${id}`, {
      method: 'DELETE',
    });
  },

  async updateRsvp(eventId: string, status: string, userId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/events/${eventId}/rsvp`, {
      method: 'PUT',
      body: JSON.stringify({ userId, status }),
    });
  },

  async addEventCarpool(
    eventId: string,
    data: {
      driverId: string;
      driverName?: string;
      driverAvatar?: string;
      carLabel?: string;
      departureLocation?: string;
      seatsTotal: number;
      notes?: string;
    }
  ): Promise<{ carpool: EventCarpool; carpools: EventCarpool[] }> {
    return request<{ carpool: EventCarpool; carpools: EventCarpool[] }>(`/events/${eventId}/carpools`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async toggleCarpoolSeat(
    eventId: string,
    carpoolId: string,
    data: { userId: string; userName?: string; userAvatar?: string }
  ): Promise<{ carpool: EventCarpool; carpools: EventCarpool[] }> {
    return request<{ carpool: EventCarpool; carpools: EventCarpool[] }>(
      `/events/${eventId}/carpools/${carpoolId}/toggle-seat`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      }
    );
  },

  async deleteEventCarpool(
    eventId: string,
    carpoolId: string
  ): Promise<{ success: boolean; carpools: EventCarpool[] }> {
    return request<{ success: boolean; carpools: EventCarpool[] }>(
      `/events/${eventId}/carpools/${carpoolId}`,
      {
        method: 'DELETE',
      }
    );
  },

  async addEventPlaylist(
    eventId: string,
    data: { title: string; url: string; addedById?: string; addedByName?: string }
  ): Promise<{ playlist: EventPlaylist; playlists: EventPlaylist[] }> {
    return request<{ playlist: EventPlaylist; playlists: EventPlaylist[] }>(`/events/${eventId}/playlists`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async deleteEventPlaylist(
    eventId: string,
    playlistId: string
  ): Promise<{ success: boolean; playlists: EventPlaylist[] }> {
    return request<{ success: boolean; playlists: EventPlaylist[] }>(
      `/events/${eventId}/playlists/${playlistId}`,
      {
        method: 'DELETE',
      }
    );
  },

  async addEventScheduleItem(
    eventId: string,
    data: {
      title: string;
      date?: string;
      time?: string;
      location?: string;
      note?: string;
      addedById?: string;
      addedByName?: string;
    }
  ): Promise<{ item: EventScheduleItem; scheduleItems: EventScheduleItem[] }> {
    return request<{ item: EventScheduleItem; scheduleItems: EventScheduleItem[] }>(
      `/events/${eventId}/schedule`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  },

  async updateEventScheduleItem(
    eventId: string,
    itemId: string,
    data: {
      title: string;
      date?: string;
      time?: string;
      location?: string;
      note?: string;
    }
  ): Promise<{ item: EventScheduleItem; scheduleItems: EventScheduleItem[] }> {
    return request<{ item: EventScheduleItem; scheduleItems: EventScheduleItem[] }>(
      `/events/${eventId}/schedule/${itemId}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      }
    );
  },

  async deleteEventScheduleItem(
    eventId: string,
    itemId: string
  ): Promise<{ success: boolean; scheduleItems: EventScheduleItem[] }> {
    return request<{ success: boolean; scheduleItems: EventScheduleItem[] }>(
      `/events/${eventId}/schedule/${itemId}`,
      {
        method: 'DELETE',
      }
    );
  },

  async addEventGuest(
    eventId: string,
    data: { name: string; status: 'going' | 'maybe' | 'declined' }
  ): Promise<{ success: boolean; eventId: string; groupId: string; member: GroupMember; rsvpStatus: string }> {
    return request(`/events/${eventId}/guests`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getEventRsvpLink(eventId: string): Promise<{ token: string; url: string }> {
    return request<{ token: string; url: string }>(`/events/${eventId}/rsvp-link`, {
      method: 'POST',
    });
  },

  async getPublicEventByToken(token: string): Promise<PublicEventSummary> {
    return request<PublicEventSummary>(`/public/events/${encodeURIComponent(token)}`);
  },

  async submitPublicEventRsvp(
    token: string,
    data: { guestName: string; status: 'going' | 'maybe' | 'declined'; guestId?: string }
  ): Promise<{
    success: boolean;
    guestId: string;
    guestName: string;
    status: string;
    confirmedCount: number;
    maybeCount: number;
  }> {
    return request(`/public/events/${encodeURIComponent(token)}/rsvp`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // 5. Disponibilités style Teams
  async getAvailability(
    groupId: string,
    date?: string
  ): Promise<{
    date: string;
    timeSlots: string[];
    members: Array<{
      memberId: string;
      memberName: string;
      memberAvatar: string;
      slots: Array<{ time: string; status: 'free' | 'busy'; label: string }>;
    }>;
  }> {
    const query = date ? `&date=${encodeURIComponent(date)}` : '';
    return request(`/availability?groupId=${encodeURIComponent(groupId)}${query}`);
  },

  // 6. Messages de Chat & Réactions
  async getMessages(groupId?: string, limit?: number, before?: string): Promise<ChatMessage[]> {
    const params = new URLSearchParams();
    if (groupId) params.append('groupId', groupId);
    if (limit) params.append('limit', String(limit));
    if (before) params.append('before', before);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await request<ChatMessage[]>(`/messages${query}`);
    return Array.isArray(res) ? res : [];
  },

  async sendMessage(msgData: Partial<ChatMessage>): Promise<ChatMessage> {
    return request<ChatMessage>('/messages', {
      method: 'POST',
      body: JSON.stringify(msgData),
    });
  },

  async editMessage(messageId: string, text: string): Promise<ChatMessage> {
    return request<ChatMessage>(`/messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({ text }),
    });
  },

  async deleteMessage(messageId: string): Promise<{ success: boolean; id: string; groupId: string }> {
    return request<{ success: boolean; id: string; groupId: string }>(`/messages/${messageId}`, {
      method: 'DELETE',
    });
  },

  async toggleMessageReaction(
    messageId: string,
    emoji: string,
    userId: string
  ): Promise<{ success: boolean; reactions: any[] }> {
    return request<{ success: boolean; reactions: any[] }>(`/messages/${messageId}/react`, {
      method: 'POST',
      body: JSON.stringify({ emoji, userId }),
    });
  },

  async markGroupMessagesAsRead(groupId: string, userId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/groups/${encodeURIComponent(groupId)}/messages/read`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  // 7. Sondages & Votes
  async getPolls(groupId?: string): Promise<Poll[]> {
    const query = groupId ? `?groupId=${encodeURIComponent(groupId)}` : '';
    const res = await request<Poll[]>(`/polls${query}`);
    return Array.isArray(res) ? res : [];
  },

  async createPoll(pollData: Partial<Poll>): Promise<Poll> {
    return request<Poll>('/polls', {
      method: 'POST',
      body: JSON.stringify(pollData),
    });
  },

  async updatePoll(pollId: string, pollData: Partial<Poll>): Promise<Poll> {
    return request<Poll>(`/polls/${pollId}`, {
      method: 'PUT',
      body: JSON.stringify(pollData),
    });
  },

  async votePoll(
    pollId: string,
    optionId: string,
    status: 'available' | 'unavailable' | 'yes' | 'no' = 'available',
    userId: string = ''
  ): Promise<{ success: boolean; votes: any[] }> {
    return request<{ success: boolean; votes: any[] }>(`/polls/${pollId}/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId, status, userId }),
    });
  },

  async deletePoll(pollId: string): Promise<{ success: boolean; pollId: string }> {
    return request<{ success: boolean; pollId: string }>(`/polls/${pollId}`, {
      method: 'DELETE',
    });
  },

  // 8. Galerie Médias
  async getGallery(groupId?: string): Promise<GalleryItem[]> {
    const query = groupId ? `?groupId=${encodeURIComponent(groupId)}` : '';
    const res = await request<GalleryItem[]>(`/gallery${query}`);
    return Array.isArray(res) ? res : [];
  },

  async uploadGalleryItem(itemData: Partial<GalleryItem>): Promise<GalleryItem> {
    return request<GalleryItem>('/gallery', {
      method: 'POST',
      body: JSON.stringify(itemData),
    });
  },

  async deleteGalleryItem(id: string): Promise<{ success: boolean; id: string }> {
    return request<{ success: boolean; id: string }>(`/gallery/${id}`, {
      method: 'DELETE',
    });
  },

  // 9. Organisation & Tâches (ex-Logistique)
  async getTasks(groupId?: string, eventId?: string): Promise<LogisticsTask[]> {
    const params = new URLSearchParams();
    if (groupId) params.append('groupId', groupId);
    if (eventId) params.append('eventId', eventId);
    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await request<LogisticsTask[]>(`/tasks${query}`);
    return Array.isArray(res) ? res : [];
  },

  async createTask(taskData: Partial<LogisticsTask>): Promise<LogisticsTask> {
    return request<LogisticsTask>('/tasks', {
      method: 'POST',
      body: JSON.stringify(taskData),
    });
  },

  async toggleTaskComplete(taskId: string): Promise<{ id: string; completed: boolean }> {
    return request<{ id: string; completed: boolean }>(`/tasks/${taskId}/toggle`, {
      method: 'PUT',
    });
  },

  async claimTask(
    taskId: string,
    userId: string
  ): Promise<{ id: string; assignedToId: string; assignedToName: string; assignedToAvatar: string }> {
    return request<{ id: string; assignedToId: string; assignedToName: string; assignedToAvatar: string }>(
      `/tasks/${taskId}/claim`,
      {
        method: 'PUT',
        body: JSON.stringify({ userId }),
      }
    );
  },

  async unclaimTask(taskId: string): Promise<{ id: string; assignedToId: null }> {
    return request<{ id: string; assignedToId: null }>(`/tasks/${taskId}/unclaim`, {
      method: 'PUT',
    });
  },

  async deleteTask(taskId: string): Promise<{ success: boolean; id: string }> {
    return request<{ success: boolean; id: string }>(`/tasks/${taskId}`, {
      method: 'DELETE',
    });
  },

  // 10. Partage des Frais & Règlements
  async getExpenses(groupId?: string): Promise<Expense[]> {
    const query = groupId ? `?groupId=${encodeURIComponent(groupId)}` : '';
    const res = await request<Expense[]>(`/expenses${query}`);
    return Array.isArray(res) ? res : [];
  },

  async createExpense(expenseData: Partial<Expense>): Promise<Expense> {
    return request<Expense>('/expenses', {
      method: 'POST',
      body: JSON.stringify(expenseData),
    });
  },

  async updateExpense(expenseId: string, expenseData: Partial<Expense>): Promise<Expense> {
    return request<Expense>(`/expenses/${expenseId}`, {
      method: 'PUT',
      body: JSON.stringify(expenseData),
    });
  },

  async deleteExpense(expenseId: string): Promise<{ success: boolean; id: string }> {
    return request<{ success: boolean; id: string }>(`/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  },

  async getSettlements(groupId?: string): Promise<DebtSettlement[]> {
    const query = groupId ? `?groupId=${encodeURIComponent(groupId)}` : '';
    const res = await request<DebtSettlement[]>(`/settlements${query}`);
    return Array.isArray(res) ? res : [];
  },

  async toggleSettlement(data: {
    id?: string;
    groupId: string;
    fromUserId: string;
    toUserId: string;
    amount: number;
    status: 'pending' | 'settled';
  }): Promise<DebtSettlement> {
    return request<DebtSettlement>('/settlements/toggle', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // 11. Notifications & Resend
  async getNotifications(userId: string): Promise<AppNotification[]> {
    const res = await request<AppNotification[]>(`/notifications?userId=${encodeURIComponent(userId)}`);
    return Array.isArray(res) ? res : [];
  },

  async markAllNotificationsRead(userId: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>('/notifications/read-all', {
      method: 'PUT',
      body: JSON.stringify({ userId }),
    });
  },

  async markNotificationRead(id: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/notifications/${id}/read`, {
      method: 'PUT',
    });
  },

  async dismissNotification(id: string): Promise<{ success: boolean }> {
    return request<{ success: boolean }>(`/notifications/${id}`, {
      method: 'DELETE',
    });
  },

  async inviteGroupMembers(
    groupId: string,
    data: {
      emails: string[];
      senderName?: string;
      senderId?: string;
    }
  ): Promise<{ success: boolean; count: number; results?: any[]; invitations?: any[] }> {
    return request(`/groups/${groupId}/invite`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async sendInvitationEmail(data: {
    toEmail?: string;
    emails?: string[];
    senderName?: string;
    groupName?: string;
    inviteLink?: string;
    groupId?: string;
    senderId?: string;
  }): Promise<{ success: boolean; count: number; results?: any[]; invitations?: any[] }> {
    return request('/invitations/send-email', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getInvitationByToken(token: string): Promise<any> {
    return request(`/invitations/${encodeURIComponent(token)}`);
  },

  async getGroupPreview(groupIdOrToken: string): Promise<any> {
    return request(`/groups/preview/${encodeURIComponent(groupIdOrToken)}`);
  },

  async acceptInvitationByToken(token: string, userId: string): Promise<any> {
    return request(`/invitations/${encodeURIComponent(token)}/accept`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  async sendReminderEmail(data: {
    toEmail: string;
    eventTitle: string;
    startDateTime: string;
    location?: string;
    gpsUrl?: string;
  }): Promise<any> {
    return request('/reminders/send-email', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async registerPushToken(userId: string, token: string, platform?: string): Promise<any> {
    return request('/push/register', {
      method: 'POST',
      body: JSON.stringify({ userId, token, platform }),
    });
  },

  // 12. Appels Audio & Vidéo
  async getActiveCall(groupId: string): Promise<{ active: boolean; call: any }> {
    return request(`/calls/active/${encodeURIComponent(groupId)}`);
  },

  async startCall(groupId: string, type: 'audio' | 'video', initiatorId: string): Promise<{ success: boolean; call: any }> {
    return request('/calls/start', {
      method: 'POST',
      body: JSON.stringify({ groupId, type, initiatorId }),
    });
  },

  async joinCall(groupId: string, callId: string, user: any): Promise<{ success: boolean; call: any }> {
    return request('/calls/join', {
      method: 'POST',
      body: JSON.stringify({ groupId, callId, user }),
    });
  },

  async sendCallSignal(data: { groupId: string; callId: string; fromUserId: string; toUserId?: string; signal: any }): Promise<any> {
    return request('/calls/signal', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async declineCall(groupId: string, callId: string, userId: string): Promise<any> {
    return request('/calls/decline', {
      method: 'POST',
      body: JSON.stringify({ groupId, callId, userId }),
    });
  },

  async timeoutCall(groupId: string, callId: string): Promise<any> {
    return request('/calls/timeout', {
      method: 'POST',
      body: JSON.stringify({ groupId, callId }),
    });
  },

  async leaveCall(groupId: string, callId: string, userId: string): Promise<any> {
    return request('/calls/leave', {
      method: 'POST',
      body: JSON.stringify({ groupId, callId, userId }),
    });
  },

  async updateCallState(groupId: string, callId: string, userId: string, state: { isMuted?: boolean; isSpeaking?: boolean }): Promise<any> {
    return request('/calls/update-state', {
      method: 'POST',
      body: JSON.stringify({ groupId, callId, userId, ...state }),
    });
  },

  // 17. Espace d'administration & Statistiques
  async getAdminStats(userId: string): Promise<{
    success: boolean;
    stats: {
      totalUsers: number;
      newUsers30d?: number;
      recentActiveUsers?: number;
      totalEvents: number;
      activeGroups: number;
      totalPhotos: number;
      financialVolume?: number;
      totalMessages?: number;
      avgGroupSize?: number;
      pendingReportsCount?: number;
      visits?: {
        today: number;
        last7d: number;
        last30d: number;
        last12m: number;
      };
    };
    adminEmail: string;
    timestamp: string;
  }> {
    return request(`/admin/stats?userId=${encodeURIComponent(userId)}`, {
      headers: {
        'x-user-id': userId,
      },
    });
  },

  async getAdminReports(userId: string): Promise<{ success: boolean; reports: any[] }> {
    return request(`/admin/reports?userId=${encodeURIComponent(userId)}`, {
      headers: {
        'x-user-id': userId,
      },
    });
  },

  async updateAdminReportStatus(
    userId: string,
    reportId: string,
    status: 'pending' | 'resolved' | 'ignored'
  ): Promise<{ success: boolean; report: any }> {
    return request(`/admin/reports/${encodeURIComponent(reportId)}?userId=${encodeURIComponent(userId)}`, {
      method: 'PUT',
      headers: {
        'x-user-id': userId,
      },
      body: JSON.stringify({ status, userId }),
    });
  },

  async warnAdminReport(
    userId: string,
    reportId: string,
    message: string
  ): Promise<{ success: boolean; report: any; emailSent?: boolean }> {
    return request(`/admin/reports/${encodeURIComponent(reportId)}/warn?userId=${encodeURIComponent(userId)}`, {
      method: 'POST',
      headers: {
        'x-user-id': userId,
      },
      body: JSON.stringify({ userId, message }),
    });
  },

  async deleteAdminReportUser(
    userId: string,
    reportId: string
  ): Promise<{ success: boolean; report: any; deletedUserId?: string; emailSent?: boolean }> {
    return request(
      `/admin/reports/${encodeURIComponent(reportId)}/delete-user?userId=${encodeURIComponent(userId)}`,
      {
        method: 'POST',
        headers: {
          'x-user-id': userId,
        },
        body: JSON.stringify({ userId }),
      }
    );
  },

  // 17b. Messagerie Support (Contact & Aide <-> AdminSite)
  async getSupportMessages(userId: string): Promise<any[]> {
    const res = await request<any[]>(`/support/messages?userId=${encodeURIComponent(userId)}`, {
      headers: {
        'x-user-id': userId,
      },
    });
    return Array.isArray(res) ? res : [];
  },

  async sendSupportMessage(userId: string, content: string): Promise<any> {
    return request('/support/messages', {
      method: 'POST',
      headers: {
        'x-user-id': userId,
      },
      body: JSON.stringify({ userId, content }),
    });
  },

  async getAdminSupportConversations(userId: string): Promise<{ success: boolean; conversations: any[] }> {
    return request(`/admin/support/conversations?userId=${encodeURIComponent(userId)}`, {
      headers: {
        'x-user-id': userId,
      },
    });
  },

  async markAdminSupportRead(userId: string, targetUserId: string): Promise<{ success: boolean }> {
    return request(
      `/admin/support/conversations/${encodeURIComponent(targetUserId)}/read?userId=${encodeURIComponent(userId)}`,
      {
        method: 'PUT',
        headers: {
          'x-user-id': userId,
        },
        body: JSON.stringify({ userId }),
      }
    );
  },

  async replyAdminSupportConversation(
    userId: string,
    targetUserId: string,
    content: string
  ): Promise<{ success: boolean; message: any }> {
    return request(
      `/admin/support/conversations/${encodeURIComponent(targetUserId)}/reply?userId=${encodeURIComponent(userId)}`,
      {
        method: 'POST',
        headers: {
          'x-user-id': userId,
        },
        body: JSON.stringify({ userId, content }),
      }
    );
  },

  // 18. Modération (Signalements & Blocage) & Visites
  async createReport(data: {
    reporterId: string;
    reporterName?: string;
    targetType: 'event' | 'message' | 'photo' | 'user';
    targetId: string;
    targetUserId?: string | null;
    targetLabel?: string;
    groupId?: string | null;
    reason: string;
    comment?: string;
  }): Promise<{ success: boolean; id: string; message: string }> {
    return request('/reports', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getBlockedUsers(userId: string): Promise<Array<{ blockedId: string; blockedName: string; createdAt?: string }>> {
    const res = await request<Array<{ blockedId: string; blockedName: string; createdAt?: string }>>(
      `/blocks?userId=${encodeURIComponent(userId)}`
    );
    return Array.isArray(res) ? res : [];
  },

  async blockUser(
    blockerId: string,
    blockedId: string,
    blockedName?: string
  ): Promise<{ success: boolean; blockedId: string; blockedName: string }> {
    return request('/blocks', {
      method: 'POST',
      body: JSON.stringify({ blockerId, blockedId, blockedName }),
    });
  },

  async unblockUser(blockerId: string, blockedId: string): Promise<{ success: boolean; blockedId: string }> {
    return request(`/blocks/${encodeURIComponent(blockedId)}?userId=${encodeURIComponent(blockerId)}`, {
      method: 'DELETE',
    });
  },

  async trackVisit(): Promise<{ ok: boolean }> {
    return request('/analytics/visit', {
      method: 'POST',
    });
  },

  // 19. Formulaire de contact
  async sendContactMessage(data: {
    name: string;
    email: string;
    subject?: string;
    message: string;
    website?: string;
    honeypot?: string;
  }): Promise<{ success: boolean; message: string }> {
    return request('/contact', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // 20. Contrôle d'accès réservé à l'environnement de test
  async getTestAccessStatus(token?: string): Promise<{ required: boolean; authorized: boolean }> {
    const queryStr = token ? `?token=${encodeURIComponent(token)}` : '';
    return request(`/test-access/status${queryStr}`, {
      headers: token ? { 'x-test-access-token': token } : undefined,
    });
  },

  async verifyTestAccessPassword(
    password: string
  ): Promise<{ success: boolean; token?: string; error?: string }> {
    return request('/test-access/verify', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },
};

