export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://rydra-be.onrender.com/api'
    : 'http://localhost:5002/api');

// In-Memory SWR Client Cache for Instant Admin Navigation
interface CacheRecord<T = any> {
  data: T;
  timestamp: number;
}
const adminCache = new Map<string, CacheRecord>();
const inFlightAdminRequests = new Map<string, Promise<any>>();

export function invalidateAdminCache(pattern?: string) {
  if (!pattern) {
    adminCache.clear();
    return;
  }
  for (const k of adminCache.keys()) {
    if (k.includes(pattern)) adminCache.delete(k);
  }
}

async function fetcher<T>(
  endpoint: string,
  options?: RequestInit & { ttlMs?: number; skipCache?: boolean }
): Promise<T> {
  const method = (options?.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const cacheKey = `${method}:${endpoint}`;
  const ttl = options?.ttlMs ?? 3000; // 3s short SWR window so mutations & reloads stay fresh

  // Instant SWR Hit
  if (isGet && !options?.skipCache) {
    const cached = adminCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < ttl) {
      return cached.data as T;
    }
  }

  // Deduplicate concurrent in-flight requests
  if (isGet && inFlightAdminRequests.has(cacheKey)) {
    return inFlightAdminRequests.get(cacheKey)!;
  }

  const runRequest = async () => {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      const isLoginEndpoint = endpoint === '/admin/login';

      if (typeof window !== 'undefined' && !isLoginEndpoint) {
        const storedToken = localStorage.getItem('rydra_admin_token');
        if (!storedToken || storedToken.startsWith('jwt_mock_token_')) {
          localStorage.removeItem('rydra_admin_token');
          localStorage.removeItem('rydra_admin_user');
          invalidateAdminCache();
          if (!window.location.pathname.startsWith('/admin/login')) {
            window.location.href = '/admin/login';
          }
          // Halt request cleanly while browser redirects to /admin/login
          return new Promise<T>(() => {});
        }
        headers['Authorization'] = `Bearer ${storedToken}`;
      }

      const res = await fetch(`${API_BASE}${endpoint}`, {
        cache: 'no-store',
        ...options,
        headers: {
          ...headers,
          ...(options?.headers as Record<string, string> | undefined),
        },
      });

      if (res.status === 401 && !isLoginEndpoint && typeof window !== 'undefined') {
        localStorage.removeItem('rydra_admin_token');
        localStorage.removeItem('rydra_admin_user');
        invalidateAdminCache();
        if (!window.location.pathname.startsWith('/admin/login')) {
          window.location.href = '/admin/login';
          return new Promise<T>(() => {});
        }
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP error ${res.status}`);
      }

      const data = await res.json();

      // Store in SWR cache
      if (isGet) {
        adminCache.set(cacheKey, { data, timestamp: Date.now() });
      } else {
        // Automatically invalidate related caches on mutation
        invalidateAdminCache();
      }

      return data as T;
    } catch (error: any) {
      console.error(`API Fetch Error [${endpoint}]:`, error.message);
      throw error;
    }
  };

  const promise = runRequest();
  if (isGet) {
    inFlightAdminRequests.set(cacheKey, promise);
    promise.finally(() => inFlightAdminRequests.delete(cacheKey));
  }

  return promise;
}

export const adminApi = {
  getAnalytics: () => fetcher<any>('/admin/analytics'),
  getUsers: (params?: { search?: string; role?: string; status?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return fetcher<{ users: any[] }>(`/admin/users?${q}`);
  },
  getUserDetails: (id: string) =>
    fetcher<{
      user: any;
      driverProfile?: any;
      wallet?: any;
      recentRides?: any[];
      transactions?: any[];
    }>(`/admin/users/${id}`),
  createUser: (data: { name: string; phone: string; email?: string; role?: string; status?: string }) =>
    fetcher<{ user: any }>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  login: (email: string, password: string) =>
    fetcher<{ message: string; token: string; user: any }>('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  updateUserStatus: (id: string, status: string) =>
    fetcher<{ user: any }>(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  updateUserRole: (id: string, role: string) =>
    fetcher<{ user: any }>(`/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  deleteUser: (id: string) =>
    fetcher<{ success: boolean; message: string }>(`/admin/users/${id}`, {
      method: 'DELETE',
    }),
  getDrivers: (params?: { status?: string; category?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return fetcher<{ drivers: any[] }>(`/admin/drivers?${q}`);
  },
  updateDriverVerification: (id: string, status: string) =>
    fetcher<{ driver: any }>(`/admin/drivers/${id}/verification`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getRides: (params?: { status?: string; paymentMethod?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return fetcher<{ rides: any[] }>(`/admin/rides?${q}`);
  },
  getSchedules: (params?: { status?: string; serviceType?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return fetcher<{ schedules: any[]; total: number }>(`/admin/schedules${q ? `?${q}` : ''}`);
  },
  cancelSchedule: (id: string, reason?: string) =>
    fetcher<{ schedule: any; message: string }>(`/admin/schedules/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    }),
  cancelRide: (id: string, reason?: string) =>
    fetcher<{ ride: any }>(`/admin/rides/${id}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    }),
  getWalletLedger: () => fetcher<{ transactions: any[] }>('/admin/wallet/ledger'),
  adjustWalletBalance: (data: { userId: string; amount: number; type: 'CREDIT' | 'DEBIT'; reason?: string }) =>
    fetcher<{ wallet: any; transaction: any }>('/admin/wallet/adjust', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getAuditLogs: (params?: { search?: string; action?: string; entity?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return fetcher<{ auditLogs: any[] }>(`/admin/audit-logs?${q}`);
  },
  getSafetyAlerts: () => fetcher<{ alerts: any[] }>('/admin/safety/alerts'),
  updateSafetyAlert: (id: string, status: string, notes?: string) =>
    fetcher<{ alert: any }>(`/admin/safety/alerts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, notes }),
    }),
  getSupportCases: () => fetcher<{ cases: any[] }>('/admin/support/cases'),
  updateSupportCase: (id: string, status: string, resolutionNotes?: string) =>
    fetcher<{ case: any }>(`/admin/support/cases/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, resolutionNotes }),
    }),
  getSettings: () => fetcher<{ settings: any }>('/admin/settings'),
  updateSettings: (settings: any) =>
    fetcher<{ settings: any }>('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
  getApiKeys: () => fetcher<{ apiKeys: any }>('/admin/api-keys'),
  updateApiKeys: (apiKeys: any) =>
    fetcher<{ apiKeys: any }>('/admin/api-keys', {
      method: 'PUT',
      body: JSON.stringify(apiKeys),
    }),
  getPromotions: () => fetcher<{ promotions: any[] }>('/admin/promotions', { skipCache: true }),
  createPromotion: (data: any) =>
    fetcher<{ promotion: any }>('/admin/promotions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updatePromotion: (id: string, data: any) =>
    fetcher<{ promotion: any }>(`/admin/promotions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deletePromotion: (id: string) =>
    fetcher<{ success: boolean; message: string }>(`/admin/promotions/${id}`, {
      method: 'DELETE',
    }),
  togglePromotionStatus: (id: string, active?: boolean) =>
    fetcher<{ promotion: any }>(`/admin/promotions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ active }),
    }),
  publishNotification: (data: {
    title: string;
    message: string;
    audience: 'ALL' | 'CUSTOMERS' | 'DRIVERS' | 'SPECIFIC_USER';
    targetUserId?: string;
    category?: string;
    type?: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
    route?: string;
    pushOnly?: boolean;
  }) =>
    fetcher<{
      message: string;
      broadcast: any;
      summary: {
        targetedUsers: number;
        notificationsCreated: number;
        pushSentCount: number;
        pushFailedCount: number;
        skippedCount: number;
        pushOnly?: boolean;
        errorDetail?: string;
      };
    }>('/admin/notifications/publish', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getNotificationBroadcasts: () =>
    fetcher<{
      broadcasts: any[];
      provider: { fcmConfigured: boolean; projectId: string; expoPushEnabled: boolean };
    }>('/admin/notifications/broadcasts', { skipCache: true }),
  getRegisteredPushDevices: () =>
    fetcher<{
      devices: any[];
      count: number;
      provider: { fcmConfigured: boolean; projectId: string; expoPushEnabled: boolean };
    }>('/admin/notifications/devices', { skipCache: true }),
};

