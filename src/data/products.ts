import type { Product } from '../types';

export const HERO_IMAGE = '/src/assets/images/hero_bike_trinx_mtb_1796810975578.jpg';

export const PRODUCTS: Product[] = [
  {
    id: 'bike-trinx-m007',
    name: 'دراجة Trinx M007 جبلية 26 بوصة',
    category: 'trinx',
    categoryLabel: 'دراجات Trinx',
    price: 6250,
    image: '/src/assets/images/bike_trinx_m007_1796903399056.jpg',
    shortSpec: 'فريم رياضي متين · 21 سرعة Shimano · فرامل ديسك',
    description:
      'أحدث موديلات Trinx الاقتصادية والعملية في مصر بمقاس 26 بوصة، مثالية للاستخدام اليومي والتمارين مع مساعد أمامي مريح وفرامل ديسك دقيقة.',
    specs: [
      'مقاس عجلات 26 بوصة بثبات عالٍ على الطرق',
      '21 سرعة متدرجة بنظام Shimano',
      'فرامل ديسك أمامية وخلفية مع مساعد أمامي',
    ],
    badge: 'وصل حديثاً',
  },
  {
    id: 'bike-trinx-m136',
    name: 'دراجة Trinx M136 Pro جبلية 26 بوصة',
    category: 'trinx',
    categoryLabel: 'دراجات Trinx',
    price: 8450,
    image: '/src/assets/images/bike_trinx_m136_1796811259045.jpg',
    shortSpec: 'فريم ألمنيوم 6061 · 21 سرعة Shimano · فرامل ديسك',
    description:
      'الموديل الأشهر والأكثر طلباً من Trinx في مصر، يجمع بين هيكل الألمنيوم الخفيف المقاوم للصدأ ومساعد أمامي قوي وفرامل ديسك ميكانيكية.',
    specs: ['فريم ألمنيوم خفيف مقاس 26 بوصة', 'جروب سرعات 3×7 شيمانو أصلي', 'فرامل ديسك أمامية وخلفية مع مساعد أمامي'],
    badge: 'الأكثر مبيعاً في مصر',
  },
  {
    id: 'bike-trinx-m116',
    name: 'دراجة Trinx M116 جبلية 26 بوصة',
    category: 'trinx',
    categoryLabel: 'دراجات Trinx',
    price: 7850,
    image: '/src/assets/images/bike_trinx_m116_1796811258757.jpg',
    shortSpec: 'فريم ألمنيوم · 21 سرعة شيمانو تورني · فرامل ديسك',
    description:
      'دراجة جبلية عملية ومتينة من Trinx تناسب الاستخدام اليومي والتمارين على الطرق الممهدة والوعرة بأعلى اعتمادية.',
    specs: ['هيكل ألمنيوم متين خفيف الوزن', 'نظام نقل سرعات Shimano Tourney 21 سرعة', 'إطارات جبلية عريضة لثبات ممتاز'],
  },
  {
    id: 'bike-trinx-m1000',
    name: 'دراجة Trinx M1000 Pro احترافية 29 بوصة',
    category: 'trinx',
    categoryLabel: 'دراجات Trinx',
    price: 11450,
    image: '/src/assets/images/hero_bike_trinx_mtb_1796810975578.jpg',
    shortSpec: 'فريم ألمنيوم داخلي الأسلاك · 27 سرعة · فرامل ديسك زيت',
    description:
      'الفئة الاحترافية من Trinx بمقاس جنط 29 بوصة، مزودة بفرامل ديسك هيدروليك ومساعد أمامي بخاصية القفل (Lockout) لتسلق المطالع بثبات.',
    specs: ['فرامل ديسك هيدروليك (زيت) فائقة الاستجابة', 'مساعد أمامي هيدروليكي بقفل كامل', '27 سرعة احترافية مع تمرير أسلاك داخلي'],
    badge: 'الفئة الاحترافية',
  },
  {
    id: 'bike-trinx-free',
    name: 'دراجة Trinx Free 1.0 هايبرد للمدينة 700C',
    category: 'trinx',
    categoryLabel: 'دراجات Trinx',
    price: 7400,
    image: '/src/assets/images/bike_trinx_free_1796811258592.jpg',
    shortSpec: 'هجينة سريعة · جنط 700×32C · 21 سرعة شيمانو',
    description:
      'دراجة مدينة ولياقة بدنية هجينة تجمع بين سرعة دراجات الطريق وراحة الجادون المستقيم للانطلاق اليومي داخل القاهرة والمدن.',
    specs: ['شوكة أمامية خفيفة لانطلاقة سريعة', 'كاوتش رفيع 700×32C للأسفلت والتمارين', 'فريم ألمنيوم انسيابي مريح للظهر'],
    badge: 'مثالية للمدينة',
  },
  {
    id: 'bike-trinx-tempo',
    name: 'دراجة Trinx Tempo 1.4 طريق وسباق 700C',
    category: 'trinx',
    categoryLabel: 'دراجات Trinx',
    price: 8650,
    image: '/src/assets/images/prod_bike_trinx_road_1796810975467.jpg',
    shortSpec: 'دراجة رود انسيابية · جنط 700×25C · وزن خفيف',
    description:
      'دراجة طريق سريعة من Trinx لعشاق السرعة والمسافات الطويلة على الكورنيش والطرق السريعة بأقل مقاومة هواء.',
    specs: ['جادون سباق (Drop Bar) بأوضاع مسك متعددة', 'إطارات سباق 700×25C عالية السرعة', 'نظام سرعات 21 نقلة دقيق ومقعد رياضي'],
    badge: 'إصدار السرعة',
  },
  {
    id: 'bike-glaxy-a5',
    name: 'دراجة Galaxy A5 Pro جبلية 29 بوصة',
    category: 'glaxy',
    categoryLabel: 'دراجات Galaxy',
    price: 8250,
    image: '/src/assets/images/prod_bike_glaxy_mtb_1796810976338.jpg',
    shortSpec: 'إطار Galaxy ألمنيوم · 24 سرعة · فرامل ديسك',
    description:
      'واحدة من أنجح دراجات Galaxy في السوق المصري، تجمع بين القوة والسعر الممتاز مع عجلات 29 بوصة لتخطي المطبات بسلاسة.',
    specs: ['مقاس عجلات 29 بوصة لتخطي العوائق', 'نظام سرعات 24 نقلة متوازن', 'فرامل ديسك مزدوجة سريعة التوقف'],
    badge: 'أفضل قيمة',
  },
  {
    id: 'bike-galaxy-a6-pro',
    name: 'دراجة Galaxy A6 Pro جبلية 29 بوصة',
    category: 'glaxy',
    categoryLabel: 'دراجات Galaxy',
    price: 9950,
    image: '/src/assets/images/bike_galaxy_a6_pro_1796811258933.jpg',
    shortSpec: 'أسلاك داخلية · مساعد بلوك أوت · فرامل هيدروليك',
    description:
      'النسخة المطوّرة من سلسلة Galaxy A الاحترافية بتصميم فريم انسيابي وإطارات عريضة للتحمل الشاق والمسافات الطويلة.',
    specs: ['فرامل ديسك هيدروليك قوية للسرعات العالية', 'مساعد أمامي بلوك أوت يتحمل الصدمات', 'طقم شيمانو أصلي بـ 24 سرعة سلسة'],
    badge: 'إصدار متطور',
  },
  {
    id: 'bike-galaxy-rl420',
    name: 'دراجة Galaxy RL420 سباق وطريق 700C',
    category: 'glaxy',
    categoryLabel: 'دراجات Galaxy',
    price: 8600,
    image: '/src/assets/images/bike_galaxy_rl420_1796811259037.jpg',
    shortSpec: 'رود ألمنيوم · شفترات دوال كنترول · فرامل ديسك',
    description:
      'دراجة سباق وطريق شهيرة من Galaxy بتصميم أيروديناميك ومكونات سباق تمنحك تسارعاً فائقاً وثباتاً ممتازاً على الأسفلت.',
    specs: ['فريم ألمنيوم خفيف الوزن للسرعات العالية', 'مقابض سباق مدمجة Dual Control', 'كفرات 700×25C سريعة وفرامل ديسك دقيقة'],
  },
  {
    id: 'bike-galaxy-mt16',
    name: 'دراجة Galaxy MT16 جبلية 26 بوصة',
    category: 'glaxy',
    categoryLabel: 'دراجات Galaxy',
    price: 6850,
    image: '/src/assets/images/bike_galaxy_mt16_1796811260008.jpg',
    shortSpec: 'سعر اقتصادي · 21 سرعة · مساعد أمامي وديسك بريك',
    description:
      'اختيار عملي واقتصادي ممتاز للمبتدئين والمشاوير اليومية، متينة وسهلة الصيانة مع قطع غيار متوفرة في كل مكان.',
    specs: ['هيكل متين مقاس 26 بوصة مناسب للشباب', '21 سرعة متدرجة للمطالع والطرق المستوية', 'فرامل ديسك أمامية وخلفية'],
  },
  {
    id: 'bike-glaxy-fold',
    name: 'دراجة Galaxy Urban قابلة للطي 20 بوصة',
    category: 'glaxy',
    categoryLabel: 'دراجات Galaxy',
    price: 7200,
    image: '/src/assets/images/prod_bike_glaxy_city_1796810976813.jpg',
    shortSpec: 'طي سريع في 10 ثوانٍ · مقاس 20 بوصة · 7 سرعات',
    description:
      'دراجة عملية من Galaxy للتنقل داخل المدينة، تنطوي بسهولة لتناسب شنطة السيارة أو المصعد مع رف خلفي ومصابيح أمان.',
    specs: ['آلية طي محكمة وآمنة من الألمنيوم', 'وزن خفيف يسهل حمله يومياً', 'فرامل ديسك مع رف خلفي متكامل'],
  },
  {
    id: 'bike-acc-helmet-led',
    name: 'خوذة أمان رياضية + كشاف LED أمامي USB',
    category: 'accessories',
    categoryLabel: 'إكسسوارات العجل',
    price: 950,
    image: '/src/assets/images/prod_bike_helmet_1796810975726.jpg',
    shortSpec: 'تهوية 22 فتحة · إضاءة 1000 لومن · شحن USB',
    description:
      'طقم أمان أساسي للقيادة النهارية والليلية يضم خوذة خفيفة عالية الامتصاص للصدمات مع كشاف أمامي قوي قابل للشحن ومقاوم للمطر.',
    specs: ['بكرة ضبط مقاس خلفي مريحة للرأس', 'بطارية كشاف تدوم حتى 8 ساعات', 'تثبيت سريع على الجادون بدون أدوات'],
  },
  {
    id: 'bike-acc-lock-kit',
    name: 'طقم حماية كامل (قفل U-Lock فولاذ + منفاخ + شنطة)',
    category: 'accessories',
    categoryLabel: 'إكسسوارات العجل',
    price: 1150,
    image: '/src/assets/images/prod_bike_accessories_1796810976343.jpg',
    shortSpec: 'قفل فولاذ ضد القص · منفاخ ألمنيوم · شنطة ضد الماء',
    description:
      'كل ما تحتاجه لتأمين دراجتك وحمل أغراضك في كل رحلة، بقفل فولاذي U-Lock مقاوم للقص ومنفاخ يدوي مضغوط وشنطة إطار عملية.',
    specs: ['مفتاحان مشفران مضادان للفتح القسري', 'منفاخ يدعم البلف الفرنسي والعادي', 'شنطة إطار بسحابات معزولة ضد المطر'],
  },
];

export const FORMAT_PRICE = (amount: number): string => {
  return `${amount.toLocaleString('en-US')} ج.م`;
};
