import React, { useState, useEffect } from 'react';
import { Calendar, User, ShoppingBag, Percent, Tag, RefreshCw, AlertTriangle, CheckCircle, CreditCard, ChevronRight, HelpCircle, History, Clock } from 'lucide-react';
import { SalonService, Booking, PromoDiscount, ServiceCategory } from '../types';
import { db } from '../lib/firebase';
import { collection, addDoc, getDocs, doc, setDoc, query, where, serverTimestamp } from 'firebase/firestore';
import { createGoogleCalendarEvent, createGoogleContact } from '../lib/googleApi';
import { safeStorage } from '../lib/storage';

interface ClientViewProps {
  user: any;
  accessToken: string | null;
  services: SalonService[];
  discounts: PromoDiscount[];
  bookings: Booking[];
  isOffline: boolean;
  onNewNotification: (title: string, message: string, type: 'reminder' | 'discount' | 'system') => void;
  onRefreshData: () => Promise<void>;
}

export default function ClientView({
  user,
  accessToken,
  services,
  discounts,
  bookings,
  isOffline,
  onNewNotification,
  onRefreshData,
}: ClientViewProps) {
  const [activeCategory, setActiveCategory] = useState<ServiceCategory | 'all'>('all');
  const [selectedService, setSelectedService] = useState<SalonService | null>(null);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('10:00');
  const [bookingNotes, setBookingNotes] = useState('');
  
  // Client contact info (can edit, pre-filled from user auth)
  const [clientName, setClientName] = useState(user?.displayName || '');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState(user?.email || '');
  
  // Promo code entry
  const [promoCode, setPromoCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<PromoDiscount | null>(null);
  const [promoError, setPromoError] = useState('');

  // Payment Screen Simulation state
  const [paymentStep, setPaymentStep] = useState<'none' | 'details' | 'processing' | 'success'>('none');
  const [cardNumber, setCardNumber] = useState('');
  const [cvv2, setCvv2] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('');
  const [expiryYear, setExpiryYear] = useState('');
  const [dynamicPin, setDynamicPin] = useState('');
  const [isPinSent, setIsPinSent] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  // Pre-fill phone if we have previously stored user phone
  useEffect(() => {
    if (bookings.length > 0) {
      const lastBooking = bookings[bookings.length - 1];
      if (lastBooking.userPhone && !clientPhone) {
        setClientPhone(lastBooking.userPhone);
      }
      if (lastBooking.userName && !clientName) {
        setClientName(lastBooking.userName);
      }
    }
  }, [bookings]);

  // Filter services
  const filteredServices = services.filter(
    (s) => (activeCategory === 'all' || s.category === activeCategory) && s.isActive
  );

  // Apply promo discount
  const handleApplyPromo = () => {
    setPromoError('');
    if (!promoCode.trim()) return;

    const codeUpper = promoCode.trim().toUpperCase();
    const found = discounts.find((d) => d.code.toUpperCase() === codeUpper && d.isActive);

    if (found) {
      setAppliedDiscount(found);
      onNewNotification(
        'کد تخفیف اعمال شد 🎉',
        `کد تخفیف ${found.code} با موفقیت اعمال شد و ${found.percent}٪ تخفیف به مبلغ کل اضافه گردید.`,
        'discount'
      );
    } else {
      setPromoError('کد تخفیف وارد شده نامعتبر یا منقضی شده است.');
      setAppliedDiscount(null);
    }
  };

  // Calculate final price based on base or current service price and applied promo
  const getPayablePrice = (service: SalonService) => {
    let price = service.currentPrice;
    if (appliedDiscount) {
      price = Math.round(price * (1 - appliedDiscount.percent / 100));
    }
    return price;
  };

  // Format currency
  const formatToman = (amount: number) => {
    return amount.toLocaleString('fa-IR') + ' تومان';
  };

  // Request fake dynamic PIN
  const handleRequestPin = () => {
    setIsPinSent(true);
    setTimeout(() => {
      const fakePin = Math.floor(100000 + Math.random() * 900000);
      onNewNotification(
        'رمز پویای تلگرام 🔐',
        `رمز دوم پویای شما جهت پرداخت تراکنش سالن زیبایی: ${fakePin} (اعتبار: ۱۲۰ ثانیه)`,
        'system'
      );
    }, 800);
  };

  // Submit appointment booking
  const handleConfirmPaymentAndBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardNumber || !cvv2 || !expiryMonth || !expiryYear || !dynamicPin) {
      setPaymentError('لطفاً تمامی فیلدهای پرداخت را پر کنید.');
      return;
    }

    setPaymentError('');
    setPaymentStep('processing');

    // Simulate online processing
    setTimeout(async () => {
      try {
        if (!selectedService) return;

        const bookingId = 'B' + Math.floor(100000 + Math.random() * 900000);
        const finalPrice = getPayablePrice(selectedService);
        const bookingDateTimeStr = `${bookingDate}T${bookingTime}:00`;

        // Create booking payload
        const newBooking: Omit<Booking, 'id'> = {
          userId: user?.uid || 'anonymous',
          userName: clientName || user?.displayName || 'مشتری عزیز',
          userPhone: clientPhone || '۰۹۱۲۳۴۵۶۷۸۹',
          userEmail: clientEmail || user?.email || '',
          serviceId: selectedService.id,
          serviceName: selectedService.nameFa,
          category: selectedService.category,
          dateTime: bookingDateTimeStr,
          status: 'pending',
          pricePaid: finalPrice,
          paymentStatus: 'paid',
          paymentMethod: 'درگاه آنلاین شتاب',
          notes: bookingNotes,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        let googleEventId = '';

        // 1. If we have a Google Workspace token, sync to Google Calendar and Contacts!
        if (accessToken) {
          // Add to Google Calendar
          const calId = await createGoogleCalendarEvent(accessToken, {
            serviceName: selectedService.nameFa,
            userName: clientName,
            userPhone: clientPhone,
            dateTime: bookingDateTimeStr,
            durationMin: selectedService.durationMin,
            notes: bookingNotes,
          });
          if (calId) {
            googleEventId = calId;
          }

          // Add/Sync customer contact
          await createGoogleContact(accessToken, {
            name: clientName,
            phone: clientPhone,
            email: clientEmail,
          });
        }

        // Add Google Event ID if created
        const bookingDataToSave = {
          ...newBooking,
          googleEventId,
        };

        // 2. Save to Firestore database if online
        if (!isOffline) {
          const docRef = doc(db, 'bookings', bookingId);
          await setDoc(docRef, bookingDataToSave);
        } else {
          // If offline, save into localStorage local cache queue
          const cachedBookingsRaw = safeStorage.getItem('salon_bookings_cache');
          const currentCached: Booking[] = cachedBookingsRaw ? JSON.parse(cachedBookingsRaw) : [];
          currentCached.unshift({ id: bookingId, ...bookingDataToSave });
          safeStorage.setItem('salon_bookings_cache', JSON.stringify(currentCached));
        }

        setPaymentStep('success');
        onNewNotification(
          'نوبت شما با موفقیت رزرو شد! 🎉',
          `نوبت شما برای ${selectedService.nameFa} در تاریخ ${bookingDate} ساعت ${bookingTime} ثبت و پرداخت شد. پیام تایید ارسال گردید.`,
          'reminder'
        );

        // Schedule an automated reminder in 10 seconds for user experience demonstration
        setTimeout(() => {
          onNewNotification(
            'یادآوری نوبت سالن زیبایی 🌸',
            `یادآور: شما نوبتِ ${selectedService.nameFa} در تاریخ ${bookingDate} ساعت ${bookingTime} دارید. منتظر حضور گرمتان هستیم!`,
            'reminder'
          );
        }, 12000);

        // Reset state & refresh data
        setTimeout(async () => {
          setPaymentStep('none');
          setSelectedService(null);
          setBookingNotes('');
          setPromoCode('');
          setAppliedDiscount(null);
          await onRefreshData();
        }, 3000);

      } catch (err: any) {
        console.error(err);
        setPaymentError('خطا در ثبت نوبت. لطفاً مجدداً تلاش کنید.');
        setPaymentStep('details');
      }
    }, 2000);
  };

  // Start booking initialization (from service list or rebook)
  const startBooking = (service: SalonService) => {
    setSelectedService(service);
    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setBookingDate(tomorrow.toISOString().split('T')[0]);
    setBookingTime('10:00');
    setPaymentStep('none');
    setAppliedDiscount(null);
    setPromoCode('');
  };

  return (
    <div className="p-4 dir-rtl text-right text-zinc-100" style={{ direction: 'rtl' }}>
      
      {/* Offline Status indicator */}
      {isOffline && (
        <div className="bg-amber-500/20 text-amber-300 border border-amber-500/30 p-3 rounded-xl mb-4 flex items-center space-x-2 space-x-reverse text-xs leading-relaxed">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 animate-pulse" />
          <span>در حال حاضر آفلاین هستید. اطلاعات نوبت شما ذخیره شده و پس از برقراری مجدد اینترنت همگام‌سازی خواهد شد.</span>
        </div>
      )}

      {/* Hero Banner with discounts */}
      <div className="relative rounded-2xl overflow-hidden mb-6 p-5 bg-gradient-to-l from-gold-700/20 to-[#121214] border border-gold-500/30">
        <div className="absolute top-2 left-2 bg-gold-500 text-black font-mono text-[10px] px-2.5 py-0.5 rounded-full uppercase tracking-wider font-extrabold">
          ویژه امروز
        </div>
        <h3 className="text-lg font-extrabold text-white mb-1">تخفیف‌های شگفت‌انگیز فصل 🌸</h3>
        <p className="text-xs text-zinc-300 mb-4 max-w-[85%] leading-relaxed">
          تا ۲۰٪ تخفیف ویژه بر روی خدمات مراقبت از پوست و آرایش تخصصی مو! نوبت خود را آنلاین ثبت کنید و تخفیف بگیرید.
        </p>
        <div className="flex space-x-3 space-x-reverse overflow-x-auto pb-1 scrollbar-none">
          {discounts.map((d) => (
            <div key={d.id} className="bg-[#1E1E22]/60 backdrop-blur-md rounded-xl p-2.5 min-w-[130px] border border-white/5 flex flex-col">
              <span className="text-[10px] text-zinc-400">کد معرف:</span>
              <span className="text-sm font-bold text-gold-400 font-mono tracking-wider">{d.code}</span>
              <span className="text-xs font-semibold text-white mt-1">{d.percent}٪ تخفیف کل</span>
            </div>
          ))}
        </div>
      </div>

      {/* Categories Tabs */}
      <div className="flex space-x-2 space-x-reverse mb-5 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setActiveCategory('all')}
          className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
            activeCategory === 'all'
              ? 'bg-gold-500 text-black shadow-lg shadow-gold-500/10'
              : 'bg-[#1E1E22] text-zinc-400 hover:bg-[#2A2A2E]'
          }`}
        >
          همه خدمات
        </button>
        <button
          onClick={() => setActiveCategory('skin')}
          className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
            activeCategory === 'skin'
              ? 'bg-gold-500 text-black shadow-lg shadow-gold-500/10'
              : 'bg-[#1E1E22] text-zinc-400 hover:bg-[#2A2A2E]'
          }`}
        >
          💆‍♀️ مراقبت پوست
        </button>
        <button
          onClick={() => setActiveCategory('hair')}
          className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
            activeCategory === 'hair'
              ? 'bg-gold-500 text-black shadow-lg shadow-gold-500/10'
              : 'bg-[#1E1E22] text-zinc-400 hover:bg-[#2A2A2E]'
          }`}
        >
          💇‍♀️ آرایش مو
        </button>
        <button
          onClick={() => setActiveCategory('nails')}
          className={`px-4 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
            activeCategory === 'nails'
              ? 'bg-gold-500 text-black shadow-lg shadow-gold-500/10'
              : 'bg-[#1E1E22] text-zinc-400 hover:bg-[#2A2A2E]'
          }`}
        >
          💅 خدمات ناخن
        </button>
      </div>

      {/* Services Grid */}
      <div className="mb-8">
        <h3 className="text-base font-bold text-zinc-200 mb-4 flex items-center space-x-2 space-x-reverse">
          <ShoppingBag className="w-5 h-5 text-gold-500" />
          <span>منوی خدمات سالن زیبایی آرتمیس</span>
        </h3>
        
        <div className="space-y-3">
          {filteredServices.map((service) => (
            <div
              key={service.id}
              className="bg-[#121214] hover:bg-[#1E1E22] border border-[#2A2A2E] hover:border-gold-500/30 rounded-2xl p-4 transition-all duration-300 flex justify-between items-center relative group overflow-hidden"
            >
              {service.discountPercent > 0 && (
                <div className="absolute top-0 right-0 bg-gold-500 text-black text-[10px] font-bold px-2 py-0.5 rounded-bl-xl">
                  {service.discountPercent}٪ تخفیف
                </div>
              )}
              
              <div className="flex-1 pl-4">
                <span className="text-[10px] uppercase tracking-wider text-gold-500 font-bold">
                  {service.category === 'skin' ? 'پوست' : service.category === 'hair' ? 'مو' : 'ناخن'}
                </span>
                <h4 className="text-sm font-bold text-white mt-0.5">{service.nameFa}</h4>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed max-w-[90%]">{service.descriptionFa}</p>
                
                <div className="flex items-center space-x-4 space-x-reverse mt-3">
                  <span className="text-xs text-zinc-400 flex items-center space-x-1 space-x-reverse">
                    <Clock className="w-3.5 h-3.5 text-zinc-500" />
                    <span>{service.durationMin} دقیقه</span>
                  </span>
                  
                  <div className="flex items-center space-x-2 space-x-reverse">
                    {service.discountPercent > 0 && (
                      <span className="text-xs text-zinc-500 line-through">
                        {formatToman(service.basePrice)}
                      </span>
                    )}
                    <span className="text-xs font-extrabold text-emerald-400">
                      {formatToman(service.currentPrice)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => startBooking(service)}
                className="bg-gold-500 hover:bg-gold-600 text-black text-xs font-extrabold px-4 py-2.5 rounded-xl shadow transition duration-200 self-center"
              >
                رزرو نوبت
              </button>
            </div>
          ))}
          
          {filteredServices.length === 0 && (
            <div className="text-center py-8 text-zinc-500 text-xs">خدماتی در این دسته یافت نشد.</div>
          )}
        </div>
      </div>

      {/* Booking Modal / Flow */}
      {selectedService && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-[#121214] border border-[#2A2A2E] rounded-3xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto relative text-right">
            
            {paymentStep === 'none' && (
              <>
                <div className="flex justify-between items-center border-b border-[#2A2A2E] pb-4 mb-4">
                  <h3 className="text-base font-bold text-white flex items-center space-x-2 space-x-reverse">
                    <Calendar className="w-5 h-5 text-gold-500" />
                    <span>تنظیمات نوبت و اطلاعات تماس</span>
                  </h3>
                  <button
                    onClick={() => setSelectedService(null)}
                    className="text-zinc-400 hover:text-white text-xs bg-[#1E1E22] px-2.5 py-1.5 rounded-lg border border-white/5"
                  >
                    انصراف
                  </button>
                </div>

                <div className="mb-4 bg-[#0A0A0B] p-3.5 rounded-xl border border-gold-500/10">
                  <span className="text-[10px] text-gold-500 font-bold">خدمت انتخاب شده:</span>
                  <h4 className="text-sm font-bold text-white mt-0.5">{selectedService.nameFa}</h4>
                  <div className="flex justify-between items-center mt-2 text-xs">
                    <span className="text-zinc-400">مدت زمان: {selectedService.durationMin} دقیقه</span>
                    <span className="text-emerald-400 font-extrabold">مبلغ پایه: {formatToman(selectedService.currentPrice)}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">نام و نام خانوادگی مشتری</label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="مثال: مریم کریمی"
                      className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2.5 text-sm text-white placeholder-zinc-650 focus:outline-none focus:border-gold-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">شماره تلفن همراه</label>
                    <input
                      type="text"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                      className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2.5 text-sm text-white placeholder-zinc-650 focus:outline-none focus:border-gold-500 text-left font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">آدرس ایمیل</label>
                    <input
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2.5 text-sm text-white placeholder-zinc-650 focus:outline-none focus:border-gold-500 text-left font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1.5">تاریخ نوبت</label>
                      <input
                        type="date"
                        value={bookingDate}
                        onChange={(e) => setBookingDate(e.target.value)}
                        className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-gold-500 text-center font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1.5">ساعت نوبت</label>
                      <select
                        value={bookingTime}
                        onChange={(e) => setBookingTime(e.target.value)}
                        className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-gold-500 text-center font-mono"
                      >
                        <option value="10:00">۱۰:۰۰</option>
                        <option value="11:00">۱۱:۰۰</option>
                        <option value="12:00">۱۲:۰۰</option>
                        <option value="13:00">۱۳:۰۰</option>
                        <option value="15:00">۱۵:۰۰</option>
                        <option value="16:00">۱۶:۰۰</option>
                        <option value="17:00">۱۷:۰۰</option>
                        <option value="18:00">۱۸:۰۰</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">توضیحات یا یادداشت خاص</label>
                    <textarea
                      value={bookingNotes}
                      onChange={(e) => setBookingNotes(e.target.value)}
                      placeholder="مثال: نوع آبرسان پوست حساس، یا آرایش موی خاص..."
                      rows={2}
                      className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2.5 text-sm text-white placeholder-zinc-650 focus:outline-none focus:border-gold-500"
                    />
                  </div>

                  {/* Promo Section */}
                  <div className="border-t border-[#2A2A2E] pt-4 mt-2">
                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">کد تخفیف (در صورت وجود)</label>
                    <div className="flex space-x-2 space-x-reverse">
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value)}
                        placeholder="ROSE2026"
                        className="flex-1 bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2 text-sm text-white placeholder-zinc-700 uppercase focus:outline-none focus:border-gold-500 font-mono tracking-wider"
                      />
                      <button
                        onClick={handleApplyPromo}
                        className="bg-[#1E1E22] hover:bg-[#2A2A2E] text-zinc-200 px-4 py-2 rounded-xl text-xs font-bold transition border border-white/5"
                      >
                        اعمال
                      </button>
                    </div>
                    {promoError && <p className="text-[10px] text-gold-500 mt-1">{promoError}</p>}
                    {appliedDiscount && (
                      <p className="text-[10px] text-emerald-400 mt-1">
                        تخفیف شگفت‌انگیز {appliedDiscount.percent}٪ با کد {appliedDiscount.code} فعال شد!
                      </p>
                    )}
                  </div>

                  {/* Summary Price and proceed */}
                  <div className="bg-[#0A0A0B] p-4 rounded-2xl border border-gold-500/10 flex justify-between items-center mt-6">
                    <div className="flex flex-col">
                      <span className="text-[10px] text-zinc-400">مبلغ نهایی قابل پرداخت:</span>
                      <span className="text-base font-extrabold text-emerald-400 mt-0.5">
                        {formatToman(getPayablePrice(selectedService))}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        if (!clientName || !clientPhone) {
                          alert('لطفاً نام و شماره همراه خود را وارد کنید.');
                          return;
                        }
                        setPaymentStep('details');
                      }}
                      className="bg-gold-500 hover:bg-gold-600 text-black text-xs font-extrabold px-6 py-3 rounded-xl shadow-lg transition"
                    >
                      پرداخت و ثبت نهایی
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Simulated Payment Gateway Screen (Shaparak styling) */}
            {paymentStep !== 'none' && (
              <div className="text-right">
                <div className="flex justify-between items-center border-b border-[#2A2A2E] pb-4 mb-4">
                  <h3 className="text-base font-bold text-white flex items-center space-x-2 space-x-reverse">
                    <CreditCard className="w-5 h-5 text-emerald-400" />
                    <span>درگاه پرداخت اینترنتی به پرداخت ملت</span>
                  </h3>
                  {paymentStep === 'details' && (
                    <button
                      onClick={() => setPaymentStep('none')}
                      className="text-zinc-400 hover:text-white text-xs bg-[#1E1E22] px-2.5 py-1.5 rounded-lg border border-white/5"
                    >
                      بازگشت
                    </button>
                  )}
                </div>

                {paymentStep === 'details' && (
                  <form onSubmit={handleConfirmPaymentAndBook} className="space-y-4">
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 mb-4 text-xs leading-relaxed text-emerald-300">
                      پذیرنده: <strong>سالن زیبایی آرتمیس و خدمات تخصصی زیبایی</strong> <br />
                      مبلغ تراکنش: <strong>{formatToman(getPayablePrice(selectedService))}</strong>
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">شماره کارت ۱۶ رقمی</label>
                      <input
                        type="text"
                        maxLength={16}
                        placeholder="۶۰۳۷۹۹۱۸۱۲۳۴۵۶۷۸"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2.5 text-sm text-center font-mono text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-zinc-400 mb-1">کد CVV2</label>
                        <input
                          type="password"
                          maxLength={4}
                          placeholder="۱۲۳"
                          value={cvv2}
                          onChange={(e) => setCvv2(e.target.value)}
                          className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2.5 text-sm text-center font-mono text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1 text-center">ماه</label>
                          <input
                            type="text"
                            maxLength={2}
                            placeholder="۰۸"
                            value={expiryMonth}
                            onChange={(e) => setExpiryMonth(e.target.value)}
                            className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-2 py-2.5 text-xs text-center font-mono text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-zinc-400 mb-1 text-center">سال</label>
                          <input
                            type="text"
                            maxLength={2}
                            placeholder="۰۶"
                            value={expiryYear}
                            onChange={(e) => setExpiryYear(e.target.value)}
                            className="w-full bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-2 py-2.5 text-xs text-center font-mono text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-zinc-400 mb-1">رمز دوم پویا</label>
                      <div className="flex space-x-2 space-x-reverse">
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="رمز دریافت شده"
                          value={dynamicPin}
                          onChange={(e) => setDynamicPin(e.target.value)}
                          className="flex-1 bg-[#0A0A0B] border border-[#2A2A2E] rounded-xl px-4 py-2.5 text-sm text-center font-mono text-white focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={handleRequestPin}
                          className="bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 px-3.5 py-2.5 rounded-xl text-xs font-bold transition border border-emerald-500/30"
                        >
                          {isPinSent ? 'ارسال مجدد' : 'دریافت رمز پویا'}
                        </button>
                      </div>
                    </div>

                    {paymentError && <p className="text-xs text-gold-500 text-center">{paymentError}</p>}

                    <button
                      type="submit"
                      className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 rounded-xl mt-4 shadow-lg transition"
                    >
                      پرداخت و تکمیل رزرو نوبت
                    </button>
                  </form>
                )}

                {paymentStep === 'processing' && (
                  <div className="py-12 flex flex-col items-center justify-center">
                    <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                    <h4 className="text-sm font-bold text-white">در حال پردازش تراکنش شتاب...</h4>
                    <p className="text-xs text-zinc-500 mt-1">لطفاً از دکمه بازگشت یا بستن مرورگر خودداری کنید.</p>
                  </div>
                )}

                {paymentStep === 'success' && (
                  <div className="py-12 flex flex-col items-center justify-center text-center">
                    <div className="w-14 h-14 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mb-4 border border-emerald-500/30">
                      <CheckCircle className="w-8 h-8" />
                    </div>
                    <h4 className="text-base font-extrabold text-emerald-400">پرداخت با موفقیت انجام شد!</h4>
                    <p className="text-xs text-zinc-300 mt-2 max-w-[80%] leading-relaxed">
                      تراکنش شتاب تایید شد. نوبت شما برای {selectedService.nameFa} در تقویم رزرو گردید.
                    </p>
                    <p className="text-[10px] text-zinc-500 mt-1">کد رهگیری: {Math.floor(1000000000 + Math.random() * 9000000000)}</p>
                  </div>
                )}

              </div>
            )}

          </div>
        </div>
      )}

      {/* Booking History & Profile Section */}
      <div className="mb-6">
        <h3 className="text-base font-bold text-zinc-200 mb-4 flex items-center space-x-2 space-x-reverse">
          <History className="w-5 h-5 text-gold-500" />
          <span>سوابق رزرو و نوبت‌های شما</span>
        </h3>

        <div className="space-y-3.5">
          {bookings.map((booking) => (
            <div
              key={booking.id}
              className="bg-[#121214] border border-[#2A2A2E] hover:border-gold-500/20 rounded-2xl p-4 flex justify-between items-center text-right relative transition-all duration-200"
            >
              <div className="flex-1">
                <div className="flex items-center space-x-2 space-x-reverse">
                  <span className="text-xs font-bold text-white">{booking.serviceName}</span>
                  <span
                    className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      booking.status === 'confirmed'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : booking.status === 'cancelled'
                        ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                        : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {booking.status === 'confirmed' ? 'تایید شده' : booking.status === 'cancelled' ? 'لغو شده' : 'در انتظار'}
                  </span>
                  
                  {booking.paymentStatus === 'paid' && (
                    <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                      پرداخت شده
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 mt-2.5 text-[11px] text-zinc-400">
                  <div>
                    <span className="text-zinc-500">تاریخ:</span> <span className="font-mono">{booking.dateTime.split('T')[0]}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">ساعت:</span> <span className="font-mono">{booking.dateTime.split('T')[1]?.slice(0, 5)}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500">مبلغ پرداختی:</span> <span className="text-emerald-400">{formatToman(booking.pricePaid)}</span>
                  </div>
                  {booking.googleEventId && (
                    <div className="col-span-2 text-gold-500 text-[10px] flex items-center space-x-1 space-x-reverse mt-1 font-bold">
                      <span className="w-1.5 h-1.5 bg-gold-500 rounded-full animate-pulse"></span>
                      <span>هماهنگ شده با تقویم گوگل شما</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Rebook capability */}
              <div className="flex flex-col space-y-2">
                <button
                  onClick={() => {
                    const originalService = services.find((s) => s.id === booking.serviceId);
                    if (originalService) {
                      startBooking(originalService);
                    } else {
                      // Fallback if service details not matching perfectly
                      alert('خدمت مورد نظر یافت نشد.');
                    }
                  }}
                  className="bg-[#1E1E22] hover:bg-[#2A2A2E] text-zinc-200 text-xs font-semibold py-2 px-3.5 rounded-xl transition flex items-center space-x-1 space-x-reverse border border-white/5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-gold-500" />
                  <span>رزرو مجدد</span>
                </button>
              </div>
            </div>
          ))}

          {bookings.length === 0 && (
            <div className="bg-[#121214]/50 border border-[#2A2A2E] border-dashed rounded-2xl p-8 text-center text-zinc-500 text-xs">
              شما هنوز نوبتی در سیستم ثبت نکرده‌اید. همین حالا اولین نوبت خود را رزرو کنید!
            </div>
          )}
        </div>
      </div>

      {/* Manual reminder tester for Demonstration */}
      <div className="bg-[#121214] border border-[#2A2A2E] rounded-2xl p-4 text-center mt-6">
        <h4 className="text-xs font-bold text-zinc-350 mb-1.5">آزمایش یادآور و اعلان هوشمند</h4>
        <p className="text-[10px] text-zinc-500 mb-3 leading-relaxed">
          برای شبیه‌سازی دریافت اعلان یادآوری و ارسال پیام خودکار ربات روی گوشی خود کلیک کنید:
        </p>
        <button
          onClick={() => {
            onNewNotification(
              '🔔 یادآور نوبت سالن زیبایی آرتمیس',
              'یادآور: نوبت پاکسازی تخصصی پوست شما برای ۳۰ دقیقه دیگر تنظیم شده است. لطفاً حضور داشته باشید. 🌸',
              'reminder'
            );
          }}
          className="bg-gold-500/10 hover:bg-gold-500/15 text-gold-500 border border-gold-500/20 text-xs font-extrabold px-4 py-2 rounded-xl transition"
        >
          تست سیستم یادآور نوبت
        </button>
      </div>

    </div>
  );
}
