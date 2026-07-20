import React, { useState, useEffect } from 'react';
import { collection, getDocs, doc, setDoc, query, where, getDocFromServer } from 'firebase/firestore';
import { db } from './lib/firebase';
import { SalonService, Booking, PromoDiscount, Notification, UserProfile } from './types';
import TelegramSimulator from './components/TelegramSimulator';
import ClientView from './components/ClientView';
import AdminView from './components/AdminView';
import { Shield, Sparkles, Loader2 } from 'lucide-react';
import { safeStorage } from './lib/storage';

const SEED_SERVICES: SalonService[] = [
  {
    id: 'S1',
    nameFa: 'پاکسازی و فیشیال کامل پوست',
    category: 'skin',
    descriptionFa: 'شامل بخور، لایه‌برداری، تخلیه جوش‌های سرسیاه، ماساژ صورت و ماسک‌های آبرسان مغذی.',
    durationMin: 60,
    basePrice: 650000,
    currentPrice: 585000,
    discountPercent: 10,
    isActive: true,
  },
  {
    id: 'S2',
    nameFa: 'رنگ، هایلایت و دکلره تخصصی مو',
    category: 'hair',
    descriptionFa: 'استفاده از رنگ‌های اورجینال بدون آمونیاک به همراه کراتین برای شادابی و درخشندگی مو.',
    durationMin: 120,
    basePrice: 1800000,
    currentPrice: 1440000,
    discountPercent: 20,
    isActive: true,
  },
  {
    id: 'S3',
    nameFa: 'کاشت ناخن پودری و ژلیش',
    category: 'nails',
    descriptionFa: 'کاشت با مواد مرغوب ضدقارچ به همراه ژلیش با تنوع رنگی بالا و طراحی ظریف.',
    durationMin: 90,
    basePrice: 420000,
    currentPrice: 357000,
    discountPercent: 15,
    isActive: true,
  },
  {
    id: 'S4',
    nameFa: 'کوتاهی ژورنالی و ملوانی مو',
    category: 'hair',
    descriptionFa: 'کوتاهی مو بر اساس آخرین ژورنال‌های فرانسوی و متناسب با فرم هندسی صورت شما.',
    durationMin: 45,
    basePrice: 350000,
    currentPrice: 350000,
    discountPercent: 0,
    isActive: true,
  },
  {
    id: 'S5',
    nameFa: 'جوانسازی و ماساژ لیفت پوست',
    category: 'skin',
    descriptionFa: 'ماساژ دستی لیفتینگ صورت با روغن آرگان به همراه ماسک طلا جهت تحریک کلاژن‌سازی.',
    durationMin: 50,
    basePrice: 500000,
    currentPrice: 450000,
    discountPercent: 10,
    isActive: true,
  },
];

const SEED_DISCOUNTS: PromoDiscount[] = [
  { id: 'D1', code: 'ROSE2026', percent: 15, descriptionFa: 'تخفیف ویژه افتتاحیه شعبه جدید', isActive: true },
  { id: 'D2', code: 'EID1405', percent: 20, descriptionFa: 'تخفیف ویژه اعیاد و مناسبت‌ها', isActive: true },
];

