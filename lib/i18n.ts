import type { Family, Language } from "@/lib/catalog";

export function flooringOriginLabel(country: "tr" | "de" | undefined, lang: Language) {
  if (country === "de") return lang === "ar" ? "صناعة ألمانية" : "Made in Germany";
  if (country === "tr") return lang === "ar" ? "صناعة تركية" : "Made in Türkiye";
  return undefined;
}

export const familyNames: Record<Language, Record<Family, string>> = {
  ar: { armored: "الأبواب المصفحة", interior: "الأبواب الداخلية", handles: "مقابض الأبواب", flooring: "الباركيه والأرضيات الخشبية", panels: "تجاليد الحوائط" },
  en: { armored: "Armored doors", interior: "Interior doors", handles: "Door handles", flooring: "Parquet and wood flooring", panels: "Wall panels" },
};

export const copy = {
  ar: {
    brand: "المليجي للديكور",
    nav: { home: "الرئيسية", products: "كل المنتجات", armored: "أبواب مصفحة", interior: "أبواب داخلية", handles: "مقابض الأبواب", flooring: "أرضيات", panels: "تجاليد حوائط", connect: "تواصل معنا" },
    menu: "القائمة",
    heroKicker: "",
    heroTitle: "أبواب وأرضيات وتجاليد حوائط",
    heroBody: "تصفح الموديلات المتاحة أو تواصل معنا للتفاصيل.",
    heroCta: "تصفح كل المنتجات",
    whatsapp: "اسأل على واتساب",
    familiesKicker: "",
    familiesTitle: "الأقسام",
    explore: "استكشف القسم",
    products: "منتج",
    featuredKicker: "",
    featuredTitle: "موديلات مختارة",
    allProducts: "عرض كل المنتجات",
    model: "كود الموديل",
    noPrice: "تواصل لمعرفة التفاصيل والتوافر",
    connectKicker: "تواصل معنا",
    connectTitle: "تابع جديد المليجي للديكور",
    connectBody: "اسأل عن أي موديل على واتساب، أو تابعنا على إنستغرام وفيسبوك لمتابعة أحدث الموديلات.",
    address: "٢٥ ش هشام لبيب متفرع من مصطفى النحاس - خلف اسماك الشاطىء",
    area: "القاهرة - مدينة نصر",
    directions: "افتح الاتجاهات",
    footerSummary: "أبواب وأرضيات وتجاليد حوائط",
    catalogTitle: "المنتجات",
    catalogBody: "تصفح المنتجات حسب القسم أو المجموعة.",
    collection: "المجموعة",
    viewProduct: "شاهد التفاصيل",
    call: "اتصل الآن",
    related: "موديلات قريبة من اختيارك",
    breadcrumbHome: "الرئيسية",
    clearFilter: "إلغاء التصفية",
    filterProducts: "فلترة المنتجات",
    chooseMoreThanOne: "اختر قسماً واحداً أو أكثر",
    productTypes: "نوع المنتج",
    collections: "المجموعات",
    selectedFilters: "الفلاتر المختارة",
    clearAllFilters: "مسح الكل",
    filteredProducts: "المنتجات المطابقة",
    search: "ابحث",
    searchTitle: "ابحث في كتالوج المليجي للديكور",
    searchPlaceholder: "اكتب اسم الموديل أو الكود أو نوع المنتج",
    searchHint: "يمكنك البحث بالكود أو اسم الموديل أو القسم",
    searchResults: "نتائج البحث",
    searchResult: "نتيجة",
    searchResultPlural: "نتائج",
    searchNoResults: "لا توجد نتائج مطابقة",
    searchNoResultsBody: "جرّب كوداً آخر أو كلمة أبسط مثل أبواب أو باركيه أو تجاليد.",
    searchQuickLinks: "بحث سريع",
    searchViewAll: "عرض كل النتائج",
    searchClose: "إغلاق البحث",
    searchClear: "مسح البحث",
    notFoundKicker: "الصفحة غير موجودة",
    notFoundTitle: "الصفحة غير موجودة",
    notFoundBody: "لم نتمكن من العثور على الصفحة التي تبحث عنها.",
    notFoundHome: "العودة للرئيسية",
    notFoundCatalog: "تصفح كل المنتجات",
    notFoundCategories: "أو ابدأ من قسم",
  },
  en: {
    brand: "Elmelegi decorations",
    nav: { home: "Home", products: "All products", armored: "Armored doors", interior: "Interior doors", handles: "Door handles", flooring: "Flooring", panels: "Wall panels", connect: "Contact us" },
    menu: "Menu",
    heroKicker: "",
    heroTitle: "Doors, flooring and wall panels",
    heroBody: "Browse available models or contact us for details.",
    heroCta: "Browse all products",
    whatsapp: "Ask on WhatsApp",
    familiesKicker: "",
    familiesTitle: "Categories",
    explore: "Explore category",
    products: "products",
    featuredKicker: "",
    featuredTitle: "Selected models",
    allProducts: "View all products",
    model: "Model code",
    noPrice: "Contact us for details and availability",
    connectKicker: "Get in touch",
    connectTitle: "Follow Elmelegi decorations",
    connectBody: "Ask about any model on WhatsApp, or follow us on Instagram and Facebook for the newest models.",
    address: "25 Hesham Labib St., off Mostafa El-Nahas St. — behind Asmak El Shatea",
    area: "Cairo - Nasr City",
    directions: "Open directions",
    footerSummary: "Doors, flooring and wall panels",
    catalogTitle: "Products",
    catalogBody: "Browse products by category or collection.",
    collection: "Collection",
    viewProduct: "View details",
    call: "Call now",
    related: "More models you may like",
    breadcrumbHome: "Home",
    clearFilter: "Clear filter",
    filterProducts: "Filter products",
    chooseMoreThanOne: "Choose one or more filters",
    productTypes: "Product type",
    collections: "Collections",
    selectedFilters: "Selected filters",
    clearAllFilters: "Clear all",
    filteredProducts: "Matching products",
    search: "Search",
    searchTitle: "Search the Elmelegi decorations catalogue",
    searchPlaceholder: "Search by model, code or product type",
    searchHint: "Try a model code, product name or category",
    searchResults: "Search results",
    searchResult: "result",
    searchResultPlural: "results",
    searchNoResults: "No matching products",
    searchNoResultsBody: "Try another code or a broader word such as doors, flooring or panels.",
    searchQuickLinks: "Quick searches",
    searchViewAll: "View all results",
    searchClose: "Close search",
    searchClear: "Clear search",
    notFoundKicker: "Page not found",
    notFoundTitle: "Page not found",
    notFoundBody: "We could not find the page you are looking for.",
    notFoundHome: "Back to home",
    notFoundCatalog: "Browse all products",
    notFoundCategories: "Or start with a category",
  },
} as const;

/**
 * "12 products" / "12 منتج", following Arabic's singular-dual-plural rules:
 * one, two, a few (3-10) and many (11+) each take a different form.
 */
export function productCountLabel(count: number, lang: Language) {
  if (lang === "en") return `${count} ${count === 1 ? "product" : "products"}`;
  if (count === 1) return "منتج واحد";
  if (count === 2) return "منتجان";
  if (count <= 10) return `${count} منتجات`;
  return `${count} منتج`;
}

export function whatsappUrl(message: string) {
  return `https://wa.me/201043469147?text=${encodeURIComponent(message)}`;
}
