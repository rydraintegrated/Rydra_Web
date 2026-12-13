'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import { CardListSkeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/ui/EmptyState';
import { useModal } from '@/context/ModalContext';
import { adminApi } from '@/lib/api';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { getMediaUrl } from '@/lib/mediaApi';
import {
  Tag,
  Plus,
  Trash2,
  Power,
  CheckCircle,
  Clock,
  Edit2,
  X,
  Image as ImageIcon,
  Save,
} from 'lucide-react';

export default function PromotionsPage() {
  const { confirm } = useModal();
  const [promotions, setPromotions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Promo Form State
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [category, setCategory] = useState<'Cars' | 'Courier' | 'All'>('Cars');
  const [discountType, setDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [value, setValue] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [showBannerUpload, setShowBannerUpload] = useState(false);

  // Edit Promo Modal State
  const [editingPromo, setEditingPromo] = useState<any | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editBannerUrl, setEditBannerUrl] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<'Cars' | 'Courier' | 'All'>('Cars');
  const [editDiscountType, setEditDiscountType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [editValue, setEditValue] = useState('');
  const [editMaxDiscount, setEditMaxDiscount] = useState('');
  const [editValidUntil, setEditValidUntil] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const loadPromos = () => {
    setLoading(true);
    adminApi
      .getPromotions()
      .then((res) => {
        const map = new Map<string, any>();
        (res.promotions || []).forEach((p: any) => {
          if (p.id) map.set(p.id, p);
        });
        setPromotions(Array.from(map.values()));
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadPromos();
  }, []);

  const handleCreatePromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !value) return;

    adminApi
      .createPromotion({
        code: code.trim().toUpperCase(),
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        bannerUrl: bannerUrl || undefined,
        category,
        discountType,
        value: Number(value),
        maxDiscount: maxDiscount ? Number(maxDiscount) : undefined,
        validUntil: validUntil || undefined,
      })
      .then((res) => {
        setCode('');
        setTitle('');
        setDescription('');
        setBannerUrl(null);
        setValue('');
        setMaxDiscount('');
        setValidUntil('');
        setShowBannerUpload(false);
        if (res?.promotion) {
          setPromotions((prev) => [res.promotion, ...prev.filter((item) => item.id !== res.promotion.id)]);
        } else {
          loadPromos();
        }
      })
      .catch((err) => {
        alert(err?.message || 'Failed to create promotion');
      });
  };

  const openEditModal = (p: any) => {
    setEditingPromo(p);
    setEditCode(p.code || '');
    setEditTitle(p.title || '');
    setEditDescription(p.description || '');
    setEditBannerUrl(p.bannerUrl || null);
    setEditCategory(p.category || 'Cars');
    setEditDiscountType(p.discountType === 'FIXED' ? 'FIXED' : 'PERCENTAGE');
    setEditValue(p.value ? String(p.value) : '');
    setEditMaxDiscount(p.maxDiscount ? String(p.maxDiscount) : '');
    setEditValidUntil(p.validUntil ? p.validUntil.split('T')[0] : '');
  };

  const handleUpdatePromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPromo || !editCode || !editValue) return;

    setIsUpdating(true);
    adminApi
      .updatePromotion(editingPromo.id, {
        code: editCode.trim().toUpperCase(),
        title: editTitle.trim() || undefined,
        description: editDescription.trim() || undefined,
        bannerUrl: editBannerUrl || undefined,
        category: editCategory,
        discountType: editDiscountType,
        value: Number(editValue),
        maxDiscount: editMaxDiscount ? Number(editMaxDiscount) : undefined,
        validUntil: editValidUntil || undefined,
      })
      .then(() => {
        setIsUpdating(false);
        setEditingPromo(null);
        loadPromos();
      })
      .catch((err) => {
        setIsUpdating(false);
        alert(err?.message || 'Failed to update promotion');
      });
  };

  const handleDeletePromo = (p: any) => {
    confirm({
      title: `Delete Promotion ${p.code}?`,
      message: `Are you sure you want to permanently delete discount voucher code ${p.code}? Users will no longer be able to view or redeem this code.`,
      type: 'danger',
      confirmText: 'Yes, Delete Code',
      onConfirm: async () => {
        // Optimistic instant removal for snappy UX
        const snapshot = promotions;
        setPromotions((prev) => prev.filter((item) => item.id !== p.id));
        try {
          await adminApi.deletePromotion(p.id);
        } catch (err: any) {
          setPromotions(snapshot);
          alert(err?.message || 'Failed to delete promotion');
        }
      },
    });
  };

  const handleToggleStatus = async (p: any) => {
    const nextActive = !p.active;
    const snapshot = promotions;
    // Optimistic instant status flip
    setPromotions((prev) =>
      prev.map((item) => (item.id === p.id ? { ...item, active: nextActive } : item))
    );
    try {
      await adminApi.togglePromotionStatus(p.id, nextActive);
    } catch (err: any) {
      setPromotions(snapshot);
      alert(err?.message || 'Failed to update promotion status');
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-slate-100 flex items-center gap-2 tracking-tight">
              <Tag size={22} className="text-[#10b982]" /> Promotions & Content Engine
            </h2>
            <p className="text-xs font-semibold text-slate-400">
              Manage promotional discount vouchers, visual banners, and mobile app advertisements
            </p>
          </div>
        </div>

        {/* Create Promo Form */}
        <div className="bg-[#1e293b] border border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <Plus size={16} className="text-[#10b982]" /> Create New Promotion & Mobile Banner
            </h3>
            <button
              type="button"
              onClick={() => setShowBannerUpload(!showBannerUpload)}
              className="text-xs font-semibold text-[#10b982] hover:text-emerald-300 flex items-center gap-1 transition-colors"
            >
              <ImageIcon size={14} />
              {showBannerUpload ? 'Hide Banner Upload' : bannerUrl ? 'Change Banner' : '+ Add Banner Graphic'}
            </button>
          </div>

          {showBannerUpload && (
            <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-4">
              <p className="text-xs font-semibold text-slate-300 mb-2">Promotion Banner Upload (Optimized WebP)</p>
              <ImageUpload
                category="BANNER"
                currentImageUrl={bannerUrl ? getMediaUrl(bannerUrl) : null}
                onUploadSuccess={(url) => {
                  setBannerUrl(url);
                  setShowBannerUpload(false);
                }}
              />
            </div>
          )}

          {bannerUrl && !showBannerUpload && (
            <div className="flex items-center gap-3 bg-slate-900/60 border border-emerald-500/30 rounded-lg p-2.5">
              <img
                src={getMediaUrl(bannerUrl)}
                alt="Banner preview"
                className="w-16 h-10 object-cover rounded border border-slate-700"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-emerald-400 truncate">Banner Graphic Attached</p>
                <p className="text-[11px] text-slate-400 truncate">{bannerUrl}</p>
              </div>
              <button
                type="button"
                onClick={() => setBannerUrl(null)}
                className="text-xs text-rose-400 hover:text-rose-300 px-2 py-1"
              >
                Remove
              </button>
            </div>
          )}

          <form onSubmit={handleCreatePromo} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="text-slate-400 text-[11px] block mb-1 font-medium">Promo Code *</label>
                <input
                  type="text"
                  placeholder="e.g. EKITI100"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 uppercase font-mono font-bold focus:outline-none focus:border-[#10b982]"
                  required
                />
              </div>

              <div>
                <label className="text-slate-400 text-[11px] block mb-1 font-medium">Title (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 20% Off 5 Rides"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                />
              </div>

              <div>
                <label className="text-slate-400 text-[11px] block mb-1 font-medium">Category</label>
                <select
                  value={category}
                  onChange={(e: any) => setCategory(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                >
                  <option value="Cars">Cars (Ride-hailing)</option>
                  <option value="Courier">Courier (Delivery)</option>
                  <option value="All">All Categories</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="text-slate-400 text-[11px] block mb-1 font-medium">Discount Type</label>
                <select
                  value={discountType}
                  onChange={(e: any) => setDiscountType(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                >
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount (₦)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-400 text-[11px] block mb-1 font-medium">Discount Value *</label>
                <input
                  type="number"
                  placeholder="e.g. 20"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                  required
                />
              </div>

              <div>
                <label className="text-slate-400 text-[11px] block mb-1 font-medium">Max Cap Limit (₦)</label>
                <input
                  type="number"
                  placeholder="Optional cap limit (e.g. 1000)"
                  value={maxDiscount}
                  onChange={(e) => setMaxDiscount(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                />
              </div>

              <div>
                <label className="text-slate-400 text-[11px] block mb-1 font-medium">Valid Until (Optional)</label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                />
              </div>
            </div>

            <div>
              <label className="text-slate-400 text-[11px] block mb-1 font-medium">Description (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Valid on all weekday commutes within Ado-Ekiti"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
              />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#10b982] text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-all shadow-sm"
              >
                <Plus size={16} /> Create Promotion
              </button>
            </div>
          </form>
        </div>

        {/* Promo Grid */}
        {loading ? (
          <CardListSkeleton count={3} />
        ) : promotions.length === 0 ? (
          <div className="bg-[#1e293b] border border-slate-800 rounded-xl">
            <EmptyState
              icon={<Tag size={24} />}
              title="No promotions configured yet"
              description="Create your first discount code or promotional banner above to offer ride & courier vouchers to Rydra customers."
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {promotions.map((p) => {
              const isActive = p.active !== false;
              return (
                <div
                  key={p.id}
                  className={`border rounded-xl overflow-hidden transition-all ${
                    isActive
                      ? 'bg-[#1e293b] border-slate-800 shadow-md'
                      : 'bg-slate-900/60 border-slate-800/60 opacity-60'
                  }`}
                >
                  {p.bannerUrl && (
                    <div className="w-full h-32 bg-slate-950 overflow-hidden relative border-b border-slate-800">
                      <img
                        src={getMediaUrl(p.bannerUrl)}
                        alt={p.code}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-emerald-400 border border-emerald-500/30">
                        {p.category || 'Cars'}
                      </span>
                    </div>
                  )}

                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-base font-extrabold text-[#10b982] bg-emerald-500/10 px-3 py-1 rounded border border-emerald-500/20">
                        {p.code}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 ${
                          isActive
                            ? 'text-emerald-400 bg-emerald-500/10'
                            : 'text-slate-400 bg-slate-800'
                        }`}
                      >
                        <CheckCircle size={10} /> {isActive ? 'Active' : 'Disabled'}
                      </span>
                    </div>

                    <div>
                      {p.title && <p className="text-xs font-bold text-slate-100">{p.title}</p>}
                      <p className="text-xs text-slate-200 font-semibold mt-0.5">
                        {p.discountType === 'PERCENTAGE' || p.discountType === 'PERCENT'
                          ? `${p.value}% OFF`
                          : `₦${Number(p.value).toLocaleString()} OFF`}
                        {p.maxDiscount ? ` (Cap: ₦${Number(p.maxDiscount).toLocaleString()})` : ''}
                      </p>
                      {p.description && (
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{p.description}</p>
                      )}
                      <p className="text-[10px] text-slate-500 mt-1">
                        Redemptions: {p.usageCount || 0}
                        {p.validUntil && ` • Expires: ${new Date(p.validUntil).toLocaleDateString()}`}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleToggleStatus(p)}
                          className={`flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded border transition-colors ${
                            isActive
                              ? 'text-amber-400 bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/20'
                              : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/20'
                          }`}
                        >
                          <Power size={11} /> {isActive ? 'Pause' : 'Activate'}
                        </button>

                        <button
                          onClick={() => openEditModal(p)}
                          title="Edit Promo"
                          className="flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded border text-slate-300 bg-slate-800/80 border-slate-700 hover:bg-slate-700 transition-colors"
                        >
                          <Edit2 size={11} /> Edit
                        </button>
                      </div>

                      <button
                        onClick={() => handleDeletePromo(p)}
                        title="Delete Promo"
                        className="p-1.5 rounded text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 border border-rose-500/30 transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Edit Promotion Modal */}
        {editingPromo && (
          <div
            onClick={() => setEditingPromo(null)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-[#1e293b] border border-slate-700/80 rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden shadow-2xl"
            >
              <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-slate-800">
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <Edit2 size={16} className="text-[#10b982]" /> Edit Promotion ({editingPromo.code})
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingPromo(null)}
                  className="text-slate-400 hover:text-slate-200 p-1 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleUpdatePromo} className="flex flex-col flex-1 min-h-0">
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
                {/* Banner Graphic in Edit */}
                <div>
                  <label className="text-slate-400 text-[11px] block mb-1 font-medium">Banner Graphic</label>
                  {editBannerUrl ? (
                    <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-lg p-2.5">
                      <img
                        src={getMediaUrl(editBannerUrl)}
                        alt="Edit banner"
                        className="w-16 h-10 object-cover rounded border border-slate-700"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-emerald-400 truncate">Banner Attached</p>
                        <p className="text-[11px] text-slate-400 truncate">{editBannerUrl}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditBannerUrl(null)}
                        className="text-xs text-rose-400 hover:text-rose-300 px-2 py-1"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <ImageUpload
                      category="BANNER"
                      onUploadSuccess={(url) => setEditBannerUrl(url)}
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 text-[11px] block mb-1 font-medium">Promo Code *</label>
                    <input
                      type="text"
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 uppercase font-mono font-bold focus:outline-none focus:border-[#10b982]"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-slate-400 text-[11px] block mb-1 font-medium">Title</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-slate-400 text-[11px] block mb-1 font-medium">Discount Type</label>
                    <select
                      value={editDiscountType}
                      onChange={(e: any) => setEditDiscountType(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                    >
                      <option value="PERCENTAGE">Percentage (%)</option>
                      <option value="FIXED">Fixed (₦)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-slate-400 text-[11px] block mb-1 font-medium">Value *</label>
                    <input
                      type="number"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-slate-400 text-[11px] block mb-1 font-medium">Max Cap (₦)</label>
                    <input
                      type="number"
                      value={editMaxDiscount}
                      onChange={(e) => setEditMaxDiscount(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-400 text-[11px] block mb-1 font-medium">Category</label>
                    <select
                      value={editCategory}
                      onChange={(e: any) => setEditCategory(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                    >
                      <option value="Cars">Cars (Ride-hailing)</option>
                      <option value="Courier">Courier (Delivery)</option>
                      <option value="All">All Categories</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-slate-400 text-[11px] block mb-1 font-medium">Valid Until</label>
                    <input
                      type="date"
                      value={editValidUntil}
                      onChange={(e) => setEditValidUntil(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-slate-400 text-[11px] block mb-1 font-medium">Description</label>
                  <input
                    type="text"
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#10b982]"
                  />
                </div>

                </div>

                <div className="shrink-0 flex justify-end gap-2.5 px-5 py-3.5 border-t border-slate-800 bg-slate-900/50">
                  <button
                    type="button"
                    onClick={() => setEditingPromo(null)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#10b982] text-slate-950 font-bold text-xs hover:bg-emerald-400 transition-all disabled:opacity-50"
                  >
                    <Save size={14} /> {isUpdating ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
