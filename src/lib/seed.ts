import type { Coupon, DeliveryZone, MenuItem, Review } from "./types";

/**
 * Product photos from Wikimedia Commons (freely licensed). Special:FilePath serves a resized copy;
 * the Lightbox links each photo back to its Commons page for author and license credit.
 * Replace with Rami's own photography from Admin → Stock & Photos whenever ready.
 */
export const commons = (file: string, width = 1200) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${width}`;

/** Commons file page for a Special:FilePath URL (used for attribution). */
export function commonsSourcePage(imageUrl: string): string | null {
  const m = /commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^?]+)/.exec(imageUrl);
  return m ? `https://commons.wikimedia.org/wiki/File:${m[1]}` : null;
}

export const SEED_ITEMS: MenuItem[] = [
  {
    id: "dish-fried-rice-chicken",
    name: "Fried Rice & Grilled Chicken",
    category: "dishes",
    description: "Smoky Ghanaian-style fried rice with mixed vegetables, a charcoal-grilled chicken leg, shito and fresh salad.",
    price: 55,
    unit: "1 full plate",
    stock: 24,
    image_url: commons("Ghanaian Fried Rice & Chicken.jpg"),
    is_active: true,
  },
  {
    id: "dish-rice-kontomire",
    name: "Plain Rice & Kontomire Stew (Palava Sauce)",
    category: "dishes",
    description: "Fluffy white rice with rich kontomire (cocoyam leaf) stew cooked in palm oil with egusi, smoked fish and boiled egg.",
    price: 50,
    unit: "1 full plate",
    stock: 18,
    image_url: commons("“Kontomire” stew with “Agushi”.jpg"),
    is_active: true,
  },
  {
    id: "dish-kenkey-fish",
    name: "Ga Kenkey with Fried Fish & Pepper",
    category: "dishes",
    description: "Two balls of Ga kenkey, crispy fried fish, freshly ground pepper with onions and tomatoes, and shito on the side.",
    price: 45,
    unit: "2 balls + fish",
    stock: 4,
    image_url: commons("Kenkey, fried fish, sardines, shitor.jpg"),
    is_active: true,
  },
  {
    id: "juice-sobolo",
    name: "1702 Fruity Sobolo",
    category: "juices",
    description: "Our signature hibiscus (bissap) drink, cold-steeped with pineapple, ginger, cloves and a hint of mint. Served chilled.",
    price: 18,
    unit: "500 ml bottle",
    stock: 40,
    image_url: commons("Zobo (hibiscus drink or hibiscus tea).jpg"),
    is_active: true,
  },
  {
    id: "juice-pineapple-mint",
    name: "Fresh Pineapple Mint Cooler",
    category: "juices",
    description: "Cold-pressed sweet Ghanaian pineapple blended with garden mint and lime. No added sugar.",
    price: 20,
    unit: "500 ml bottle",
    stock: 30,
    image_url: commons("Preparing pineapple juice in Abidjan in Côte d'Ivoire (1).jpg"),
    is_active: true,
  },
  {
    id: "juice-wellness-shot",
    name: "Pineapple, Ginger & Turmeric Wellness Shot",
    category: "juices",
    description: "A fiery immune-boosting shot of cold-pressed pineapple, fresh ginger root, turmeric and black pepper.",
    price: 25,
    unit: "4 × 60 ml shots",
    stock: 3,
    image_url: commons("Ginger Juice, with other Herbs. Traditional Congolese Juice to treat Cold Cough and Sore Throat.jpg"),
    is_active: true,
  },
  {
    id: "juice-mango",
    name: "Fresh Pure Mango Smoothie Juice",
    category: "juices",
    description: "Thick and creamy smoothie made from ripe Northern Region mangoes, nothing else added.",
    price: 22,
    unit: "500 ml bottle",
    stock: 26,
    image_url: commons("Fresh-mango-smoothie 01.jpg"),
    is_active: true,
  },
  {
    id: "fruit-pineapple",
    name: "Whole Sweet Ghanaian Pineapple",
    category: "fruits",
    description: "Hand-picked sugarloaf pineapple, ripe and ready to eat. We can peel and slice it for you on request.",
    price: 25,
    unit: "1 whole fruit",
    stock: 15,
    image_url: commons("Pineapple fruit 2.jpg"),
    is_active: true,
  },
  {
    id: "fruit-red-apple",
    name: "Crisp Red Apple",
    category: "fruits",
    description: "Sweet, crunchy red apples, washed and ready to eat.",
    price: 10,
    unit: "1 apple",
    stock: 60,
    image_url: commons("Beautiful red apple.jpg"),
    is_active: true,
  },
  {
    id: "fruit-green-apple",
    name: "Fresh Green Granny Smith Apple",
    category: "fruits",
    description: "Tart and refreshing Granny Smith apples, perfect for snacking or juicing.",
    price: 10,
    unit: "1 apple",
    stock: 0,
    image_url: commons("Granny smith closeup.jpg"),
    is_active: true,
  },
  {
    id: "pack-weekly-juice",
    name: "Weekly Juice Plan (5 bottles)",
    category: "packages",
    description:
      "One chilled 500 ml bottle delivered every weekday, Monday to Friday. Mix sobolo, pineapple mint and mango; tell us your flavours in the order note. Free delivery.",
    price: 90,
    unit: "per week • 5 × 500 ml",
    stock: 20,
    image_url: commons("Zobo (hibiscus drink or hibiscus tea).jpg"),
    is_active: true,
    free_delivery: true,
  },
  {
    id: "pack-monthly-juice",
    name: "Monthly Juice Plan (20 bottles)",
    category: "packages",
    description:
      "A month of fresh juice: 20 chilled 500 ml bottles, one every weekday for four weeks. Best value per bottle. Free delivery.",
    price: 320,
    unit: "per month • 20 × 500 ml",
    stock: 15,
    image_url: commons("Fresh-mango-smoothie 01.jpg"),
    is_active: true,
    free_delivery: true,
  },
  {
    id: "pack-weekly-fruit",
    name: "Weekly Fruit Bowl Plan (5 bowls)",
    category: "packages",
    description:
      "A freshly cut seasonal fruit bowl (pineapple, mango, watermelon, apple) delivered every weekday for a week. Free delivery.",
    price: 110,
    unit: "per week • 5 bowls",
    stock: 15,
    image_url: commons("Pineapple fruit 2.jpg"),
    is_active: true,
    free_delivery: true,
  },
  {
    id: "pack-mixed-party",
    name: "Mixed Party Pack",
    category: "packages",
    description:
      "For birthdays, meetings and get-togethers: 10 assorted 500 ml juices (sobolo, pineapple mint, mango) plus 2 whole sweet pineapples.",
    price: 220,
    unit: "10 juices + 2 pineapples",
    stock: 10,
    image_url: commons("Preparing pineapple juice in Abidjan in Côte d'Ivoire (1).jpg"),
    is_active: true,
  },
];

