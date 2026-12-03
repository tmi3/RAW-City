import { DistrictZone, LandmarkInfo } from '../types/game';

export const DISTRICTS: DistrictZone[] = [
  {
    id: 'bab-al-salam',
    name: 'باب السلام وساحة الياسمين',
    arabicName: 'باب السلام وساحة الياسمين',
    subtitle: 'الحي الدمشقي التاريخي وساحة التدريب',
    minX: -24,
    maxX: 55,
    minZ: -15,
    maxZ: 38,
    accentColor: '#d4a359',
  },
  {
    id: 'old-damascus',
    name: 'حارات دمشق القديمة',
    arabicName: 'حارات دمشق القديمة',
    subtitle: 'بيوت الحجر الأبلق والواجهات الملونة',
    minX: -84,
    maxX: 55,
    minZ: 38,
    maxZ: 66,
    accentColor: '#cf7d5b',
  },
  {
    id: 'souq-al-harir',
    name: 'سوق الحرير وخان الجمرك',
    arabicName: 'سوق الحرير وخان الجمرك',
    subtitle: 'السوق المسقوف بالقباب الحجرية والخانات',
    minX: -84,
    maxX: -24,
    minZ: -15,
    maxZ: 38,
    accentColor: '#d89b48',
  },
  {
    id: 'hama-riverfront',
    name: 'ضفاف العاصي ونواعير حماة',
    arabicName: 'ضفاف العاصي ونواعير حماة',
    subtitle: 'القناة النهرية والنواعير الخشبية الدوارة',
    minX: 55,
    maxX: 88,
    minZ: -76,
    maxZ: 66,
    accentColor: '#5b9aa9',
  },
  {
    id: 'aleppo-citadel',
    name: 'مرتفعات قلعة حلب',
    arabicName: 'مرتفعات قلعة حلب',
    subtitle: 'القلعة الحجرية والمنحدر الملكي',
    minX: -84,
    maxX: -34,
    minZ: -76,
    maxZ: -34,
    accentColor: '#d9c08c',
  },
  {
    id: 'modern-boulevard',
    name: 'جادة الجلاء الحديثة',
    arabicName: 'جادة الجلاء الحديثة',
    subtitle: 'الحي المعاصر من الحجر والزجاج الملون',
    minX: -34,
    maxX: 55,
    minZ: -76,
    maxZ: -15,
    accentColor: '#8db2c4',
  },
];

export const CENTRAL_GATE_SANCTUARY_POS = { x: 0, y: 12.2, z: -10 } as const;

export const LANDMARKS: LandmarkInfo[] = [
  {
    id: 'sahat-al-yasmin',
    name: 'نبع ساحة الياسمين',
    arabicName: 'نبع ساحة الياسمين',
    districtId: 'bab-al-salam',
    description: 'بحرة رخامية مثمنة الأضلاع تحيط بها أشجار النارنج والزيتون وبنايات الأبلق الدمشقي.',
    position: { x: 0, y: 0, z: 10 },
    radius: 13,
  },
  {
    id: 'bab-al-salam-gate',
    name: 'بوابة باب السلام المركزية',
    arabicName: 'بوابة باب السلام المركزية',
    districtId: 'bab-al-salam',
    description: 'بوابة مركزية مهيبة من الحجر الداكن والبرونز المذهب تتوسط المدينة وتعلوها منصة الشفاء السرية وبجوارها صندوق الكنز الحصري.',
    position: { x: 0, y: 0, z: -10 },
    radius: 16,
  },
  {
    id: 'al-noor-mosque',
    name: 'رحبة جامع النور الكبير',
    arabicName: 'رحبة جامع النور الكبير',
    districtId: 'bab-al-salam',
    description: 'صحن واسع بأروقة حجرية وقبة نحاسية مضلعة ومئذنة مثمنة مستوحاة من التراث الشامي.',
    position: { x: 39, y: 0, z: 10 },
    radius: 15,
  },
  {
    id: 'souq-al-harir',
    name: 'سوق الحرير المسقوف',
    arabicName: 'سوق الحرير المسقوف',
    districtId: 'souq-al-harir',
    description: 'ممر تجاري مسقوف بأقواس الحجر الأبلق تملؤه الواجهات الخشبية والفوانيس النحاسية.',
    position: { x: -38, y: 0, z: 14 },
    radius: 13,
  },
  {
    id: 'hama-norias',
    name: 'نواعير حماة التوأم',
    arabicName: 'نواعير حماة التوأم',
    districtId: 'hama-riverfront',
    description: 'نواعير خشبية شامخة تدور باستمرار على ضفاف القناة وتغذي القناطر الحجرية.',
    position: { x: 62, y: 0, z: 2 },
    radius: 17,
  },
  {
    id: 'aleppo-citadel',
    name: 'برج قلعة حلب',
    arabicName: 'برج قلعة حلب',
    districtId: 'aleppo-citadel',
    description: 'حصن حلبي مرتفع يُصعد إليه عبر منحدر حجري عريض يطل على أفق المدينة بأكملها.',
    position: { x: -62, y: 3.8, z: -50 },
    radius: 17,
  },
  {
    id: 'al-jalaa-square',
    name: 'ساحة الجلاء الحديثة',
    arabicName: 'ساحة الجلاء الحديثة',
    districtId: 'modern-boulevard',
    description: 'ساحة معاصرة مبلطة بالترافرتين تحيط بها الأبراج الحجرية الزجاجية الملونة والمقاهي المفتوحة.',
    position: { x: 25, y: 0, z: -46 },
    radius: 15,
  },
  {
    id: 'boss-arena-gate',
    name: 'برج وبوابة دهليز الحارس',
    arabicName: 'برج وبوابة دهليز الحارس',
    districtId: 'modern-boulevard',
    description: 'برج حجري ضخم يتوسط المدينة الخام يعلوه شعاع طاقة سماوي ساطع، وتقبع في قاعدته بوابة دهليز الحارس الأول.',
    position: { x: 0, y: 0, z: -40.8 },
    radius: 14,
  },
];

export function findDistrictAt(x: number, z: number): DistrictZone {
  for (const d of DISTRICTS) {
    if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
      return d;
    }
  }
  return DISTRICTS[0];
}
