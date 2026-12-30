export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  roles: string[];
  isActive?: boolean;
  createdAt?: string;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  district: string;
  area: string;
  streetAddress: string;
  isDefault: boolean;
}

export interface Category {
  id: string;
  parentId?: string;
  name: string;
  slug: string;
  groupName: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  productCount?: number;
}

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  altText: string;
  color?: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  priceOverride?: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  categoryGroup?: string;
  campaignSlug?: string;
  name: string;
  slug: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  regularPrice: number;
  salePrice?: number | null;
  status: string;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  material: string;
  careInstructions: string;
  images: ProductImage[];
  variants: ProductVariant[];
  totalStock: number;
  avgRating: number;
  reviewCount: number;
  createdAt: string;
}

export interface Campaign {
  id: string;
  slug: string;
  title: string;
  headline: string;
  subtitle: string;
  badgeLabel: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  discountPercent?: number | null;
  eligibleCategories: string[];
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface CartItem {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  variantId: string;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  imageUrl: string;
  unitPrice: number;
  regularPrice: number;
  quantity: number;
  stock: number;
  lineTotal: number;
}

export interface CartSummary {
  id: string;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  couponCode?: string;
  discountAmount: number;
  total: number;
}

export interface OrderItem {
  id: string;
  productName: string;
  productSlug: string;
  sku: string;
  size: string;
  color: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderStatusHistory {
  id: string;
  status: string;
  note: string;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  district: string;
  area: string;
  deliveryAddress: string;
  deliveryInstructions: string;
  orderNotes: string;
  internalNotes?: string;
  trackingNumber: string;
  couponCode: string;
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  transactionReference: string;
  orderStatus: string;
  items?: OrderItem[];
  statusHistory?: OrderStatusHistory[];
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  productName?: string;
  userId: string;
  userName?: string;
  rating: number;
  title: string;
  comment: string;
  isVerifiedPurchase: boolean;
  isApproved: boolean;
  createdAt: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  imageUrl: string;
  placement: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  usageLimit?: number | null;
  usedCount: number;
  isActive: boolean;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: Record<string, unknown> | null;
  ipAddress: string;
  createdAt: string;
}

export interface PublicSettings {
  announcement?: { enabled: boolean; text: string };
  brand?: { name: string; tagline: string; email: string; phone: string; address: string };
  delivery?: {
    insideDhakaCharge: number;
    outsideDhakaCharge: number;
    freeDeliveryAbove: number;
    insideDhakaEta: string;
    outsideDhakaEta: string;
  };
  payments?: {
    codEnabled: boolean;
    bkashEnabled: boolean;
    bkashNumber: string;
    nagadEnabled: boolean;
    nagadNumber: string;
  };
}
