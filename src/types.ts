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
  shortSpec: string;
  description: string;
  specs: string[];
  badge?: string;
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

export interface StoreConfig {
  presetId: 'bikes' | 'cctv' | 'supermarket' | 'electronics' | 'custom';
  storeName: string;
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

export type AppView = 'home' | 'login' | 'signup';
