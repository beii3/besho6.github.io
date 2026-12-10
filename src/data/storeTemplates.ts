import type { AuthUser, StoreConfig } from '../types';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { ADMIN_EMAIL, isAdminUser } from '../lib/authService';
import { HERO_IMAGE, PRODUCTS } from './products';

export const BIKES_STORE_PRESET: StoreConfig = {
  presetId: 'bikes',
  storeName: 'بدال برو',
  heroTitle: 'انطلق بقوة مع دراجات Trinx و Galaxy',
  heroDescription:
    'أحدث موديلات الدراجات الجبلية والطريق والهايبرد من Trinx و Galaxy الأصلية بأسعار السوق المصري اليوم، مع ضمان سنتين وتجهيز كامل.',
  heroCta: 'تسوّق دلوقتي',
  heroImage: HERO_IMAGE,
  categories: [
    {
      id: 'trinx',
      label: 'دراجات Trinx',
      subtitle: 'موديلات M136 و M116 و M1000 و Tempo و Free بأعلى مواصفات',
    },
    {
      id: 'glaxy',
      label: 'دراجات Galaxy',
      subtitle: 'موديلات A5 و A6 و RL420 و MT16 والقابلة للطي بأفضل قيمة',
    },
    {
      id: 'accessories',
      label: 'إكسسوارات العجل',
      subtitle: 'خوذ أمان، كشافات LED، أقفال فولاذية، وحقائب رحلات',
    },
  ],
  products: PRODUCTS,
  whyUs: [
    {
      id: 'bw1',
      title: 'ضمان سنتين على الفريم',
      description: 'ضمان حقيقي على هيكل الدراجة ونظام السرعات مع أول صيانة وضبط مجاني بعد الشراء.',
      icon: 'shield',
    },
    {
      id: 'bw2',
      title: 'شحن وتجميع احترافي',
      description: 'تصلك الدراجة مجمعة ومضبوطة وجاهزة للانطلاق فوراً لجميع المحافظات.',
      icon: 'truck',
    },
    {
      id: 'bw3',
      title: 'دعم فني من كباتن عجل',
      description: 'نساعدك في اختيار مقاس الفريم والجنط المناسب لطولك وطبيعة طريقك قبل الطلب.',
      icon: 'headset',
    },
  ],
  testimonials: [
    {
      id: 'bt1',
      name: 'ياسر عبد الفتاح',
      role: 'قائد مجموعة عجل · المعادي',
      quote: 'اشتريت Trinx M136 Pro ووصلتني مضبوطة 100%، ثبات الفريم ومكونات شيمانو ممتازين مقابل السعر.',
      metric: 'أكثر من 600 كم قيادة بدون أعطال',
    },
    {
      id: 'bt2',
      name: 'آية الجوهري',
      role: 'مصممة ومشتركة تمارين صباحية',
      quote: 'دراجة Galaxy القابلة للطي حلت لي أزمة الزحمة وبحطها في شنطة العربية في ثواني.',
      metric: 'طي وتنقل يومي للعمل',
    },
    {
      id: 'bt3',
      name: 'محمود سليم',
      role: 'هاوي سباقات طريق · الإسكندرية',
      quote: 'موديل Galaxy RL420 خفيف جداً على الكورنيش والتعامل في التبديل والضمان محترم وسريع.',
      metric: 'توصيل وتجهيز خلال 24 ساعة',
    },
  ],
};

