"use client";

import React, { useEffect, useState, useCallback } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import { TableSkeleton, CardListSkeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { adminApi } from "@/lib/api";
import {
  Bell,
  Send,
  Smartphone,
  Users,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Radio,
  History,
} from "lucide-react";

const ROUTE_OPTIONS = [
  { label: "Notification Centre (Default)", value: "/(customer)/notifications" },
  { label: "Wallet & Payments", value: "/(customer)/wallet" },
  { label: "Activity & Trips", value: "/(customer)/activity" },
  { label: "Schedule a Ride", value: "/(customer)/schedule" },
  { label: "Safety Center", value: "/(customer)/safety" },
  { label: "Customer Support", value: "/(customer)/support" },
];

export default function AdminNotificationsPage() {
  const [broadcasts, setBroadcasts] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [provider, setProvider] = useState<{
    fcmConfigured: boolean;
    projectId: string;
    expoPushEnabled: boolean;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [sendingDeviceId, setSendingDeviceId] = useState<string | null>(null);

  // Composer form state
  const [audience, setAudience] = useState<"ALL" | "CUSTOMERS" | "DRIVERS" | "SPECIFIC_USER">("ALL");
  const [targetUserId, setTargetUserId] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [category, setCategory] = useState("SYSTEM");
  const [type, setType] = useState<"INFO" | "SUCCESS" | "WARNING" | "ERROR">("INFO");
  const [route, setRoute] = useState("/(customer)/notifications");
  const [pushOnly, setPushOnly] = useState(false);

  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bcastRes, devRes, usersRes] = await Promise.all([
        adminApi.getNotificationBroadcasts(),
        adminApi.getRegisteredPushDevices(),
        adminApi.getUsers({ search: "", role: "", status: "" }),
      ]);
      setBroadcasts(bcastRes.broadcasts || []);
      setProvider(bcastRes.provider || devRes.provider || null);
      setDevices(devRes.devices || []);
      setUsers(usersRes.users || []);
    } catch (err: any) {
      setFeedback({
        kind: "error",
        text: err?.message || "Failed to load notification data",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim() || publishing) return;
    if (audience === "SPECIFIC_USER" && !targetUserId) {
      setFeedback({ kind: "error", text: "Please select a target user." });
      return;
    }

    setPublishing(true);
    setFeedback(null);
    try {
      const res = await adminApi.publishNotification({
        title: title.trim(),
        message: message.trim(),
        audience,
        targetUserId: audience === "SPECIFIC_USER" ? targetUserId : undefined,
        category,
        type,
        route,
        pushOnly,
      });

      const s = res.summary;
      const modeLabel = pushOnly ? "Push Only (not added to in-app list)" : `${s.notificationsCreated} saved to in-app inbox`;
      const errSuffix = s.errorDetail ? ` — Reason: ${s.errorDetail}` : "";
      setFeedback({
        kind: s.pushFailedCount > 0 && s.pushSentCount === 0 ? "error" : "success",
        text: `Published to ${s.targetedUsers} user(s) [${modeLabel}] — ${s.pushSentCount} push sent, ${s.pushFailedCount} failed, ${s.skippedCount} without registered devices.${errSuffix}`,
      });
      setTitle("");
      setMessage("");
      await loadData();
    } catch (err: any) {
      setFeedback({
        kind: "error",
        text: err?.message || "Failed to publish notification",
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleSendQuickTestToDevice = async (dev: any) => {
    setSendingDeviceId(dev.id);
    setFeedback(null);
    try {
      const res = await adminApi.publishNotification({
        title: "Rydra Live Push Test",
        message: `Hello ${dev.userName}, your ${dev.platform.toUpperCase()} phone is receiving live Firebase push notifications!`,
        audience: "SPECIFIC_USER",
        targetUserId: dev.userId,
        category: "SYSTEM",
        type: "SUCCESS",
        route: "/(customer)/notifications",
        pushOnly: true,
      });
      const s = res.summary;
      setFeedback({
        kind: s.pushSentCount > 0 ? "success" : "error",
        text:
          s.pushSentCount > 0
            ? `Live push-only test sent to ${dev.userName} (${dev.platform.toUpperCase()} via ${dev.provider}). Check the phone!`
            : `Push test failed for ${dev.userName} (${s.pushFailedCount} failed / ${s.skippedCount} skipped).${s.errorDetail ? ` Reason: ${s.errorDetail}` : " Ensure FIREBASE_SERVICE_ACCOUNT_JSON is set on Render."}`,
      });
      await loadData();
    } catch (err: any) {
      setFeedback({
        kind: "error",
        text: err?.message || "Test push failed",
      });
    } finally {
      setSendingDeviceId(null);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2.5">
              <Bell className="text-[#10b982]" size={24} />
              Push Notifications Publisher
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Publish real-time push & in-app notifications to Rydra mobile users and inspect connected devices.
            </p>
          </div>
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#1e293b] border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
              <span>Registered Phones</span>
              <Smartphone size={16} className="text-[#10b982]" />
            </div>
            <p className="text-2xl font-black text-slate-100">{devices.length}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Active push tokens</p>
          </div>

          <div className="bg-[#1e293b] border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
              <span>Firebase Admin FCM</span>
              <Radio size={16} className={provider?.fcmConfigured ? "text-[#10b982]" : "text-amber-400"} />
            </div>
            <p
              className={`text-lg font-bold ${
                provider?.fcmConfigured ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              {provider?.fcmConfigured ? "Connected" : "Env Key Needed"}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Primary Push • {provider?.projectId || "rydra-1369f"}
            </p>
          </div>

          <div className="bg-[#1e293b] border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
              <span>Delivery Mode</span>
              <Bell size={16} className="text-[#10b982]" />
            </div>
            <p className="text-lg font-bold text-emerald-400">
              Dual + Push-Only
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">Native iOS & Android FCM</p>
          </div>

          <div className="bg-[#1e293b] border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
              <span>Published Broadcasts</span>
              <History size={16} className="text-blue-400" />
            </div>
            <p className="text-2xl font-black text-slate-100">{broadcasts.length}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Recorded in database</p>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`p-4 rounded-xl border text-xs font-semibold flex items-center gap-2.5 ${
              feedback.kind === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/10 border-rose-500/30 text-rose-300"
            }`}
          >
            {feedback.kind === "success" ? (
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle size={16} className="text-rose-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Composer + Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handlePublish}
            className="lg:col-span-2 bg-[#1e293b] border border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <Send size={16} className="text-[#10b982]" />
              Compose & Publish Notification
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Target Audience
                </label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-[#10b982]"
                >
                  <option value="ALL">All Users (Customers + Drivers)</option>
                  <option value="CUSTOMERS">Customers Only</option>
                  <option value="DRIVERS">Drivers Only</option>
                  <option value="SPECIFIC_USER">Specific User</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-[#10b982]"
                >
                  <option value="SYSTEM">System Announcement</option>
                  <option value="PROMO">Promotion / Offer</option>
                  <option value="RIDE">Ride / Service Update</option>
                  <option value="PAYMENT">Payment / Wallet</option>
                  <option value="SAFETY">Safety / Urgent Alert</option>
                  <option value="ACCOUNT">Account Notice</option>
                </select>
              </div>
            </div>

            {audience === "SPECIFIC_USER" && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Select User
                </label>
                <select
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  required
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-[#10b982]"
                >
                  <option value="">-- Choose a user --</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.phone || u.email || u.id}) — {u.role}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                Notification Title
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekend 20% Off Rides in Ado-Ekiti!"
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#10b982]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                Message Body
              </label>
              <textarea
                required
                rows={3}
                maxLength={500}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write the notification message users will see on their phone..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-[#10b982]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Tap Action Screen (Deep Link)
                </label>
                <select
                  value={route}
                  onChange={(e) => setRoute(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-[#10b982]"
                >
                  {ROUTE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                  Severity / Badge Style
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-[#10b982]"
                >
                  <option value="INFO">Info</option>
                  <option value="SUCCESS">Success</option>
                  <option value="WARNING">Warning</option>
                  <option value="ERROR">Urgent / Alert</option>
                </select>
              </div>
            </div>

            {/* Delivery Mode Toggle */}
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-slate-200">
                  Push-Only Mode (Skip In-App Notification List)
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  When enabled, this alert goes straight to users&apos; phone screens via Firebase FCM without cluttering their in-app Notification Centre.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pushOnly}
                onClick={() => setPushOnly((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  pushOnly ? "bg-[#10b982]" : "bg-slate-700"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    pushOnly ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <button
              type="submit"
              disabled={publishing || !title.trim() || !message.trim()}
              className="w-full h-11 bg-[#10b982] hover:bg-[#0ea572] disabled:opacity-50 text-slate-950 font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-[#10b982]/20 transition-all"
            >
              {publishing ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Publishing Notification...</span>
                </>
              ) : (
                <>
                  <Send size={16} />
                  <span>Publish Notification Now</span>
                </>
              )}
            </button>
          </form>

          {/* Live Phone Notification Preview */}
          <div className="bg-[#1e293b] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">
                Live Mobile Lock-Screen Preview
              </h3>
              <div className="bg-slate-950 border border-slate-800 rounded-3xl p-4 shadow-inner">
                <div className="text-center text-[11px] text-slate-500 font-semibold mb-4">
                  9:41 AM • Lock Screen
                </div>
                <div className="bg-slate-900/95 border border-slate-700/80 rounded-2xl p-3.5 shadow-lg">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-md bg-[#10b982] flex items-center justify-center text-[10px] font-black text-slate-950">
                        ry
                      </div>
                      <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wide">
                        RYDRA
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500">now</span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-100 mt-1">
                    {title.trim() || "Notification Title"}
                  </p>
                  <p className="text-[11.5px] text-slate-400 mt-0.5 leading-relaxed">
                    {message.trim() || "Your message preview will appear here just as users see it on iOS and Android."}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <p className="font-bold text-slate-300 flex items-center gap-1.5">
                <Users size={13} className="text-[#10b982]" /> Delivery Notes
              </p>
              <p>• Delivered via Native Firebase Cloud Messaging (FCM) to Android & iOS phones.</p>
              <p>• Toggle &quot;Push-Only Mode&quot; for transient alerts that shouldn&apos;t clutter the in-app inbox.</p>
            </div>
          </div>
        </div>

        {/* Registered Devices Table */}
        <div className="bg-[#1e293b] border border-slate-800 rounded-2xl p-6">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2 mb-4">
            <Smartphone size={17} className="text-[#10b982]" />
            Connected Mobile Devices ({devices.length})
          </h2>

          {loading ? (
            <TableSkeleton rows={3} columns={5} />
          ) : devices.length === 0 ? (
            <EmptyState
              compact
              icon={<Smartphone size={24} />}
              title="No connected mobile phones yet"
              description="Sign in on the latest Rydra mobile app build and allow notifications to register a Firebase FCM device token here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800 uppercase text-[11px]">
                  <tr>
                    <th className="py-2.5 pr-4">User</th>
                    <th className="py-2.5 pr-4">Platform</th>
                    <th className="py-2.5 pr-4">Provider</th>
                    <th className="py-2.5 pr-4">Token</th>
                    <th className="py-2.5 pr-4">Last Seen</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {devices.map((dev) => (
                    <tr key={dev.id} className="hover:bg-slate-800/30">
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-100">{dev.userName}</p>
                        <p className="text-[11px] text-slate-400">{dev.userPhone || dev.userId}</p>
                      </td>
                      <td className="py-3 pr-4 uppercase font-semibold text-slate-300">
                        {dev.platform}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {dev.provider}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-mono text-[11px] text-slate-400">
                        {dev.maskedToken}
                      </td>
                      <td className="py-3 pr-4 text-slate-400">
                        {new Date(dev.lastSeenAt).toLocaleString()}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => handleSendQuickTestToDevice(dev)}
                          disabled={sendingDeviceId === dev.id}
                          className="px-3 py-1.5 rounded-lg bg-[#10b982]/15 hover:bg-[#10b982]/25 text-[#10b982] font-bold text-[11px] transition-colors inline-flex items-center gap-1.5"
                        >
                          {sendingDeviceId === dev.id ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Send size={12} />
                          )}
                          Send Test Push
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Broadcast History */}
        <div className="bg-[#1e293b] border border-slate-800 rounded-2xl p-6">
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2 mb-4">
            <History size={17} className="text-blue-400" />
            Published Broadcast History
          </h2>

          {loading ? (
            <CardListSkeleton count={3} />
          ) : broadcasts.length === 0 ? (
            <EmptyState
              compact
              icon={<History size={24} />}
              title="No broadcasts published yet"
              description="Use the composer above to publish your first push or in-app announcement to Rydra users."
            />
          ) : (
            <div className="space-y-3">
              {broadcasts.map((b) => (
                <div
                  key={b.id}
                  className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-100">{b.title}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                        {b.audience}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                        {b.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{b.message}</p>
                    <p className="text-[11px] text-slate-500">
                      Published by {b.adminName || "Admin"} • {new Date(b.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs shrink-0">
                    <div className="px-3 py-1.5 rounded-lg bg-slate-800 text-center">
                      <p className="font-black text-slate-100">{b.targetedUsers}</p>
                      <p className="text-[10px] text-slate-400">Targeted</p>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center">
                      <p className="font-black text-emerald-400">{b.pushSentCount}</p>
                      <p className="text-[10px] text-emerald-300/80">Push Sent</p>
                    </div>
                    {b.pushFailedCount > 0 && (
                      <div className="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-center">
                        <p className="font-black text-rose-400">{b.pushFailedCount}</p>
                        <p className="text-[10px] text-rose-300/80">Failed</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