export const SEED_REVIEWS: Review[] = [
  {
    id: "rev-1",
    customer_name: "Abdul-Rahman I.",
    area: "Kalpohin",
    rating: 5,
    comment: "The fried rice and chicken arrived hot in under 40 minutes. The 1702 Sobolo is the best in Tamale, no contest.",
    order_id: null,
    verified: true,
    created_at: "2026-12-10T13:20:00Z",
  },
  {
    id: "rev-2",
    customer_name: "Mariam S.",
    area: "UDS Dungu Campus",
    rating: 5,
    comment: "Ordered pineapples and mango smoothies for our hostel. Fresh, cold and the rider called before arriving. Will order again!",
    order_id: null,
    verified: true,
    created_at: "2026-12-08T17:45:00Z",
  },
  {
    id: "rev-3",
    customer_name: "Kwame A.",
    area: "Lamashegu",
    rating: 4,
    comment: "Kontomire stew tastes like home. Paid with MoMo at the door, very easy. Just wish they opened earlier on Sundays.",
    order_id: null,
    verified: true,
    created_at: "2026-12-05T12:05:00Z",
  },
];

export const DELIVERY_ZONES: DeliveryZone[] = [
  { id: "central", label: "Tamale Central / Sakasaka / Aboabo", fee: 10 },
  { id: "lamashegu", label: "Lamashegu / Nyohini / Vittin", fee: 12 },
  { id: "kalpohin", label: "Kalpohin / Education Ridge / Zogbeli", fee: 12 },
  { id: "jisonayili", label: "Jisonayili / Choggu / Gurugu", fee: 15 },
  { id: "uds", label: "UDS Dungu Campus / Yong Dakpemyili", fee: 18 },
  { id: "pickup", label: "Store Pickup", fee: 0 },
];

export const CATEGORY_LABELS: Record<"all" | MenuItem["category"], string> = {
  all: "All Items",
  dishes: "Ghanaian Dishes",
  juices: "Fresh Fruit Juices",
  fruits: "Fresh Fruits",
  packages: "Packages & Plans",
};

/** Example coupon for the offline preview (live coupons are managed in Admin → Coupons). */
export const SEED_COUPONS: Coupon[] = [
  { code: "WELCOME10", kind: "percent", value: 10, min_subtotal: 50, active: true, expires_at: null, max_uses: null, uses: 0 },
];

/** Discount a coupon gives on a subtotal, or an error explaining why it can't be used. */
export function couponDiscount(c: Coupon | undefined | null, subtotal: number): { discount: number } | { error: string } {
  if (!c || !c.active) return { error: "That coupon code isn't valid." };
  if (c.expires_at && new Date(c.expires_at).getTime() < Date.now()) return { error: "That coupon has expired." };
  if (c.max_uses != null && c.uses >= c.max_uses) return { error: "That coupon has been fully used." };
  if (subtotal < c.min_subtotal) return { error: `This coupon needs an order of at least GH₵ ${c.min_subtotal}.` };
  const raw = c.kind === "percent" ? (subtotal * Math.min(100, c.value)) / 100 : c.value;
  return { discount: Math.round(Math.min(subtotal, raw) * 100) / 100 };
}

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

/** Delivery fee for a zone, waived when any item in the order has free delivery. */
export const deliveryFeeFor = (zone: DeliveryZone, items: Pick<MenuItem, "free_delivery">[]) =>
  items.some((i) => i.free_delivery) ? 0 : zone.fee;

export const LOW_STOCK_THRESHOLD = 5;