export const CCTV_STORE_PRESET: StoreConfig = {
  presetId: 'cctv',
  storeName: 'رؤية أمان',
  heroTitle: 'كاميرات مراقبة Hikvision و Dahua الأصلية',
  heroDescription:
    'أحدث أنظمة المراقبة الذكية في مصر من Hikvision و Dahua و EZVIZ بدقة 5MP و 4K مع رؤية ليلية ملونة ColorVu وربط مباشر على الموبايل.',
  heroCta: 'تسوّق دلوقتي',
  heroImage: '/src/assets/images/hero_cctv_flagship_1796810525599.jpg',
  categories: [
    {
      id: 'cameras',
      label: 'الكاميرات',
      subtitle: 'كاميرات Hikvision ColorVu و PTZ و EZVIZ واي فاي',
    },
    {
      id: 'lenses',
      label: 'العدسات',
      subtitle: 'عدسات مراقبة متغيرة البعد البؤري و Fisheye 360°',
    },
    {
      id: 'accessories',
      label: 'أجهزة التسجيل',
      subtitle: 'أجهزة تسجيل NVR و DVR وكشافات أمان ذكية',
    },
  ],
  products: [
    {
      id: 'cam-hik-colorvu-5mp',
      name: 'كاميرا Hikvision ColorVu 5MP رؤية ليلية ملونة',
      category: 'cameras',
      categoryLabel: 'الكاميرات',
      price: 1450,
      image: '/src/assets/images/hero_cctv_flagship_1796810525599.jpg',
      shortSpec: 'دقة 5 ميجابكسل · رؤية ليلية ملونة 24/7 · مقاومة للماء IP67',
      description: 'كاميرا مراقبة خارجية أصلية من هيك فيجن تلتقط الألوان بوضوح في الإضاءة المنخفضة مع ميكروفون مدمج.',
      specs: ['تصوير ليلي ملون ColorVu حتى 40 متر', 'هيكل معدني مقاوم للأمطار والأتربة IP67', 'متوافقة مع أجهزة DVR Turbo HD'],
      badge: 'الأكثر طلباً',
    },
    {
      id: 'cam-hik-ptz-360',
      name: 'كاميرا Hikvision PTZ 4MP زوم بصري 25x',
      category: 'cameras',
      categoryLabel: 'الكاميرات',
      price: 6900,
      image: '/src/assets/images/prod_cctv_ptz_dome_1796810526488.jpg',
      shortSpec: 'دوران 360 درجة · زوم بصري 25x · تتبع ذكي للحركة',
      description: 'كاميرا دوم متحركة احترافية للمصانع والمداخل والفيلا بتقريب بصري بعيد المدى وتنبيهات ذكية.',
      specs: ['تقريب بصري 25x لتفاصيل اللوحات', 'رؤية ليلية بالأشعة تحت الحمراء 100 متر', 'دعم PoE لتوصيل الطاقة والبيانات بكابل واحد'],
    },
    {
      id: 'lens-varifocal-cs',
      name: 'عدسة مراقبة Hikvision متغيرة 2.8-12mm',
      category: 'lenses',
      categoryLabel: 'العدسات',
      price: 1650,
      image: '/src/assets/images/prod_cctv_lens_varifocal_1796810526793.jpg',
      shortSpec: 'فتحة عدسة f/1.4 · زوم يدوي دقيق · CS-Mount',
      description: 'عدسة مراقبة احترافية متغيرة البعد البؤري لضبط مجال الرؤية على البوابات ونقاط البيع.',
      specs: ['ضبط مرن بين الزاوية الواسعة والتركيز البعيد', 'دعم دقة 4K وزجاج مضاد للوهج', 'متوافقة مع كاميرات Box الاحترافية'],
    },
    {
      id: 'lens-fisheye-360',
      name: 'عدسة بانورامية Dahua Fisheye 360° للمتاجر',
      category: 'lenses',
      categoryLabel: 'العدسات',
      price: 2450,
      image: '/src/assets/images/prod_cctv_lens_fisheye_1796810526526.jpg',
      shortSpec: 'تغطية شاملة 360 درجة · بدون نقاط عمياء · سطوع ليلي',
      description: 'عدسة بانورامية واسعة الزاوية لتغطية الصالات والمتاجر بكاميرا واحدة فقط بدون أي زوايا ميتة.',
      specs: ['رؤية بانورامية كاملة 360 درجة', 'معالجة تشوه الصورة الرقمية', 'تركيب سريع لكاميرات السقف'],
    },
    {
      id: 'acc-nvr-8ch',
      name: 'جهاز تسجيل شبكي Hikvision 8 قنوات 4K NVR',
      category: 'accessories',
      categoryLabel: 'أجهزة التسجيل',
      price: 4200,
      image: '/src/assets/images/prod_cctv_acc_nvr_1796810527480.jpg',
      shortSpec: '8 قنوات 4K · ضغط H.265+ · دعم تطبيق Hik-Connect',
      description: 'وحدة التسجيل المركزية لإدارة 8 كاميرات شبكية بدقة 4K مع مشاهدة حية واسترجاع سريع من الموبايل.',
      specs: ['مخرج HDMI 4K و VGA للعرض المباشر', 'ضغط فيديو H.265+ لتوفير مساحة الهارد', 'دعم هارد ديسك مراقبة حتى 10 تيرابايت'],
    },
    {
      id: 'acc-ezviz-lc3',
      name: 'كشاف مراقبة ذكي EZVIZ LC3 واي فاي 2K',
      category: 'accessories',
      categoryLabel: 'أجهزة التسجيل',
      price: 3350,
      image: '/src/assets/images/prod_cctv_acc_floodlight_1796810527705.jpg',
      shortSpec: 'إضاءة LED 700 لومن · دقة 2K · صفارة إنذار مدمجة',
      description: 'وحدة أمان ذكية خارجية تجمع بين الكشاف التلقائي وكاميرا مراقبة واي فاي 2K وذاكرة داخلية 32GB.',
      specs: ['كشف أشخاص بالذكاء الاصطناعي وتنبيه فوري', 'تحدث ثنائي الاتجاه عبر الهاتف', 'تخزين مدمج 32GB eMMC مقاوم للماء'],
    },
  ],
  whyUs: [
    {
      id: 'w1',
      title: 'ضمان وكيل رسمي سنتين',
      description: 'جميع كاميرات Hikvision و Dahua و EZVIZ أصلية وبضمان استبدال معتمد في مصر.',
      icon: 'shield',
    },
    {
      id: 'w2',
      title: 'شحن مؤمّن لجميع المحافظات',
      description: 'توصيل سريع خلال 48 ساعة مع تغليف آمن وإمكانية الدفع عند الاستلام.',
      icon: 'truck',
    },
    {
      id: 'w3',
      title: 'ضبط مجاني على الموبايل',
      description: 'فريق الدعم الهندسي يتابع معك ربط جهاز التسجيل بالتطبيق وتحديد الزوايا المناسبة.',
      icon: 'headset',
    },
  ],
  testimonials: [
    {
      id: 't1',
      name: 'مهندس طارق المنشاوي',
      role: 'مدير تشغيل · مستودعات العبور',
      quote: 'كاميرات Hikvision ColorVu ممتازة في الإضاءة الليلية والفرق في وضوح التفاصيل واضح جداً.',
      metric: 'تغطية 100% للمخازن',
    },
    {
      id: 't2',
      name: 'أ. نادية الحسيني',
      role: 'صاحبة سلسلة صيدليات النور',
      quote: 'الربط عبر تطبيق Hik-Connect والتنبيهات الفورية خلتني أتابع الفروع بسهولة من أي مكان.',
      metric: 'متابعة 4 فروع لحظياً',
    },
    {
      id: 't3',
      name: 'كريم عبد السلام',
      role: 'مقاول أنظمة ذكية · القاهرة الجديدة',
      quote: 'الأجهزة أصلية بالكرتونة والأسعار مطابقة للسوق مع التزام كامل في مواعيد التسليم.',
      metric: '15 مشروع تركيب ناجح',
    },
  ],
};

