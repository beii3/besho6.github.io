export type ProductCategory = string;

export interface CategoryMeta {
  id: string;
  label: string;
  subtitle: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  categoryLabel: string;
  price: number;
  image: string;
  gallery?: string[];
  shortSpec: string;
  description: string;
  specs: string[];
  badge?: string;
  inStock?: boolean;
  sizes?: string[];
  colors?: string[];
}

export interface PromoCoupon {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minSubtotal?: number;
  active: boolean;
  label?: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface WhyUsItem {
  id: string;
  title: string;
  description: string;
  icon: 'shield' | 'truck' | 'headset';
}

export interface TestimonialItem {
  id: string;
  name: string;
  role: string;
  quote: string;
  metric: string;
}

export interface ThemePalette {
  id: string;
  name: string;
  bg: string;
  surface: string;
  primary: string;
  secondary: string;
  accent: string;
  text: string;
}

export interface StoreConfig {
  presetId: 'bikes' | 'cctv' | 'supermarket' | 'electronics' | 'custom';
  catalogVersion?: number;
  storeName: string;
  supportPhone?: string;
  coupons?: PromoCoupon[];
  themePalette?: ThemePalette;
  heroTitle: string;
  heroDescription: string;
  heroCta: string;
  heroImage: string;
  categories: [CategoryMeta, CategoryMeta, CategoryMeta];
  products: Product[];
  whyUs: [WhyUsItem, WhyUsItem, WhyUsItem];
  testimonials: [TestimonialItem, TestimonialItem, TestimonialItem];
}

export interface CartItem {
  productId: string;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  avatarUrl?: string;
}

export type OrnamentType = 'round' | 'camera' | 'lens' | 'flash';

export interface TreeRecord {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  created_at: string;
}

export interface OrnamentRecord {
  id: string;
  tree_id: string;
  type: OrnamentType;
  pos_x: number;
  pos_y: number;
  pos_z: number;
  color: string;
  sender_name: string;
  wish?: string;
  visitor_token?: string;
  created_at: string;
}

export interface TreeVisitorBadge {
  id: string;
  userId: string;
  name: string;
  avatarUrl?: string;
  ornamentVariant: number;
  updatedAt: string;
}

export type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface StoreOrder {
  id: string;
  orderNumber: string;
  userId: string;
  userEmail: string;
  customerName: string;
  phone: string;
  address: string;
  governorate?: string;
  governorateId?: string;
  estimatedDelivery?: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  couponCode?: string;
  discountAmount?: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  threadId: string;
  senderRole: 'customer' | 'owner';
  senderName: string;
  text: string;
  imageUrl?: string;
  createdAt: string;
}

export interface SupportThread {
  threadId: string;
  customerName: string;
  customerEmail?: string;
  customerAvatar?: string;
  lastMessageAt: string;
  unreadByOwner: number;
  messages: SupportMessage[];
}

export type AppView = 'home' | 'login' | 'signup';
