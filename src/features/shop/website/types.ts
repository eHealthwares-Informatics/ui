export interface DrugClassificationView {
  code: string;
  type: string;
  name: string;
}

export interface ShopGenericDrugView {
  code: string;
  name: string;
  genericClass: string | null;
  pharmaceuticalClass: string | null;
  averagePrice?: number | null;
  brandCount?: number;
  classifications: DrugClassificationView[];
}

export interface ProductPriceListItemView {
  priceListId: string;
  organizationId: string;
  uomId: string;
  uomCode: string | null;
  unitPrice: number;
  currencyCode: string;
}

export interface WebsiteProduct {
  id: string;
  name: string;
  code: string;
  barcode: string | null;
  category: { id: string; name: string; code: string } | null;
  genericDrugCode?: string | null;
  genericDrug?: ShopGenericDrugView | null;
  genericProduct: {
    id: string;
    /** GP business code (GP-xxxxx) — checkout sends this as genericItemCode, never the concepts UUID. */
    code?: string | null;
    name: string;
    dosageForm: string | null;
    strength: string | null;
    isPrescriptionRequired: boolean;
    generalUse: string;
    therapeuticClass?: string | null;
    adultDosage?: string | null;
    pediatricDosage?: string | null;
    isControlledSubstance?: boolean;
    classifications?: DrugClassificationView[];
    pharmaceutics: {
      commonBrandName: string | null;
      commonGenericName: string | null;
      clinicalName?: string | null;
      dosage: string | null;
      indications: string | null;
      contraindications: string | null;
      mechanism?: string | null;
      drugClass?: string | null;
      /** Pharmaceutics monograph text (excipients, formulation notes). */
      pharmaceutics?: string | null;
    } | null;
  } | null;
  baseUomId: string;
  purchaseUomId?: string | null;
  saleUomId?: string | null;
  priceListItems?: ProductPriceListItemView[];
  isActive: boolean;
  createdAt: string;
  imageUrl?: string;
  smallImageUrl?: string;
  mediumImageUrl?: string;
  largeImageUrl?: string;
  unitPrice?: number | null;
  /** Approved review aggregate; 0 when the product has no reviews. */
  averageRating?: number;
  reviewCount?: number;
  /** Resolved from concepts generic products; null/undefined when unknown (frontend defaults to no-Rx). */
  isPrescriptionRequired?: boolean | null;
}

/** One pharmacy's offer for a product (see GET /website/products/:id/pharmacies). */
export interface PharmacyPriceView {
  organizationId: string;
  name: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  priceListId: string;
  priceListName?: string;
  uomId?: string | null;
  uomCode?: string | null;
  unitPrice: number;
  currencyCode: string;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown';
  stockLocations: number;
  availableQuantity: number | null;
  deliveryHours: number;
  deliveryLabel: string;
  isCurrentOrg: boolean;
}

export interface ProductPharmaciesResponse {
  productId: string;
  productName: string;
  totalPharmacies: number;
  inStockPharmacies: number;
  lowestPrice: number | null;
  highestPrice: number | null;
  averagePrice: number | null;
  rating: number | null;
  reviewCount: number;
  pharmacies: PharmacyPriceView[];
}

export interface ShopClassificationView {
  code: string;
  name: string;
  type: string;
}

export interface ShopProductDetailResponse {
  product: WebsiteProduct;
  reviews: ProductReviewView[];
  related: WebsiteProduct[];
  frequentlyBought?: WebsiteProduct[];
  genericDrug?: ShopGenericDrugView | null;
  genericProduct?: WebsiteProduct['genericProduct'];
  classifications?: Record<string, DrugClassificationView[]>;
}

export interface GenericMedicineVariant {
  id: string;
  code: string | null;
  name: string;
  genericProductCode: string | null;
  baseUomId: string;
  saleUomId: string | null;
  imageUrl: string | null;
  mediumImageUrl: string | null;
  unitPrice: number | null;
}