export const SUPERMARKET_STORE_PRESET: StoreConfig = {
  presetId: 'supermarket',
  storeName: 'طازج ماركت',
  heroTitle: 'مقاضي البيت طازجة بأسعار السوق اليوم',
  heroDescription:
    'اطلب منتجات الألبان والأجبان والخضار والفواكه الطازجة والقهوة المحمصة وزيت الزيتون بأفضل أسعار السوبر ماركت في مصر وتوصيل مبرد خلال ساعة.',
  heroCta: 'تسوّق دلوقتي',
  heroImage: '/src/assets/images/sup_fresh_produce_1796811475870.jpg',
  categories: [
    {
      id: 'dairy',
      label: 'الألبان والأجبان',
      subtitle: 'حليب جهينة كامل الدسم وأجبان شيدر طبيعية طازجة',
    },
    {
      id: 'produce',
      label: 'خضار وفواكه',
      subtitle: 'منتجات مزارع مصرية طازجة منتقاة يومياً بعناية',
    },
    {
      id: 'grocery',
      label: 'بقالة وقهوة',
      subtitle: 'زيت زيتون بكر ممتاز وقهوة عربية وتركية محمصة طازجاً',
    },
  ],
  products: [
    {
      id: 'sup-juhayna-milk-pack',
      name: 'حليب جهينة كامل الدسم 1 لتر (عبوة 6 لتر)',
      category: 'dairy',
      categoryLabel: 'الألبان والأجبان',
      price: 315,
      image: '/src/assets/images/sup_dairy_pack_1796811475054.jpg',
      shortSpec: 'سعر العبوة 52.5 ج.م · طبيعي 100% · صلاحية حديثة',
      description: 'كرتونة حليب جهينة كامل الدسم 6 عبوات × 1 لتر، طبيعي بدون مواد حافظة وغني بالكالسيوم.',
      specs: ['6 عبوات سعة 1 لتر للعائلة', 'تاريخ إنتاج حديث وحفظ مبرد', 'غني بالبروتين والكالسيوم'],
      badge: 'الأكثر طلباً',
    },
    {
      id: 'sup-cheddar-cheese',
      name: 'جبنة شيدر طبيعية مستوردة قالب 500 جم',
      category: 'dairy',
      categoryLabel: 'الألبان والأجبان',
      price: 225,
      image: '/src/assets/images/sup_dairy_pack_1796811475054.jpg',
      shortSpec: 'ألبان طبيعية 100% · بدون زيوت نباتية · 500 جم',
      description: 'جبنة شيدر طبيعية عالية الجودة مثالية للسندوتشات والطهي والوجبات العائلية.',
      specs: ['خالية من الزيوت المهدرجة', 'تغليف محكم يحفظ الطراوة', 'وزن صافي 500 جرام'],
    },
    {
      id: 'sup-fruit-veg-crate',
      name: 'صندوق فواكه وخضروات المزرعة الطازجة 5 كجم',
      category: 'produce',
      categoryLabel: 'خضار وفواكه',
      price: 245,
      image: '/src/assets/images/sup_fresh_produce_1796811475870.jpg',
      shortSpec: 'تفاح أحمر، برتقال، طماطم، خيار، فلفل ألوان · فرز أول',
      description: 'تشكيلة طازجة مقطوفة صباحاً من أجود فواكه وخضروات الموسم بتغليف يحافظ على النضارة.',
      specs: ['فرز يدوي حبة بحبة يومياً', 'توصيل مبرد يحافظ على القرمشة', 'ضمان استبدال فوري عند الاستلام'],
      badge: 'طازج اليوم',
    },
    {
      id: 'sup-olive-oil-500',
      name: 'زيت زيتون بكر ممتاز عصرة أولى على البارد 500 مل',
      category: 'grocery',
      categoryLabel: 'بقالة وقهوة',
      price: 420,
      image: '/src/assets/images/sup_grocery_gourmet_1796811476262.jpg',
      shortSpec: 'عصر على البارد · زجاجة داكنة · حموضة أقل من 0.4%',
      description: 'زيت زيتون مصري بكر ممتاز من أجود مزارع سيناء ومطروح، نقي وطبيعي للسلطات والطهي الصحي.',
      specs: ['زجاجة داكنة تحفظ النكهة والقيمة الغذائية', 'غني بمضادات الأكسدة الطبيعية', 'سعة 500 مل'],
    },
    {
      id: 'sup-arabic-coffee-250',
      name: 'بن عربي وتركي محمص طازج (أبو عوف / خلطة فاخرة) 250 جم',
      category: 'grocery',
      categoryLabel: 'بقالة وقهوة',
      price: 215,
      image: '/src/assets/images/sup_grocery_gourmet_1796811476262.jpg',
      shortSpec: 'تحميص وسط أسبوعي · عبوة محكمة · 250 جم',
      description: 'بن فاخر محمص ومطحون أسبوعياً بقوام كريمي ورائحة غنية لمزاج القهوة الصباحي.',
      specs: ['حبوب أرابيكا منتقاة', 'كيس محكم بصمام حفظ النكهة', 'وزن صافي 250 جرام'],
    },
  ],
  whyUs: [
    {
      id: 'sw1',
      title: 'ضمان الطزاجة والجودة',
      description: 'نضمن استبدال أو استرجاع أي منتج طازج فوراً إذا لم يطابق توقعاتك عند الاستلام.',
      icon: 'shield',
    },
    {
      id: 'sw2',
      title: 'توصيل مبرد خلال ساعة',
      description: 'أسطول توصيل مجهز بثلاجات متنقلة يضمن وصول الألبان والخضروات بأعلى جودة.',
      icon: 'truck',
    },
    {
      id: 'sw3',
      title: 'أسعار السوبر ماركت اليومية',
      description: 'نحدث الأسعار يومياً وفق السوق المصري بدون أي زيادات مفاجئة.',
      icon: 'headset',
    },
  ],
  testimonials: [
    {
      id: 'st1',
      name: 'منى الشاذلي',
      role: 'ربة منزل · المعادي',
      quote: 'المقاضي بتوصلني في أقل من ساعة والخضار واللبن دايماً طازجين بأسعار ممتازة.',
      metric: 'توفير 3 ساعات تسوق أسبوعياً',
    },
    {
      id: 'st2',
      name: 'شريف أبو المجد',
      role: 'شيف ومؤسس مطبخ سحابة',
      quote: 'الاعتماد على طازج ماركت في الجبن الشيدر وزيت الزيتون وفر علينا وقت ومجهود كبير.',
      metric: 'طلبات منتظمة أسبوعياً',
    },
    {
      id: 'st3',
      name: 'د. سلمى فؤاد',
      role: 'طبيبة · مدينة نصر',
      quote: 'تنظيم الأقسام وسهولة تعديل الكميات في السلة ممتاز، والتوصيل في الموعد بالضبط.',
      metric: 'أكثر من 20 طلب مكتمل',
    },
  ],
};

