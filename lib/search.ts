import type { CatalogProduct, Family, Language } from "@/lib/catalog";

export type SearchableProduct = Pick<CatalogProduct, "id" | "slug" | "family" | "categoryName" | "name" | "code" | "image">;

const familyAliases: Record<Family, string> = {
  // The Egyptian collection was merged into the Turkish one, but "egyptian" and
  // "مصري" stay here on purpose: they are invisible to shoppers and keep the old
  // searches, and any link a customer saved, landing on the armored doors.
  armored: "armored armour security steel door doors turkish egyptian bab abwab mosafaha مصفح مصفحه المصفحه ابواب باب تركي مصري",
  interior: "interior internal indoor room wooden wood door doors bab abwab dakhely dakhly داخلي داخليه الداخلية ابواب باب خشب",
  handles: "door handle handles hardware lever levers knob knobs maqabed makabed مقبض مقابض اوكره اوكر اكره اكر أكرة أكر يد ايد باب ابواب",
  flooring: "floor flooring floors parquet parket parqet laminate hdf wood wooden agt ardeyat ardiyat parkih barkih ارضيه ارضيات الارضيات باركيه خشب خشبيه الخشبيه",
  // The catalog now says "تجاليد حوائط", but "بانوهات" stays here on purpose:
  // customers who learned the old word must still find these products.
  panels: "panel panels wall walls wallpanel cladding decoration decorative ps wpc mdf tagalid tagleed taglid banohat banoh تجاليد التجاليد تجليد تجليده تجليدة بانوه بانوهات حائط حوائط الحائط الحوائط جدار جدران كسوه كسوة ديكور",
};

const arabicMarks = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g;