export interface GenericMedicineView {
  id: string;
  code: string;
  name: string;
  dosageForm: string | null;
  strength: string | null;
  generalUse: string;
  isPrescriptionRequired: boolean;
  variants: GenericMedicineVariant[];
}

export interface CategoryView {
  id: string;
  name: string;
  code: string;
  parentId: string | null;
  parent: { id: string; name: string; code: string } | null;
}

export interface HealthConcernView {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconName: string | null;
  imageUrl: string | null;
  displayOrder: number;
}

export interface PrescriptionView {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  status: 'Pending' | 'Under Review' | 'Approved' | 'Rejected' | 'Fulfilled';
  pharmacistNotes: string | null;
  files: PrescriptionFileView[];
  createdAt: string;
}

export interface PrescriptionFileView {
  id: string;
  fileUrl: string;
  mime: string;
  originalName: string;
  size: number | null;
  createdAt?: string;
}

export type PrescriptionStockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown';

/** One transcribed medication line on a prescription (`GET /website/prescriptions/:id`). */
export interface PrescriptionLineView {
  id: string;
  lineNumber: number;
  itemId: string | null;
  genericItemCode: string | null;
  genericDrugCode: string | null;
  freetextName: string | null;
  sourceType: 'item' | 'generic_product' | 'generic_drug' | 'freetext';
  name: string;
  code: string | null;
  imageUrl: string | null;
  strength: string | null;
  frequency: string | null;
  instruction: string | null;
  durationDays: number | null;
  quantity: number;
  unitPrice: number | null;
  lineTotal: number;
  notes: string | null;
  stockStatus: PrescriptionStockStatus;
  availableQuantity: number | null;
}

/** Order already created from a prescription, if any. */
export interface PrescriptionOrderRef {
  id: string;
  orderNumber: string | null;
  orderStatus: string | null;
  totalAmount: number | null;
  createdAt: string | null;
}

/** Full storefront prescription: files, pharmacist transcription and fulfilment steps. */
export interface PrescriptionDetailView {
  id: string;
  userId: string | null;
  name: string | null;
  phone: string | null;
  email: string | null;
  status: 'Pending' | 'Under Review' | 'Approved' | 'Rejected' | 'Fulfilled';
  stage: string | null;
  createdAt: string;
  updatedAt: string;
  pharmacistNotes: string | null;
  adminNotes: string | null;
  preferredPharmacyId: string | null;
  preferredPharmacyName: string | null;
  pharmacy: {
    organizationId: string;
    name: string;
    logoUrl: string | null;
    address: string | null;
    phone: string | null;
  };
  transcription: {
    pharmacistName: string | null;
    pharmacistPcn: string | null;
    prescriberName: string | null;
    facilityName: string | null;
    transcribedAt: string | null;
    verifiedAt: string | null;
  };
  steps: {
    uploadedAt: string;
    verifiedAt: string | null;
    transcribedAt: string | null;
    orderedAt: string | null;
  };
  files: PrescriptionFileView[];
  lines: PrescriptionLineView[];
  lineCount: number;
  order: PrescriptionOrderRef | null;
}

// ── Wallet ───────────────────────────────────────────────────────

export interface WalletView {
  id: string;
  balance: number;
  currency: string;
}

export interface WalletTransactionView {
  id: string;
  type: 'deposit' | 'payment' | 'refund' | 'withdrawal';
  amount: number;
  balanceAfter: number;
  reference: string;
  sourceType: string | null;
  sourceId: string | null;
  note: string | null;
  createdAt: string;
}

/** Result of `POST /website/prescriptions/:id/order`. */
export interface PrescriptionOrderResult {
  orderId: string;
  orderNumber: string | null;
  orderStatus: string | null;
  totalAmount: number | null;
}

export interface ConsultationView {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  symptoms: string | null;
  questions: string | null;
  channel: 'WhatsApp' | 'Phone' | 'Video Call';
  status: 'Pending' | 'In Progress' | 'Completed' | 'Cancelled';
  createdAt: string;
}