export const ELECTRONICS_STORE_PRESET: StoreConfig = {
  presetId: 'electronics',
  storeName: 'تيك نبض',
  heroTitle: 'أحدث الأجهزة الذكية بأفضل سعر في مصر',
  heroDescription:
    'هواتف Apple و Samsung الأصلية، أجهزة لابتوب Lenovo للعمل والدراسة، وسماعات Anker Soundcore بعزل الضوضاء مع ضمان الوكيل المعتمد.',
  heroCta: 'تسوّق دلوقتي',
  heroImage: '/src/assets/images/elec_smartphone_pro_1796811476613.jpg',
  categories: [
    {
      id: 'phones',
      label: 'الهواتف الذكية',
      subtitle: 'أجهزة iPhone و Samsung 5G بضمان الوكيل في مصر',
    },
    {
      id: 'laptops',
      label: 'أجهزة اللابتوب',
      subtitle: 'لابتوبات Lenovo الحديثة للمبرمجين والطلاب والشركات',
    },
    {
      id: 'audio',
      label: 'الصوتيات',
      subtitle: 'سماعات Anker Soundcore اللاسلكية بعزل الضوضاء',
    },
  ],
  products: [
    {
      id: 'el-iphone-15',
      name: 'هاتف Apple iPhone 15 سعة 128GB 5G',
      category: 'phones',
      categoryLabel: 'الهواتف الذكية',
      price: 50500,
      image: '/src/assets/images/elec_smartphone_pro_1796811476613.jpg',
      shortSpec: 'شاشة Super Retina XDR · معالج A16 Bionic · كاميرا 48MP',
      description: 'النسخة الرسمية في مصر بضمان معتمد، كاميرا رئيسية 48 ميجابكسل ومنفذ USB-C وشاشة عالية السطوع.',
      specs: ['سعة تخزين 128 جيجابايت فائقة السرعة', 'تصميم زجاجي وألمنيوم مقاوم للماء IP68', 'بطارية تدوم طوال اليوم مع شحن سريع'],
      badge: 'الأكثر مبيعاً',
    },
    {
      id: 'el-lenovo-ideapad',
      name: 'لابتوب Lenovo IdeaPad Slim 3 i5-13420H رام 16GB',
      category: 'laptops',
      categoryLabel: 'أجهزة اللابتوب',
      price: 24900,
      image: '/src/assets/images/elec_laptop_pro_1796811477334.jpg',
      shortSpec: 'Core i5 الجيل 13 · رام 16GB · هارد SSD 512GB · 15.6" FHD',
      description: 'لابتوب عملي سريع وخفيف الوزن مثالي للبرمجة والجامعة والعمل المكتبي مع شاشة FHD مضادة للانعكاس.',
      specs: ['معالج Intel Core i5 سريع متعددة المهام', 'رام 16GB DDR5 وهارد 512GB NVMe SSD', 'لوحة مفاتيح كاملة وإضاءة خلفية مريحة'],
      badge: 'قيمة مقابل السعر',
    },
    {
      id: 'el-soundcore-space-one',
      name: 'سماعة رأس Anker Soundcore Space One ANC',
      category: 'audio',
      categoryLabel: 'الصوتيات',
      price: 3250,
      image: '/src/assets/images/elec_headphones_anc_1796811477424.jpg',
      shortSpec: 'عزل ضوضاء متكيف 98% · بطارية 40 ساعة · دعم LDAC',
      description: 'سماعة رأس لاسلكية من أنكر بتجربة صوت Hi-Res غنية وعزل قوي للضوضاء أثناء المواصلات والعمل.',
      specs: ['تشغيل حتى 40 ساعة مع تفعيل ANC', 'شحن سريع 5 دقائق يمنحك 4 ساعات تشغيل', 'وسائد أذن مريحة وعزل مثالي للمكالمات'],
    },
  ],
  whyUs: [
    {
      id: 'ew1',
      title: 'ضمان وكيل معتمد في مصر',
      description: 'جميع الهواتف واللابتوبات أصلية ومختومة بفاتورة ضريبية وضمان رسمي.',
      icon: 'shield',
    },
    {
      id: 'ew2',
      title: 'شحن مؤمّن وسريع',
      description: 'تغليف مزدوج وتوصيل مؤمّن لجميع المحافظات مع معاينة قبل الاستلام.',
      icon: 'truck',
    },
    {
      id: 'ew3',
      title: 'دعم واستبدال مرن',
      description: 'فريق تقني جاهز لمساعدتك في الإعداد ونقل البيانات مجاناً.',
      icon: 'headset',
    },
  ],
  testimonials: [
    {
      id: 'et1',
      name: 'زياد الشافعي',
      role: 'مطور برمجيات',
      quote: 'لابتوب Lenovo IdeaPad وصلني في نفس اليوم بسعر أقل من المولات وبتغليف ممتاز.',
      metric: 'شحن خلال 6 ساعات',
    },
    {
      id: 'et2',
      name: 'هنا وجدي',
      role: 'مصممة جرافيك',
      quote: 'سماعة Soundcore Space One فرقت معايا جداً في الشغل من الكافيهات وعزلها ممتاز.',
      metric: '40 ساعة عمل متواصلة',
    },
    {
      id: 'et3',
      name: 'عمر الدسوقي',
      role: 'صانع محتوى تقني',
      quote: 'الأسعار حقيقية ومطابقة للسوق المصري مع فاتورة وضمان رسمي.',
      metric: 'تقييم تجربة الشراء 5/5',
    },
  ],
};