export default function App() {
  const [user, setUser] = useState<{ uid: string; displayName: string; email: string } | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  
  // Data State
  const [services, setServices] = useState<SalonService[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [discounts, setDiscounts] = useState<PromoDiscount[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  
  // Admin Mode state
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authChecking, setAuthChecking] = useState(true);

  // Validate Connection to Firestore on startup
  const testConnection = async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        console.warn('Firestore Client is in offline mode.');
      }
    }
  };

  // Load cache from localStorage
  const loadCachedData = () => {
    const cachedServices = safeStorage.getItem('salon_services_cache');
    const cachedBookings = safeStorage.getItem('salon_bookings_cache');
    const cachedDiscounts = safeStorage.getItem('salon_discounts_cache');
    const cachedProfile = safeStorage.getItem('salon_user_cache');

    if (cachedServices) setServices(JSON.parse(cachedServices));
    if (cachedBookings) setBookings(JSON.parse(cachedBookings));
    if (cachedDiscounts) setDiscounts(JSON.parse(cachedDiscounts));
    if (cachedProfile) setUserProfile(JSON.parse(cachedProfile));
  };

  // Refresh or load fresh data
  const handleRefreshData = async () => {
    setLoading(true);
    try {
      if (isOffline) {
        loadCachedData();
        setLoading(false);
        return;
      }

      // 1. Fetch Services
      const servicesSnap = await getDocs(collection(db, 'services'));
      let loadedServices: SalonService[] = [];
      servicesSnap.forEach((doc) => {
        loadedServices.push(doc.data() as SalonService);
      });

      // Seed if empty
      if (loadedServices.length === 0) {
        for (const s of SEED_SERVICES) {
          await setDoc(doc(db, 'services', s.id), s);
        }
        loadedServices = SEED_SERVICES;
      }
      setServices(loadedServices);
      safeStorage.setItem('salon_services_cache', JSON.stringify(loadedServices));

      // 2. Fetch Discounts
      const discountsSnap = await getDocs(collection(db, 'discounts'));
      let loadedDiscounts: PromoDiscount[] = [];
      discountsSnap.forEach((doc) => {
        loadedDiscounts.push(doc.data() as PromoDiscount);
      });

      // Seed if empty
      if (loadedDiscounts.length === 0) {
        for (const d of SEED_DISCOUNTS) {
          await setDoc(doc(db, 'discounts', d.id), d);
        }
        loadedDiscounts = SEED_DISCOUNTS;
      }
      setDiscounts(loadedDiscounts);
      safeStorage.setItem('salon_discounts_cache', JSON.stringify(loadedDiscounts));

      // 3. Fetch Bookings (filtered by user unless admin)
      if (user) {
        const isUserAdmin = isAdminMode || userProfile?.role === 'admin';
        
        let loadedBookings: Booking[] = [];
        if (isUserAdmin) {
          // Admin sees all bookings
          const bookingsSnap = await getDocs(collection(db, 'bookings'));
          bookingsSnap.forEach((doc) => {
            loadedBookings.push(doc.data() as Booking);
          });
        } else {
          // Client only sees their own
          const q = query(collection(db, 'bookings'), where('userId', '==', user.uid));
          const bookingsSnap = await getDocs(q);
          bookingsSnap.forEach((doc) => {
            loadedBookings.push(doc.data() as Booking);
          });
        }

        // Sort by dateTime descending
        loadedBookings.sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
        setBookings(loadedBookings);
        safeStorage.setItem('salon_bookings_cache', JSON.stringify(loadedBookings));
      }

    } catch (error) {
      console.error('Error fetching fresh Firestore data, falling back to cache:', error);
      loadCachedData();
    } finally {
      setLoading(false);
    }
  };

  // Auth initialization
  useEffect(() => {
    testConnection();

    // Check if running inside real Telegram WebApp
    let tgUser: any = null;
    try {
      const tg = (window as any).Telegram?.WebApp;
      if (tg) {
        tg.ready();
        tg.expand();
        if (tg.initDataUnsafe?.user) {
          tgUser = tg.initDataUnsafe.user;
          console.log('Loaded user from Telegram WebApp:', tgUser);
        }
      }
    } catch (e) {
      console.error('Failed to initialize Telegram WebApp API:', e);
    }

    // Monitor connectivity
    const goOnline = () => {
      setIsOffline(false);
      handleNewNotification('شبکه متصل شد 📶', 'شما هم‌اکنون به اینترنت متصل هستید و داده‌ها همگام‌سازی می‌شوند.', 'system');
    };
    const goOffline = () => {
      setIsOffline(true);
      handleNewNotification('وضعیت آفلاین 🔌', 'اتصال شبکه قطع شد. داده‌ها به صورت محلی در حافظه کش ذخیره خواهند شد.', 'system');
    };

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    // Initial load from cache to feel instantaneous
    loadCachedData();

    // Load or generate local persistent guest profile
    let cachedProfile = safeStorage.getItem('salon_user_cache');
    let profile: UserProfile;
    if (cachedProfile) {
      profile = JSON.parse(cachedProfile);
      // If we got fresh details from Telegram that weren't in cache, update them
      if (tgUser && !profile.id.startsWith('tg_')) {
        profile.id = 'tg_' + tgUser.id;
        profile.name = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') || 'کاربر تلگرام';
        safeStorage.setItem('salon_user_cache', JSON.stringify(profile));
      }
    } else {
      const guestId = tgUser ? 'tg_' + tgUser.id : 'guest_' + Math.floor(100000 + Math.random() * 900000);
      const guestName = tgUser ? ([tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') || 'کاربر تلگرام') : 'کاربر گرامی';
      profile = {
        id: guestId,
        name: guestName,
        email: '',
        phone: '',
        role: 'client',
        createdAt: new Date().toISOString(),
      };
      safeStorage.setItem('salon_user_cache', JSON.stringify(profile));
    }

    setUser({
      uid: profile.id,
      displayName: profile.name,
      email: profile.email,
    });
    setUserProfile(profile);
    setAuthChecking(false);
    setLoading(false);

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Fetch data whenever user auth completes or admin mode changes
  useEffect(() => {
    if (!authChecking && user) {
      handleRefreshData();
    }
  }, [user, authChecking, isOffline, isAdminMode]);

  // Handle Notifications dispatching
  const handleNewNotification = (
    title: string,
    message: string,
    type: 'reminder' | 'discount' | 'system'
  ) => {
    const newNotif: Notification = {
      id: 'N' + Math.floor(10000 + Math.random() * 90000),
      title,
      message,
      time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
      isRead: false,
      type,
    };
    setNotifications((prev) => [...prev, newNotif]);
  };

  const handleClearNotification = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  // Determine if active user has administrative role (always true for testing & preview access)
  const canAccessAdmin = true;

  return (
    <TelegramSimulator
      notifications={notifications}
      onClearNotification={handleClearNotification}
      userName={userProfile?.name || 'کاربر گرامی'}
    >
      <div className="flex flex-col min-h-full bg-[#0A0A0B] text-[#E8E8E8] font-sans" style={{ direction: 'rtl' }}>
        
        {/* Top Navbar */}
        <div className="bg-[#121214] border-b border-[#2A2A2E] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2 space-x-reverse">
            <Sparkles className="w-5 h-5 text-gold-500 animate-pulse" />
            <span className="text-sm font-extrabold text-white">سالن زیبایی آرتمیس</span>
          </div>

          <div className="flex items-center space-x-2.5 space-x-reverse">
            <button
              onClick={() => setIsAdminMode(!isAdminMode)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 space-x-reverse border transition ${
                isAdminMode
                  ? 'bg-gold-500/10 text-gold-500 border-gold-500/20'
                  : 'bg-[#1E1E22] text-zinc-350 border-white/5 hover:bg-[#2A2A2E]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-gold-500" />
              <span>{isAdminMode ? 'منوی مشتری' : 'پنل ادمین'}</span>
            </button>
          </div>
        </div>

        {/* Loading overlay */}
        {loading && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400">
            <Loader2 className="w-10 h-10 text-gold-500 animate-spin mb-4" />
            <p className="text-xs font-medium">در حال بارگذاری داده‌های سالن زیبایی...</p>
          </div>
        )}

        {/* Main Content View */}
        {!loading && user && (
          <div className="flex-1 overflow-y-auto pb-6">
            {isAdminMode ? (
              <AdminView
                services={services}
                discounts={discounts}
                bookings={bookings}
                isOffline={isOffline}
                onRefreshData={handleRefreshData}
                onNewNotification={handleNewNotification}
              />
            ) : (
              <ClientView
                user={user}
                accessToken={null}
                services={services}
                discounts={discounts}
                bookings={bookings}
                isOffline={isOffline}
                onNewNotification={handleNewNotification}
                onRefreshData={handleRefreshData}
              />
            )}
          </div>
        )}

      </div>
    </TelegramSimulator>
  );
}