export function normalizeSearchText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(arabicMarks, "")
    .replace(/ـ/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ؤ/g, "و")
    .replace(/[ئىي]/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function editDistance(first: string, second: string) {
  const previous = Array.from({ length: second.length + 1 }, (_, index) => index);
  const current = new Array<number>(second.length + 1);

  for (let firstIndex = 1; firstIndex <= first.length; firstIndex += 1) {
    current[0] = firstIndex;
    for (let secondIndex = 1; secondIndex <= second.length; secondIndex += 1) {
      current[secondIndex] = Math.min(
        current[secondIndex - 1] + 1,
        previous[secondIndex] + 1,
        previous[secondIndex - 1] + (first[firstIndex - 1] === second[secondIndex - 1] ? 0 : 1),
      );
    }
    for (let index = 0; index <= second.length; index += 1) previous[index] = current[index];
  }

  return previous[second.length];
}

function searchableText(product: SearchableProduct) {
  return normalizeSearchText([
    product.name.ar,
    product.name.en,
    product.code,
    product.categoryName.ar,
    product.categoryName.en,
    product.slug,
    familyAliases[product.family],
  ].join(" "));
}

type SearchField = {
  tokens: string[];
  weight: number;
};

function tokens(value: string) {
  const normalized = normalizeSearchText(value);
  return normalized ? normalized.split(" ") : [];
}

function tokenMatchScore(queryToken: string, fieldToken: string) {
  if (fieldToken === queryToken) return 60;
  if (fieldToken.startsWith(queryToken)) return 44;
  if (queryToken.length < 3) return 0;
  if (fieldToken.includes(queryToken)) return 28;

  if (fieldToken.length >= 3) {
    const distance = editDistance(queryToken, fieldToken);
    const ratio = distance / Math.max(queryToken.length, fieldToken.length);
    if (distance <= 2 && ratio <= 0.34) return Math.round(26 - ratio * 24);
  }

  return 0;
}

function tokenScore(queryToken: string, fields: SearchField[]) {
  let best = 0;
  for (const field of fields) {
    for (const fieldToken of field.tokens) {
      const matchScore = tokenMatchScore(queryToken, fieldToken);
      if (matchScore > 0) best = Math.max(best, matchScore + field.weight);
    }
  }
  return best;
}

export type SearchResult<T extends SearchableProduct = SearchableProduct> = { product: T; score: number };

export function searchProducts<T extends SearchableProduct>(catalogProducts: T[], query: string, lang: Language): SearchResult<T>[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return [];
  const queryTokens = normalizedQuery.split(" ");

  return catalogProducts
    .map((product) => {
      const text = searchableText(product);
      const name = normalizeSearchText(product.name[lang]);
      const otherName = normalizeSearchText(product.name[lang === "ar" ? "en" : "ar"]);
      const code = normalizeSearchText(product.code);
      const category = normalizeSearchText(product.categoryName[lang]);
      const otherCategory = normalizeSearchText(product.categoryName[lang === "ar" ? "en" : "ar"]);
      const primaryFields: SearchField[] = [
        { tokens: tokens(product.name[lang]), weight: 46 },
        { tokens: tokens(product.name[lang === "ar" ? "en" : "ar"]), weight: 41 },
        { tokens: tokens(product.code), weight: 44 },
      ];
      const categoryFields: SearchField[] = [
        { tokens: tokens(product.categoryName[lang]), weight: 28 },
        { tokens: tokens(product.categoryName[lang === "ar" ? "en" : "ar"]), weight: 24 },
      ];
      const discoveryFields: SearchField[] = [
        { tokens: tokens(familyAliases[product.family]), weight: 18 },
        { tokens: tokens(product.slug), weight: 10 },
      ];
      const isSingleArabicCharacter = normalizedQuery.length === 1 && /[\u0600-\u06ff]/.test(normalizedQuery);
      const singleCharacterFields = isSingleArabicCharacter
        ? [...primaryFields, ...categoryFields, discoveryFields[0]]
        : primaryFields;
      let score = 0;

      if (
        normalizedQuery.length === 1
        && queryTokens.length === 1
        && (
          isSingleArabicCharacter
            ? tokenScore(normalizedQuery, singleCharacterFields) === 0
            : !name.startsWith(normalizedQuery) && !otherName.startsWith(normalizedQuery) && !code.startsWith(normalizedQuery)
        )
      ) return { product, score: 0 };

      if (code === normalizedQuery) score += 320;
      if (name === normalizedQuery) score += 280;
      if (otherName === normalizedQuery) score += 255;
      if (name.startsWith(normalizedQuery)) score += 180;
      if (otherName.startsWith(normalizedQuery)) score += 160;
      if (code.startsWith(normalizedQuery)) score += 170;
      if (category === normalizedQuery) score += 145;
      if (otherCategory === normalizedQuery) score += 130;
      if (normalizedQuery.length >= 2 && category.startsWith(normalizedQuery)) score += 105;
      if (normalizedQuery.length >= 2 && otherCategory.startsWith(normalizedQuery)) score += 92;
      if (normalizedQuery.length >= 3 && text.includes(normalizedQuery)) score += 58;

      let matchedTokens = 0;
      for (const queryToken of queryTokens) {
        const fields = queryToken.length === 1
          ? singleCharacterFields
          : queryToken.length === 2
            ? [...primaryFields, ...categoryFields]
            : [...primaryFields, ...categoryFields, ...discoveryFields];
        const bestTokenScore = tokenScore(queryToken, fields);
        if (bestTokenScore > 0) matchedTokens += 1;
        score += bestTokenScore;
      }
      if (matchedTokens === queryTokens.length && queryTokens.length > 1) score += 42;
      if (matchedTokens === 0 || (queryTokens.length > 1 && matchedTokens < queryTokens.length)) score = 0;

      return { product, score };
    })
    .filter((result) => result.score > 0)
    .sort((first, second) => (
      second.score - first.score
      || first.product.name[lang].localeCompare(second.product.name[lang], lang, { numeric: true, sensitivity: "base" })
      || first.product.code.localeCompare(second.product.code, undefined, { numeric: true })
    ));
}