export const STORE_PRESETS: Record<'bikes' | 'cctv' | 'supermarket' | 'electronics', StoreConfig> = {
  bikes: BIKES_STORE_PRESET,
  cctv: CCTV_STORE_PRESET,
  supermarket: SUPERMARKET_STORE_PRESET,
  electronics: ELECTRONICS_STORE_PRESET,
};

const STORE_CONFIG_STORAGE_KEY = 'laqta_active_store_config_v4';

function ensureM007First(cfg: StoreConfig): StoreConfig {
  if (cfg.presetId !== 'bikes') return cfg;
  const m007 = PRODUCTS.find((p) => p.id === 'bike-trinx-m007');
  if (!m007) return cfg;
  const without = cfg.products.filter((p) => p.id !== 'bike-trinx-m007');
  if (cfg.products[0]?.id === 'bike-trinx-m007') return cfg;
  return { ...cfg, products: [m007, ...without] };
}

export function loadSavedStoreConfig(): StoreConfig {
  try {
    const raw = localStorage.getItem(STORE_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoreConfig;
      if (parsed && parsed.storeName && Array.isArray(parsed.products) && parsed.categories?.length === 3) {
        return ensureM007First(parsed);
      }
    }
  } catch {
    // ignore invalid cache
  }
  return BIKES_STORE_PRESET;
}

