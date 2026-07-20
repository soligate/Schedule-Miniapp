import React, { useState, useEffect } from 'react';
import { MessageSquare, Bell, Smartphone, Send, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Notification } from '../types';

interface TelegramSimulatorProps {
  children: React.ReactNode;
  notifications: Notification[];
  onClearNotification: (id: string) => void;
  userName: string;
}

export default function TelegramSimulator({
  children,
  notifications,
  onClearNotification,
  userName,
}: TelegramSimulatorProps) {
  const [activeTab, setActiveTab] = useState<'app' | 'chat'>('app');
  const [chatMessages, setChatMessages] = useState<
    { id: string; sender: 'bot' | 'user'; text: string; time: string }[]
  >([
    {
      id: '1',
      sender: 'bot',
      text: `سلام ${userName || 'کاربر گرامی'} عزیز! به ربات نوبت‌دهی سالن زیبایی آرتمیس خوش آمدید. 🌸\n\nدر اینجا می‌توانید خدمات پوست، مو و ناخن را رزرو کنید و یادآورهای نوبت خود را دریافت کنید.`,
      time: '۱۲:۳۰',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [showNotificationPopup, setShowNotificationPopup] = useState<Notification | null>(null);

  // Monitor new notifications to show as temporary floating push notification alerts
  useEffect(() => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length > 0) {
      const latest = unread[unread.length - 1];
      setShowNotificationPopup(latest);

      // Also append to the simulated Telegram chat history!
      setChatMessages((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          sender: 'bot',
          text: `🔔 **${latest.title}**\n\n${latest.message}`,
          time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);

      const timer = setTimeout(() => {
        setShowNotificationPopup(null);
        onClearNotification(latest.id);
      }, 6000);

      return () => clearTimeout(timer);
    }
  }, [notifications]);

  const handleSendMessage = () => {
    if (!inputText.trim()) return;
    const userMsg = inputText;
    const timeStr = new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });

    setChatMessages((prev) => [
      ...prev,
      { id: String(Date.now()), sender: 'user', text: userMsg, time: timeStr },
    ]);
    setInputText('');

    // Trigger auto-bot response in Farsi
    setTimeout(() => {
      let botResponse = 'درخواست شما دریافت شد. سیستم نوبت‌دهی به صورت خودکار تغییرات را برای شما ارسال خواهد کرد. 🌸';
      if (userMsg.includes('سلام')) {
        botResponse = `سلام ${userName || 'کاربر گرامی'}! چطور می‌توانم کمکتان کنم؟ برای رزرو نوبت لطفاً از دکمه «برنامه نوبت‌دهی» استفاده کنید.`;
      } else if (userMsg.includes('قیمت') || userMsg.includes('تخفیف')) {
        botResponse = 'لیست خدمات و تخفیف‌های ویژه در داخل مینی‌اپ در بخش «لیست خدمات و تخفیف‌ها» در دسترس است!';
      } else if (userMsg.includes('پشتیبانی') || userMsg.includes('ادمین')) {
        botResponse = 'مدیر سالن به زودی با شما تماس خواهد گرفت. شماره تماس شما در سیستم ثبت شده است.';
      }

      setChatMessages((prev) => [
        ...prev,
        {
          id: String(Date.now() + 1),
          sender: 'bot',
          text: botResponse,
          time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }, 1000);
  };

  return (
    <div id="telegram-simulator-root" className="min-h-screen bg-neutral-900 text-neutral-100 font-sans flex flex-col items-center justify-center p-0 md:p-4">
      {/* Phone frame container */}
      <div className="w-full max-w-md bg-zinc-950 md:rounded-3xl md:shadow-2xl overflow-hidden border border-zinc-800 flex flex-col h-screen md:h-[840px] relative">
        
        {/* Phone Notch/Header Status Bar (Simulated) */}
        <div className="bg-zinc-900 px-6 py-2 flex justify-between items-center text-xs text-zinc-400 font-mono select-none">
          <span>۱۲:۳۰</span>
          <div className="flex items-center space-x-1.5 space-x-reverse">
            <Smartphone className="w-3.5 h-3.5 text-zinc-500" />
            <span className="text-[10px] bg-sky-500/20 text-sky-400 px-1 py-0.5 rounded">LTE</span>
            <div className="w-4 h-2.5 border border-zinc-500 rounded-sm p-0.5 flex items-center">
              <div className="w-full h-full bg-zinc-400 rounded-2xs"></div>
            </div>
          </div>
        </div>

        {/* Telegram Header */}
        <div className="bg-[#24303f] px-4 py-3 flex items-center justify-between shadow-md text-right dir-rtl">
          <div className="flex items-center space-x-3 space-x-reverse">
            <div className="w-10 h-10 rounded-full bg-sky-500 flex items-center justify-center font-bold text-white shadow-inner">
              💅
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">ربات سالن زیبایی آرتمیس (Artemis Salon)</h2>
              <p className="text-xs text-sky-300">bot@</p>
            </div>
          </div>
          
          <div className="flex space-x-2 space-x-reverse">
            <button
              onClick={() => setActiveTab('app')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                activeTab === 'app'
                  ? 'bg-sky-500 text-white shadow'
                  : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              برنامه نوبت‌دهی
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center space-x-1 space-x-reverse ${
                activeTab === 'chat'
                  ? 'bg-sky-500 text-white shadow'
                  : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>گفتگو</span>
              {notifications.filter((n) => !n.isRead).length > 0 && (
                <span className="w-2 h-2 bg-rose-500 rounded-full"></span>
              )}
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-hidden relative bg-neutral-950">
          {activeTab === 'app' ? (
            <div className="w-full h-full overflow-y-auto">
              {children}
            </div>
          ) : (
            /* Chat room layout with simulated bot messages */
            <div className="w-full h-full flex flex-col bg-[#182533] text-right" style={{ direction: 'rtl' }}>
              {/* Chat Message History */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 flex flex-col">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`max-w-[80%] rounded-2xl p-3 text-sm shadow-sm flex flex-col ${
                      msg.sender === 'bot'
                        ? 'bg-[#202b36] text-white self-start rounded-tr-none border border-zinc-800/50'
                        : 'bg-[#2b5278] text-white self-end rounded-tl-none'
                    }`}
                  >
                    <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>
                    <span className="text-[10px] text-zinc-400 mt-1 self-end">{msg.time}</span>
                  </div>
                ))}
              </div>

              {/* Chat Input */}
              <div className="p-3 bg-[#24303f] flex items-center space-x-2 space-x-reverse border-t border-zinc-800">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="پیامی بنویسید..."
                  className="flex-1 bg-[#182533] border border-zinc-700 rounded-full px-4 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500 text-right"
                />
                <button
                  onClick={handleSendMessage}
                  className="p-2 bg-sky-500 hover:bg-sky-600 rounded-full text-white transition shadow"
                >
                  <Send className="w-4 h-4 transform rotate-180" />
                </button>
              </div>
            </div>
          )}

          {/* Floating Simulated Push Notification Popup */}
          {showNotificationPopup && (
            <div
              className="absolute top-4 left-4 right-4 bg-zinc-900 border border-zinc-700/80 rounded-2xl p-4 shadow-2xl flex items-start space-x-3 space-x-reverse text-right z-50 animate-slide-down"
              style={{ direction: 'rtl' }}
            >
              <div className="p-2 bg-sky-500/10 text-sky-400 rounded-xl">
                <Bell className="w-5 h-5 animate-bounce" />
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-center mb-1">
                  <h4 className="text-xs font-bold text-sky-400">پیام جدید از ربات سالن</h4>
                  <span className="text-[9px] text-zinc-500">الان</span>
                </div>
                <h5 className="text-sm font-semibold text-white mb-0.5">{showNotificationPopup.title}</h5>
                <p className="text-xs text-zinc-300 leading-relaxed">{showNotificationPopup.message}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
