import data from '@/data/agt-flooring.json';
import type { Language } from '@/lib/catalog';

export const agtCollections = data.collections;
export const agtPageImage = (page: number) => `/catalog/agt/page-${String(page).padStart(2, '0')}.webp`;
export function agtCollection(slug: string) { return agtCollections.find(c => c.slug === slug); }
export type AgtCollection = (typeof agtCollections)[number];
export const agtText = (lang: Language, en: string, ar: string) => lang === 'ar' ? ar : en;

// Each sheet is kept separately: premium and Elegance figures must never be
// silently applied to standard models that happen to share the collection.
export const agtTechnicalSheets: Record<number, { name: string; grade: string; cycles: number; soundness: string; smallBall: number; bigBall: number; swelling: number }> = {
  4: { name: 'Bella Neo', grade: 'AC3 / 31', cycles: 2000, soundness: '≥ 1.0 N/mm²', smallBall: 10, bigBall: 500, swelling: 18 },
  14: { name: 'Corvina', grade: 'AC3 / 31', cycles: 2000, soundness: '≥ 1.0 N/mm²', smallBall: 10, bigBall: 500, swelling: 18 },
  ...Object.fromEntries([[25,'Effect'],[44,'Marco Polo'],[53,'Natura Line'],[62,'Natura Select'],[73,'Pera'],[86,'Pruva XLarge'],[93,'Yoga']].map(([page,name]) => [page,{ name, grade:'AC4 / 32', cycles:4000, soundness:'≥ 1.25 N/mm²', smallBall:35, bigBall:750, swelling:18 }])),
  ...Object.fromEntries([[26,'Effect Premium'],[27,'Effect Elegance'],[45,'Marco Polo Premium'],[94,'Yoga Premium']].map(([page,name]) => [page,{ name, grade:'AC5 / 33', cycles:6000, soundness:'≥ 1.25 N/mm²', smallBall:70, bigBall:1000, swelling:15 }])),
};
export function agtTestRows(page: number, lang: Language) {
  const s = agtTechnicalSheets[page];
  const t = (en: string, ar: string) => agtText(lang, en, ar);
  return [
    [t('Density','الكثافة'),'TS EN 323',t('Specific to AGT','حسب مواصفات AGT')],
    [t('Thickness difference','اختلاف السمك'),'TS EN 13329',t('Average < 0.50 mm; max–min < 0.50 mm','المتوسط < 0.50 مم؛ الفرق بين الأقصى والأدنى < 0.50 مم')],
    [t('Abrasion resistance','مقاومة التآكل'),'TS EN 438-7',`≥ ${s.cycles.toLocaleString('en')} ${t('cycles','دورة')}`],
    [t('Squareness deviation','انحراف الزاوية القائمة'),'TS EN 13329','≤ 0.2 mm'],
    [t('Length tolerance','تفاوت الطول'),'TS EN 13329',t('See original sheet for length-dependent limits','راجع الحدود المرتبطة بالطول في صفحة المواصفات الأصلية')],
    [t('Width tolerance','تفاوت العرض'),'TS EN 13329',t('Average ≤ 0.10 mm; max–min ≤ 0.20 mm','المتوسط ≤ 0.10 مم؛ الفرق بين الأقصى والأدنى ≤ 0.20 مم')],
    [t('Edgewise bending','انحناء الحواف'),'TS EN 13329','≤ 0.30 mm'],
    [t('Surface smoothness','استواء السطح'),'TS EN 13329',t('Width: concave ≤ 0.15%, convex ≤ 0.20%; length: concave ≤ 0.50%, convex ≤ 1.00%','العرض: التقعر ≤ 0.15% والتحدب ≤ 0.20%؛ الطول: التقعر ≤ 0.50% والتحدب ≤ 1.00%')],
    [t('Space between elements','المسافة بين الألواح'),'TS EN 13329',t('Average ≤ 0.15 mm; max ≤ 0.20 mm','المتوسط ≤ 0.15 مم؛ الأقصى ≤ 0.20 مم')],
    [t('Height difference','اختلاف الارتفاع بين الألواح'),'TS EN 13329',t('Average ≤ 0.10 mm; max ≤ 0.15 mm','المتوسط ≤ 0.10 مم؛ الأقصى ≤ 0.15 مم')],
    [t('Surface soundness','تماسك السطح'),'TS EN 13329',s.soundness],
    [t('Scratch resistance','مقاومة الخدش'),'TS EN 438-7','> 3.5 N'],
    [t('Micro scratch resistance','مقاومة الخدوش الدقيقة'),'TS EN 16094',t('Level 1','المستوى 1')],
    [t('Castor chair test','اختبار الكرسي ذي العجلات'),'TS EN 425',t('25,000 cycles, no change','25,000 دورة دون تغير')],
    [t('Castor furniture test','اختبار الأثاث ذي العجلات'),'TS EN ISO 16581',t('No visible damage','لا تلف ظاهر')],
    [t('Hot pot resistance','مقاومة الأوعية الساخنة'),'TS EN 13329',t('Class 4','الفئة 4')],
    [t('Water steam resistance','مقاومة بخار الماء'),'TS EN 13329',t('Class 4','الفئة 4')],
    [t('Stain resistance','مقاومة البقع'),'TS EN 13329',t('Class 5','الفئة 5')],
    [t('Small ball test','اختبار الكرة الصغيرة'),'TS EN 13329',`≥ ${s.smallBall}`],
    [t('Big ball test','اختبار الكرة الكبيرة'),'TS EN 13329',`≥ ${s.bigBall} mm`],
    [t('24-hour thickness swelling','انتفاخ السمك خلال 24 ساعة'),'TS EN 13329',`< ${s.swelling}%`],
    [t('Formaldehyde emission class','فئة انبعاث الفورمالدهيد'),'TS EN ISO 12460-5 / ASTM D 6007','E0 / CARB2 / TSCA'],
  ];
}