export interface TestimonialView {
  id: string;
  name: string;
  text: string;
  focus: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
}

export interface BlogArticleView {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  authorName: string | null;
  imageUrl: string | null;
  readingTime: number | null;
  isPublished: boolean;
  publishedAt: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  createdAt: string;
}

export interface DeliveryAreaView {
  id: string;
  state: string;
  city: string;
  deliveryFee: number;
  minOrderAmount: number;
  freeDeliveryAbove: number | null;
  estimatedDeliveryHours: number | null;
}

export interface BranchView {
  id: string;
  name: string;
  slug: string;
  address: string;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  openingHours: string | null;
  imageUrl: string | null;
}

export interface ProductReviewView {
  id: string;
  productId: string;
  name: string | null;
  rating: number;
  comment: string | null;
  imageUrls: string[] | null;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface RewardView {
  totalPoints: number;
  transactions: RewardTransactionView[];
}

export interface RewardTransactionView {
  id: string;
  points: number;
  type: 'earned' | 'redeemed' | 'expired' | 'referral_bonus';
  description: string | null;
  createdAt: string;
}

export interface HomepageData {
  featuredProducts: WebsiteProduct[];
  categories: CategoryView[];
  healthConcerns: HealthConcernView[];
  testimonials: TestimonialView[];
  articles: BlogArticleView[];
}

export interface SearchResults {
  medicines?: WebsiteProduct[];
  categories?: CategoryView[];
  articles?: BlogArticleView[];
  healthConcerns?: HealthConcernView[];
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface OrderView {
  id: string;
  orderNumber: string;
  customerId: string | null;
  paymentMethod: string;
  notes: string | null;
  orderStatus: string;
  saleId: string | null;
  createdBy: string | null;
  subtotalAmount: number;
  totalAmount: number;
  createdAt: string;
  items: OrderItemView[];
  delivery: DeliveryView | null;
}

export interface OrderItemView {
  id: string;
  itemId?: string;
  freetextName?: string;
  genericItemCode?: string;
  genericDrugCode?: string;
  quantity: number;
  unitPrice: number;
}

export interface DeliveryView {
  id: string;
  address: string;
  city: string | null;
  state: string | null;
  phone: string | null;
  shippingMethod: string | null;
  trackingNumber: string | null;
  status: string;
  notes: string | null;
}

export interface CartItem {
  productId?: string;
  name?: string;
  genericProductCode?: string;
  genericDrugCode?: string;
  unitPrice?: number;
  quantity: number;
  product?: WebsiteProduct;
  /**
   * Set when the line was added from a specific pharmacy's offer in the
   * Compare Prices flow. The price belongs to that price list, so cart
   * hydration must not overwrite it with the current storefront price.
   */
  priceListId?: string;
  uomId?: string;
  uomCode?: string | null;
  pharmacyOrganizationId?: string;
  pharmacyName?: string;
}

export interface GenericDrugView {
  id: string;
  code: string;
  name: string;
  genericClass: string | null;
  pharmaceuticalClass: string | null;
  source: string | null;
  averagePrice: number | null;
  brandCount: number;
}

export interface GenericDrugBrand {
  id: string;
  name: string;
  code: string | null;
  imageUrl: string | null;
  genericProductCode: string | null;
  unitPrice: number | null;
}

export interface GenericDrugDetail extends GenericDrugView {
  similarBrands: GenericDrugBrand[];
}

export interface GenericProductSearchResult {
  id: string;
  code: string;
  name: string;
  averagePrice: number | null;
  brandCount: number;
}

export interface WebsiteSettings {
  organizationId: string;
  websiteName: string;
  logoUrl: string;
  contactPhone: string;
  contactEmail: string;
  contactWhatsApp: string;
  contactAddress: string;
}

/**
 * Customer opt-in/out per channel (SRS 7.9). The API returns flat booleans and
 * defaults every channel to true — the storefront page is opt-OUT.
 */
export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
}
