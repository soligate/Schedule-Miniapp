import React, { useState } from 'react';
import { db } from '../lib/firebase';
import { doc, updateDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { SalonService, Booking, PromoDiscount, BookingStatus } from '../types';
import { DollarSign, Calendar, Sparkles, Tag, Plus, Check, X, Shield, RefreshCw, Layers } from 'lucide-react';
import { safeStorage } from '../lib/storage';

interface AdminViewProps {
  services: SalonService[];
  discounts: PromoDiscount[];
  bookings: Booking[];
  isOffline: boolean;
  onRefreshData: () => Promise<void>;
  onNewNotification: (title: string, message: string, type: 'reminder' | 'discount' | 'system') => void;
}

export default function AdminView({
  services,
  discounts,
  bookings,
  isOffline,
  onRefreshData,
  onNewNotification,
}: AdminViewProps) {
  const [activeSection, setActiveSection] = useState<'bookings' | 'services' | 'discounts'>('bookings');
  
  // Create / Edit Service form states
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [serviceId, setServiceId] = useState('');
  const [serviceNameFa, setServiceNameFa] = useState('');
  const [serviceCategory, setServiceCategory] = useState<'skin' | 'hair' | 'nails'>('skin');
  const [serviceDescriptionFa, setServiceDescriptionFa] = useState('');
  const [serviceDuration, setServiceDuration] = useState(30);
  const [serviceBasePrice, setServiceBasePrice] = useState(100000);
  const [serviceDiscountPercent, setServiceDiscountPercent] = useState(0);

  // Create Discount form states
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [discountCode, setDiscountCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(10);
  const [discountDesc, setDiscountDesc] = useState('');

  // Calculations for dashboard stats
  const totalBookings = bookings.length;
  const activeBookings = bookings.filter((b) => b.status === 'pending' || b.status === 'confirmed').length;
  const totalEarnings = bookings
    .filter((b) => b.status === 'completed' || b.paymentStatus === 'paid')
    .reduce((sum, b) => sum + b.pricePaid, 0);

  // Update Booking Status in Firestore
  const handleUpdateBookingStatus = async (bookingId: string, newStatus: BookingStatus) => {
    try {
      const confirmAction = window.confirm(`آیا از تغییر وضعیت نوبت به «${
        newStatus === 'confirmed' ? 'تایید شده' : newStatus === 'completed' ? 'تکمیل شده' : 'لغو شده'
      }» مطمئن هستید؟`);
      
      if (!confirmAction) return;

      if (!isOffline) {
        const docRef = doc(db, 'bookings', bookingId);
        await updateDoc(docRef, {
          status: newStatus,
          updatedAt: new Date().toISOString(),
        });
      } else {
        const cachedRaw = safeStorage.getItem('salon_bookings_cache');
        if (cachedRaw) {
          const cached: Booking[] = JSON.parse(cachedRaw);
          const updated = cached.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b));
          safeStorage.setItem('salon_bookings_cache', JSON.stringify(updated));
        }
      }

      onNewNotification(
        'تغییر وضعیت نوبت 📊',
        `نوبت به شناسه ${bookingId} به وضعیت ${
          newStatus === 'confirmed' ? 'تایید شده' : newStatus === 'completed' ? 'تکمیل شده' : 'لغو شده'
        } تغییر یافت.`,
        'system'
      );

      await onRefreshData();
    } catch (err) {
      console.error(err);
      alert('خطا در بروزرسانی وضعیت.');
    }
  };

  // Add or Edit Salon Service
  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceNameFa || !serviceDescriptionFa) {
      alert('لطفاً نام و توضیحات خدمت را وارد کنید.');
      return;
    }

    try {
      const finalServiceId = serviceId || 'S' + Math.floor(100000 + Math.random() * 900000);
      const discountedPrice = Math.round(serviceBasePrice * (1 - serviceDiscountPercent / 100));

      const serviceData: SalonService = {
        id: finalServiceId,
        nameFa: serviceNameFa,
        category: serviceCategory,
        descriptionFa: serviceDescriptionFa,
        durationMin: Number(serviceDuration),
        basePrice: Number(serviceBasePrice),
        currentPrice: discountedPrice,
        discountPercent: Number(serviceDiscountPercent),
        isActive: true,
      };

      if (!isOffline) {
        await setDoc(doc(db, 'services', finalServiceId), serviceData);
      } else {
        const cachedRaw = safeStorage.getItem('salon_services_cache');
        const cached: SalonService[] = cachedRaw ? JSON.parse(cachedRaw) : [];
        const index = cached.findIndex((s) => s.id === finalServiceId);
        if (index > -1) {
          cached[index] = serviceData;
        } else {
          cached.unshift(serviceData);
        }
        safeStorage.setItem('salon_services_cache', JSON.stringify(cached));
      }

      setShowServiceModal(false);
      
      // Clear states
      setServiceId('');
      setServiceNameFa('');
      setServiceDescriptionFa('');
      setServiceBasePrice(100000);
      setServiceDiscountPercent(0);

      onNewNotification(
        'بروزرسانی منوی خدمات 💅',
        `خدمت «${serviceNameFa}» با موفقیت در منوی سالن ثبت/بروزرسانی شد.`,
        'system'
      );

      await onRefreshData();
    } catch (err) {
      console.error(err);
      alert('خطا در ذخیره خدمت.');
    }
  };

  // Toggle service active state
  const handleToggleServiceActive = async (service: SalonService) => {
    try {
      const updatedService = { ...service, isActive: !service.isActive };
      if (!isOffline) {
        await setDoc(doc(db, 'services', service.id), updatedService);
      } else {
        const cachedRaw = safeStorage.getItem('salon_services_cache');
        if (cachedRaw) {
          const cached: SalonService[] = JSON.parse(cachedRaw);
          const updated = cached.map((s) => (s.id === service.id ? updatedService : s));
          safeStorage.setItem('salon_services_cache', JSON.stringify(updated));
        }
      }
      await onRefreshData();
    } catch (err) {
      console.error(err);
    }
  };

  // Add Discount Promo Code
  const handleSaveDiscount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discountCode || !discountDesc) {
      alert('لطفاً فیلدها را پر کنید.');
      return;
    }

    try {
      const dId = 'D' + Math.floor(100000 + Math.random() * 900000);
      const discountData: PromoDiscount = {
        id: dId,
        code: discountCode.trim().toUpperCase(),
        percent: Number(discountPercent),
        descriptionFa: discountDesc,
        isActive: true,
      };

      if (!isOffline) {
        await setDoc(doc(db, 'discounts', dId), discountData);
      } else {
        const cachedRaw = safeStorage.getItem('salon_discounts_cache');
        const cached: PromoDiscount[] = cachedRaw ? JSON.parse(cachedRaw) : [];
        cached.unshift(discountData);
        safeStorage.setItem('salon_discounts_cache', JSON.stringify(cached));
      }

      setShowDiscountModal(false);
      setDiscountCode('');
      setDiscountDesc('');
      
      onNewNotification(
        'کد تخفیف جدید صادر شد 🎁',
        `کد تخفیف جدید «${discountCode}» با ${discountPercent}٪ تخفیف تعریف شد.`,
        'discount'
      );

      await onRefreshData();
    } catch (err) {
      console.error(err);
    }
  };

  // Delete Discount Code
  const handleDeleteDiscount = async (id: string) => {
    try {
      const confirmAction = window.confirm('آیا از حذف این کد تخفیف مطمئن هستید؟');
      if (!confirmAction) return;

      if (!isOffline) {
        await deleteDoc(doc(db, 'discounts', id));
      } else {
        const cachedRaw = safeStorage.getItem('salon_discounts_cache');
        if (cachedRaw) {
          const cached: PromoDiscount[] = JSON.parse(cachedRaw);
          const updated = cached.filter((d) => d.id !== id);
          safeStorage.setItem('salon_discounts_cache', JSON.stringify(updated));
        }
      }
      await onRefreshData();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="p-4 dir-rtl text-right text-zinc-100" style={{ direction: 'rtl' }}>
      
      {/* Admin Title Banner */}
      <div className="bg-[#121214] border border-[#2A2A2E] rounded-2xl p-4 mb-6 flex items-center justify-between">
        <div className="flex items-center space-x-3 space-x-reverse">
          <div className="w-10 h-10 rounded-xl bg-gold-500/10 text-gold-500 border border-gold-500/20 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-white">پنل مدیریت سالن زیبایی آرتمیس</h3>
            <p className="text-[10px] text-zinc-400">به پنل مدیریت سیستم همگام‌سازی نوبت‌ها خوش آمدید.</p>
          </div>
        </div>
        <button
          onClick={onRefreshData}
          className="bg-[#1E1E22] hover:bg-[#2A2A2E] text-zinc-200 text-xs px-3 py-1.5 rounded-lg flex items-center space-x-1.5 space-x-reverse transition border border-white/5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>همگام‌سازی</span>
        </button>
      </div>

      {/* Stats Cards Dashboard */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-[#121214] border border-[#2A2A2E] hover:border-gold-500/20 rounded-xl p-3 flex flex-col transition-all">
          <span className="text-[9px] text-zinc-400">کل درآمدهای آنلاین</span>
          <span className="text-xs font-bold text-emerald-400 mt-1 font-mono">
            {totalEarnings.toLocaleString('fa-IR')}
          </span>
          <span className="text-[8px] text-zinc-500 mt-0.5">تومان</span>
        </div>
        <div className="bg-[#121214] border border-[#2A2A2E] hover:border-gold-500/20 rounded-xl p-3 flex flex-col transition-all">
          <span className="text-[9px] text-zinc-400">کل نوبت‌های رزرو</span>
          <span className="text-sm font-bold text-white mt-1 font-mono">{totalBookings} نوبت</span>
          <span className="text-[8px] text-zinc-500 mt-0.5">ثبت شده در سیستم</span>
        </div>
        <div className="bg-[#121214] border border-[#2A2A2E] hover:border-gold-500/20 rounded-xl p-3 flex flex-col transition-all">
          <span className="text-[9px] text-zinc-400">نوبت‌های فعال</span>
          <span className="text-sm font-bold text-amber-400 mt-1 font-mono">{activeBookings} نوبت</span>
          <span className="text-[8px] text-zinc-500 mt-0.5">در انتظار تایید</span>
        </div>
      </div>

      {/* Sub Navigation */}
      <div className="flex border-b border-[#2A2A2E] mb-6">
        <button
          onClick={() => setActiveSection('bookings')}
          className={`flex-1 text-center py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeSection === 'bookings'
              ? 'text-gold-500 border-gold-500'
              : 'text-zinc-500 border-transparent hover:text-zinc-300'
          }`}
        >
          مدیریت نوبت‌ها ({bookings.length})
        </button>
        <button
          onClick={() => setActiveSection('services')}
          className={`flex-1 text-center py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeSection === 'services'
              ? 'text-gold-500 border-gold-500'
              : 'text-zinc-500 border-transparent hover:text-zinc-300'
          }`}
        >
          منوی خدمات ({services.length})
        </button>
        <button
          onClick={() => setActiveSection('discounts')}
          className={`flex-1 text-center py-2.5 text-xs font-bold border-b-2 transition-all ${
            activeSection === 'discounts'
              ? 'text-gold-500 border-gold-500'
              : 'text-zinc-500 border-transparent hover:text-zinc-300'
          }`}
        >
          کدهای تخفیف ({discounts.length})
        </button>
      </div>

      {/* Bookings Section */}
      {activeSection === 'bookings' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-2">
            <h4 className="text-sm font-bold text-zinc-300">لیست نوبت‌های دریافتی</h4>
            <span className="text-[10px] text-zinc-500">مجموعه نوبت‌های آنلاین مشتریان</span>
          </div>

          <div className="space-y-3">
            {bookings.map((booking) => (
              <div
                key={booking.id}
                className="bg-[#121214] border border-[#2A2A2E] rounded-2xl p-4 relative"
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h5 className="text-sm font-bold text-white">{booking.serviceName}</h5>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      مشتری: <strong>{booking.userName}</strong> ({booking.userPhone})
                    </p>
                  </div>
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      booking.status === 'confirmed'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : booking.status === 'completed'
                        ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                        : booking.status === 'cancelled'
                        ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {booking.status === 'confirmed'
                      ? 'تایید شده'
                      : booking.status === 'completed'
                      ? 'تکمیل شده'
                      : booking.status === 'cancelled'
                      ? 'لغو شده'
                      : 'در انتظار'}
                  </span>
                </div>

                <div className="text-xs text-zinc-500 space-y-1 mt-2 border-t border-[#2A2A2E] pt-2 font-mono">
                  <div>ایمیل: {booking.userEmail || 'ثبت نشده'}</div>
                  <div>
                    زمان رزرو: {booking.dateTime.split('T')[0]} ساعت {booking.dateTime.split('T')[1]?.slice(0, 5)}
                  </div>
                  {booking.notes && <div className="text-gold-500 font-bold mt-1">توضیحات مشتری: {booking.notes}</div>}
                  {booking.googleEventId && (
                    <div className="text-gold-500 text-[10px] mt-1.5 flex items-center space-x-1 space-x-reverse font-sans font-bold">
                      <Check className="w-3.5 h-3.5" />
                      <span>با تقویم گوگل هماهنگ شد</span>
                    </div>
                  )}
                </div>

                {/* Management Actions */}
                {booking.status === 'pending' && (
                  <div className="flex space-x-2 space-x-reverse mt-4 border-t border-[#2A2A2E] pt-3">
                    <button
                      onClick={() => handleUpdateBookingStatus(booking.id, 'confirmed')}
                      className="flex-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-xs py-2 rounded-xl font-bold transition flex items-center justify-center space-x-1 space-x-reverse"
                    >
                      <Check className="w-4 h-4" />
                      <span>تایید نوبت</span>
                    </button>
                    <button
                      onClick={() => handleUpdateBookingStatus(booking.id, 'cancelled')}
                      className="flex-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs py-2 rounded-xl font-bold transition flex items-center justify-center space-x-1 space-x-reverse"
                    >
                      <X className="w-4 h-4" />
                      <span>لغو نوبت</span>
                    </button>
                  </div>
                )}

                {booking.status === 'confirmed' && (
                  <div className="flex space-x-2 space-x-reverse mt-4 border-t border-[#2A2A2E] pt-3">
                    <button
                      onClick={() => handleUpdateBookingStatus(booking.id, 'completed')}
                      className="flex-1 bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/20 text-xs py-2 rounded-xl font-bold transition flex items-center justify-center space-x-1 space-x-reverse"
                    >
                      <Check className="w-4 h-4" />
                      <span>اتمام و تکمیل خدمت</span>
                    </button>
                  </div>
                )}
              </div>
            ))}

            {bookings.length === 0 && (
              <div className="text-center py-10 text-zinc-500 text-xs">نوبتی ثبت نشده است.</div>
            )}
          </div>
        </div>
      )}

      {/* Services Section */}
      {activeSection === 'services' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-2">
            <h4 className="text-sm font-bold text-zinc-300">خدمات قابل رزرو سالن</h4>
            <button
              onClick={() => {
                setServiceId('');
                setServiceNameFa('');
                setServiceDescriptionFa('');
                setServiceBasePrice(100000);
                setServiceDiscountPercent(0);
                setShowServiceModal(true);
              }}
              className="bg-gold-500 hover:bg-gold-600 text-black text-xs font-extrabold py-1.5 px-3 rounded-lg flex items-center space-x-1 space-x-reverse transition shadow-lg shadow-gold-500/10"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن خدمت</span>
            </button>
          </div>

          <div className="space-y-3">
            {services.map((service) => (
              <div
                key={service.id}
                className="bg-[#121214] border border-[#2A2A2E] rounded-2xl p-4 flex justify-between items-center"
              >
                <div>
                  <div className="flex items-center space-x-2 space-x-reverse">
                    <h5 className="text-sm font-bold text-white">{service.nameFa}</h5>
                    <span className="text-[9px] uppercase text-gold-500 font-bold bg-gold-500/10 px-1.5 py-0.5 rounded border border-gold-500/20">
                      {service.category === 'skin' ? 'پوست' : service.category === 'hair' ? 'مو' : 'ناخن'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400 mt-1">{service.descriptionFa}</p>
                  <div className="flex items-center space-x-4 space-x-reverse mt-2 text-xs font-mono text-zinc-500">
                    <div>{service.durationMin} دقیقه</div>
                    <div className="text-emerald-400 font-bold">{service.currentPrice.toLocaleString('fa-IR')} تومان</div>
                  </div>
                </div>

                <div className="flex flex-col space-y-2">
                  <button
                    onClick={() => {
                      setServiceId(service.id);
                      setServiceNameFa(service.nameFa);
                      setServiceCategory(service.category);
                      setServiceDescriptionFa(service.descriptionFa);
                      setServiceDuration(service.durationMin);
                      setServiceBasePrice(service.basePrice);
                      setServiceDiscountPercent(service.discountPercent);
                      setShowServiceModal(true);
                    }}
                    className="bg-[#1E1E22] hover:bg-[#2A2A2E] text-zinc-350 hover:text-white border border-white/5 text-xs py-1.5 px-3 rounded-lg transition"
                  >
                    ویرایش
                  </button>
                  <button
                    onClick={() => handleToggleServiceActive(service)}
                    className={`text-xs py-1.5 px-3 rounded-lg font-bold transition ${
                      service.isActive
                        ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                        : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                    }`}
                  >
                    {service.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Discounts Section */}
      {activeSection === 'discounts' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-2">
            <h4 className="text-sm font-bold text-zinc-300">کدهای تخفیف فعال</h4>
            <button
              onClick={() => {
                setDiscountCode('');
                setDiscountPercent(15);
                setDiscountDesc('');
                setShowDiscountModal(true);
              }}
              className="bg-gold-500 hover:bg-gold-600 text-black text-xs font-extrabold py-1.5 px-3 rounded-lg flex items-center space-x-1 space-x-reverse transition shadow-lg shadow-gold-500/10"
            >
              <Plus className="w-4 h-4" />
              <span>افزودن کد جدید</span>
            </button>
          </div>

          <div className="space-y-3">
            {discounts.map((discount) => (
              <div
                key={discount.id}
                className="bg-[#121214] border border-[#2A2A2E] rounded-2xl p-4 flex justify-between items-center"
              >
                <div>
                  <h5 className="text-sm font-bold text-gold-500 font-mono tracking-wider">{discount.code}</h5>
                  <p className="text-xs text-zinc-350 mt-1">{discount.descriptionFa}</p>
                  <span className="text-[10px] text-zinc-500 mt-2 block font-semibold">تخفیف: {discount.percent}٪ کل فاکتور</span>
                </div>

                <button
                  onClick={() => handleDeleteDiscount(discount.id)}
                  className="bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs py-1.5 px-3 rounded-lg transition"
                >
                  حذف کد
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add / Edit Service Modal */}
      {showServiceModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#121214] border border-[#2A2A2E] rounded-3xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto relative text-right">
            <h3 className="text-base font-bold text-white border-b border-[#2A2A2E] pb-3 mb-4">
              {serviceId ? 'ویرایش خدمت سالن' : 'افزودن خدمت جدید'}
            </h3>

            <form onSubmit={handleSaveService} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">نام خدمت (فارسی)</label>
                <input
                  type="text"
                  required
                  value={serviceNameFa}
                  onChange={(e) => setServiceNameFa(e.target.value)}
                  placeholder="مثال: پاکسازی عمیق پوست"
                  className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-gold-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">دسته‌بندی</label>
                  <select
                    value={serviceCategory}
                    onChange={(e: any) => setServiceCategory(e.target.value)}
                    className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-gold-500"
                  >
                    <option value="skin">مراقبت از پوست</option>
                    <option value="hair">آرایش مو</option>
                    <option value="nails">خدمات ناخن</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">مدت زمان (دقیقه)</label>
                  <input
                    type="number"
                    required
                    value={serviceDuration}
                    onChange={(e) => setServiceDuration(Number(e.target.value))}
                    className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-gold-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">توضیحات کوتاه</label>
                <textarea
                  required
                  value={serviceDescriptionFa}
                  onChange={(e) => setServiceDescriptionFa(e.target.value)}
                  placeholder="توضیح جزئیات خدمت برای نمایش به مشتری..."
                  rows={2}
                  className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-gold-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">قیمت پایه (تومان)</label>
                  <input
                    type="number"
                    required
                    value={serviceBasePrice}
                    onChange={(e) => setServiceBasePrice(Number(e.target.value))}
                    className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-gold-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">درصد تخفیف پیش‌فرض</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    required
                    value={serviceDiscountPercent}
                    onChange={(e) => setServiceDiscountPercent(Number(e.target.value))}
                    className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-gold-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex space-x-2 space-x-reverse pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-gold-500 hover:bg-gold-600 text-black font-extrabold py-2.5 rounded-xl text-xs transition shadow"
                >
                  ذخیره خدمت
                </button>
                <button
                  type="button"
                  onClick={() => setShowServiceModal(false)}
                  className="flex-1 bg-[#1E1E22] hover:bg-[#2A2A2E] text-zinc-300 font-bold py-2.5 rounded-xl text-xs transition border border-white/5"
                >
                  انصراف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Discount Modal */}
      {showDiscountModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-[#121214] border border-[#2A2A2E] rounded-3xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto relative text-right">
            <h3 className="text-base font-bold text-white border-b border-[#2A2A2E] pb-3 mb-4">تعریف کد تخفیف جدید</h3>

            <form onSubmit={handleSaveDiscount} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">کد تخفیف (مثال: BEAUTY)</label>
                <input
                  type="text"
                  required
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value)}
                  placeholder="EID1405"
                  className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white uppercase focus:outline-none focus:border-gold-500 font-mono tracking-wider"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">درصد تخفیف</label>
                <input
                  type="number"
                  min="5"
                  max="100"
                  required
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                  className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-gold-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">توضیحات (به مشتری)</label>
                <input
                  type="text"
                  required
                  value={discountDesc}
                  onChange={(e) => setDiscountDesc(e.target.value)}
                  placeholder="مثال: تخفیف ویژه عید سعید قربان"
                  className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-gold-500"
                />
              </div>

              <div className="flex space-x-2 space-x-reverse pt-4">
                <button
                  type="submit"
                  className="flex-1 bg-gold-500 hover:bg-gold-600 text-black font-extrabold py-2.5 rounded-xl text-xs transition shadow"
                >
                  ثبت کد تخفیف
                </button>
                <button
                  type="button"
                  onClick={() => setShowDiscountModal(false)}
                  className="flex-1 bg-[#1E1E22] hover:bg-[#2A2A2E] text-zinc-300 font-bold py-2.5 rounded-xl text-xs transition border border-white/5"
                >
                  انصراف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
