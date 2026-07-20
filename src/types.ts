export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'client' | 'admin';
  createdAt: string;
}

export type ServiceCategory = 'skin' | 'hair' | 'nails';

export interface SalonService {
  id: string;
  nameFa: string;
  category: ServiceCategory;
  descriptionFa: string;
  durationMin: number;
  basePrice: number; // in Tomans
  currentPrice: number; // in Tomans (after discount)
  discountPercent: number; // e.g. 15 for 15%
  isActive: boolean;
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface Booking {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  userEmail: string;
  serviceId: string;
  serviceName: string;
  category: ServiceCategory;
  dateTime: string; // ISO String
  status: BookingStatus;
  pricePaid: number;
  paymentStatus: 'unpaid' | 'paid';
  paymentMethod?: string;
  googleEventId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromoDiscount {
  id: string;
  code: string;
  percent: number;
  descriptionFa: string;
  isActive: boolean;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  type: 'reminder' | 'discount' | 'system';
}
