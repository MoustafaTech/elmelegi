import type { Language } from '@/lib/catalog';
import { agtText, type AgtCollection } from '@/lib/agt-flooring';

export function AgtSpecifications({ collection: c, lang, premium = false }: { collection: AgtCollection; lang: Language; premium?: boolean }) {
  const t = (en: string, ar: string) => agtText(lang, en, ar);
  const features = [
    ...(!premium ? [[t('Thickness', 'السمك'), c.slug === 'agt-pera' ? t('8 or 10 mm', '8 أو 10 مم') : `${c.thickness} ${t('mm', 'مم')}`]] : []),
    [t('Plank size', 'مقاس اللوح'), `${c.length} × ${c.width} ${t('mm', 'مم')}`],
    [t('Suitable for', 'الاستخدام المناسب'), premium ? t('High-traffic spaces · AC5', 'المساحات كثيرة الاستخدام · AC5') : c.rating.startsWith('AC3') ? t('Homes · AC3', 'المنازل · AC3') : t('Homes and offices · AC4', 'المنازل والمكاتب · AC4')],
    [t('Edges', 'الحواف'), c.jointed ? t('Defined plank edges', 'فواصل واضحة بين الألواح') : t('Seamless look', 'مظهر متصل بدون فواصل ظاهرة')],
  ];
  return <dl className="agt-essential-features">{features.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