export function saveStoreConfig(config: StoreConfig): void {
  localStorage.setItem(STORE_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export async function fetchRemoteStoreConfig(): Promise<StoreConfig | null> {
  try {
    const res = await fetch('/api/store-config', { cache: 'no-store' });
    if (res.ok) {
      const json = (await res.json()) as { config?: StoreConfig | null };
      const cfg = json?.config;
      if (cfg && cfg.storeName && Array.isArray(cfg.products) && cfg.categories?.length === 3) {
        const normalized = ensureM007First(cfg);
        saveStoreConfig(normalized);
        return normalized;
      }
    }
  } catch {
    // fallback below
  }

  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('store_settings')
    .select('config')
    .eq('id', 'default')
    .maybeSingle();

  if (error || !data?.config) return null;
  const cfg = data.config as StoreConfig;
  if (cfg && cfg.storeName && Array.isArray(cfg.products) && cfg.categories?.length === 3) {
    saveStoreConfig(cfg);
    return cfg;
  }
  return null;
}

export async function persistStoreConfig(
  config: StoreConfig,
  user: AuthUser | null
): Promise<{ error: string | null }> {
  if (!isAdminUser(user) || !user) {
    return { error: 'غير مصرح لك بتعديل نشاط المتجر.' };
  }

  saveStoreConfig(config);

  try {
    const res = await fetch('/api/store-config', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-user-email': user.email,
      },
      body: JSON.stringify({ config }),
    });
    if (res.status === 403) {
      return { error: 'غير مصرح لك بتعديل نشاط المتجر.' };
    }
    if (!res.ok && res.status >= 400 && res.status < 500) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: string };
      return { error: errJson.error || 'تعذر حفظ إعدادات المتجر.' };
    }
  } catch {
    // ignore network error if offline/static; local cache still saved
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('store_settings').upsert(
      {
        id: 'default',
        admin_email: ADMIN_EMAIL,
        config,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (error) {
      return { error: 'تعذر حفظ إعدادات المتجر في قاعدة البيانات، تأكد من صلاحيات الأدمن.' };
    }
  }

  return { error: null };
}
