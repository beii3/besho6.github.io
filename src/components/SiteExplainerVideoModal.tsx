import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Save,
  Square,
  Trash2,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { CategoryMeta, ThemePalette } from '../types';
import {
  DEFAULT_THEME_PALETTE,
  getContrastInk,
  hexToCommaRgb,
} from '../lib/themePalette';

interface SiteExplainerVideoModalProps {
  open: boolean;
  storeName: string;
  categories: [CategoryMeta, CategoryMeta, CategoryMeta];
  palette?: ThemePalette;
  isOwner?: boolean;
  userEmail?: string;
  autoDownload?: boolean;
  onAutoDownloadHandled?: () => void;
  onClose: () => void;
}

interface SavedVideoMeta {
  exists: boolean;
  sizeBytes?: number;
  updatedAt?: string;
  source?: string;
}

type EgyptianVoiceId = 'Charon';

const EGYPTIAN_MALE_VOICE: EgyptianVoiceId = 'Charon';

type VisualType =
  | 'auth_gate'
  | 'hero_settings'
  | 'categories'
  | 'search_budget'
  | 'size_compare'
  | 'product_detail'
  | 'cart_coupon'
  | 'checkout_shipping'
  | 'orders_invoice'
  | 'support_profile'
  | 'owner_controls'
  | 'tree_3d';

interface VideoChapter {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  highlights: string[];
  narration: string;
  visualType: VisualType;
}

interface CachedAudioClip {
  blobUrl: string;
  arrayBuffer: ArrayBuffer;
  durationSec: number;
}

type VideoAspectMode = '16:9';
type VideoQualityMode = 'compact';

// 12 chapters × 10 seconds = 120 seconds (2:00 full walkthrough)
const FALLBACK_CHAPTER_SEC = 10.0;

// WebAudio studio ambient soundtrack + transition chimes for both live preview and MP4 export
function scheduleStudioMusicBed(
  ctx: BaseAudioContext,
  destination: AudioNode,
  startTime: number,
  totalSec: number,
  chapterSecList: number[],
  masterGainValue: number
): void {
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(masterGainValue, startTime);
  masterGain.connect(destination);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1150, startTime);
  filter.connect(masterGain);

  // Warm ambient progression (Cmaj9 -> Am9 -> Fmaj7 -> G6)
  const chords = [
    [261.63, 329.63, 392.0, 493.88],
    [220.0, 261.63, 329.63, 493.88],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
  ];

  const chordDur = 4.0;
  let chordIdx = 0;
  for (let t = 0; t < totalSec; t += chordDur) {
    const dur = Math.min(chordDur, totalSec - t);
    if (dur < 0.25) break;
    const notes = chords[chordIdx % chords.length];
    const absStart = startTime + t;
    const absEnd = absStart + dur;

    for (let n = 0; n < notes.length; n += 1) {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = n === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(notes[n], absStart);

      const peak = n === 0 ? 0.18 : 0.11;
      const attack = Math.min(0.65, dur * 0.25);
      const release = Math.min(0.75, dur * 0.3);
      noteGain.gain.setValueAtTime(0.0001, absStart);
      noteGain.gain.linearRampToValueAtTime(peak, absStart + attack);
      noteGain.gain.setValueAtTime(peak, Math.max(absStart + attack, absEnd - release));
      noteGain.gain.linearRampToValueAtTime(0.0001, absEnd);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(absStart);
      osc.stop(absEnd + 0.05);
    }
    chordIdx += 1;
  }

  // Subtle crystalline chime on chapter transitions
  let chCursor = 0;
  for (let c = 0; c < chapterSecList.length; c += 1) {
    const absChime = startTime + chCursor;
    if (absChime < startTime + totalSec - 0.3) {
      const chimeOsc = ctx.createOscillator();
      const chimeGain = ctx.createGain();
      chimeOsc.type = 'sine';
      chimeOsc.frequency.setValueAtTime(c % 2 === 0 ? 880 : 1046.5, absChime);
      chimeGain.gain.setValueAtTime(0.0001, absChime);
      chimeGain.gain.linearRampToValueAtTime(0.14, absChime + 0.03);
      chimeGain.gain.exponentialRampToValueAtTime(0.0001, absChime + 0.55);
      chimeOsc.connect(chimeGain);
      chimeGain.connect(masterGain);
      chimeOsc.start(absChime);
      chimeOsc.stop(absChime + 0.6);
    }
    chCursor += chapterSecList[c] || FALLBACK_CHAPTER_SEC;
  }
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapArabicLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawPointerCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  clickPhase: number,
  accent: string,
  ink: string
) {
  ctx.save();
  const ripple = Math.max(0, Math.min(1, clickPhase));
  if (ripple > 0 && ripple < 1) {
    ctx.beginPath();
    ctx.arc(x, y, 8 + ripple * 28, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = (1 - ripple) * 0.78;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(6, 17);
  ctx.lineTo(12, 26);
  ctx.lineTo(16, 24);
  ctx.lineTo(10, 15);
  ctx.lineTo(18, 15);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const SiteExplainerVideoModal: React.FC<SiteExplainerVideoModalProps> = ({
  open,
  storeName,
  categories,
  palette = DEFAULT_THEME_PALETTE,
  isOwner = false,
  userEmail = '',
  autoDownload = false,
  onAutoDownloadHandled,
  onClose,
}) => {
  const chapters: VideoChapter[] = useMemo(
    () => [
      {
        id: 'auth-guest',
        badge: '01 · البداية والدخول أو وضع الضيف',
        title: `من الصفر: سجل دخولك أو ادخل كضيف`,
        subtitle:
          'أول ما تفتح الموقع تقدر تسجل دخول بحسابك أو بجوجل، أو تجرب المتجر في وضع الضيف للتصفح فقط',
        highlights: [
          'تسجيل دخول سريع بالبريد أو حساب جوجل أو إنشاء حساب جديد في ثوانٍ',
          'وضع الدخول كضيف: استكشف كل المنتجات والأسعار والمواصفات بحرية كاملة',
          'حماية الطلبات: الشراء وإضافة المنتجات للعربة متاح بعد تسجيل الدخول فقط',
        ],
        narration: `أهلاً بيكم في جولة كاملة لمدة دقيقتين جوه ${storeName}! من أول ثانية بتفتح فيها الموقع، تقدر تسجل دخول بالإيميل أو بجوجل أو تعمل حساب جديد، وكمان تقدر تختار الدخول كضيف علشان تتفرج على كل المنتجات والأسعار، ولما تحب تشتري تسجل دخولك في لحظة.`,
        visualType: 'auth_gate',
      },
      {
        id: 'hero-settings',
        badge: '02 · الواجهة الرئيسية والإعدادات',
        title: 'تصميم متناسق وقائمة إعدادات ذكية',
        subtitle:
          'شريط علوي مرتب في مستوى واحد مع زر الإعدادات جنب اسمك وصورتك للتحكم في الإضاءة والثلج',
        highlights: [
          'ألوان مريحة للعين ومتناسقة بين الخلفيات والبطاقات وصور المنتجات',
          'زر الإعدادات بجانب اسمك وصورتك يجمع الوضع الليلي والنهاري وتساقط الثلج',
          'زر مباشر لفيديو الشرح للوصول لكل مميزات المتجر في أي وقت',
        ],
        narration:
          'أول ما تدخل الصفحة الرئيسية، هتلاقي التصميم كله متناسق ومريح للعين، والشريط اللي فوق مرتب في سطر واحد، وجنب اسمك وصورتك هتلاقي زرار الإعدادات اللي بتتحكم منه في الوضع الليلي والنهاري وتساقط التلج الشتوي في المتصفح.',
        visualType: 'hero_settings',
      },
      {
        id: 'categories',
        badge: '03 · التصنيفات والأقسام الرئيسية',
        title: 'تصفح سريع حسب القسم أو المفضلة',
        subtitle:
          'أقسام منظمة تعرض عدد المنتجات في كل تصنيف مع تصفية فورية وقائمة مفضلة خاصة بك',
        highlights: [
          `الأقسام المتوفرة حالياً: ${categories.map((c) => c.label).join(' · ')}`,
          'أزرار تصفية سريعة للتنقل بين الكل أو قسم محدد بضغطة واحدة',
          'زر المفضلة على كل منتج لحفظ اختياراتك والرجوع لها بسهولة لاحقاً',
        ],
        narration: `تحت الواجهة الرئيسية على طول هتلاقي التصنيفات الرئيسية للمتجر، وكل قسم مكتوب عليه عدد منتجاته. تقدر تفلتر بين الأقسام بضغطة واحدة أو تضغط على قلب المفضلة علشان تحفظ أي منتج عجبك وترجعله في أي وقت.`,
        visualType: 'categories',
      },
      {
        id: 'search-budget',
        badge: '04 · البحث الفوري ونطاق الميزانية',
        title: 'ابحث بالمواصفات وحدد ميزانيتك بدقة',
        subtitle:
          'شريط بحث لحظي مع منزلق ميزانية مزدوج وترتيب تلقائي من الأقل للأعلى سعراً أو العكس',
        highlights: [
          'بحث فوري بالاسم أو الموديل أو المواصفات مثل المقاس أو الفئة',
          'تحديد أقل وأعلى سعر يناسب ميزانيتك بالسوق المصري عبر شريط السعر المزدوج',
          'ترتيب ذكي للنتائج مع زر إعادة ضبط جميع الفلاتر بضغطة واحدة',
        ],
        narration:
          'وعلشان ما تتوهش في المنتجات، عندك بحث فوري يشتغل وأنت بتكتب بالاسم أو الموديل أو المواصفات، وتحته شريط ميزانية مزدوج تحدد بيه السعر من كذا لكذا بالظبط، وترتب الأسعار من الأرخص للأغلى بضغطة واحدة.',
        visualType: 'search_budget',
      },
      {
        id: 'size-compare',
        badge: '05 · حاسبة المقاس والمقارنة',
        title: 'اختار مقاسك الصح وقارن حتى 3 منتجات',
        subtitle:
          'حاسبة ذكية تقترح مقاس العجلة المناسب لطولك وأسلوب قيادتك مع جدول مقارنة شامل جنباً إلى جنب',
        highlights: [
          'حدد طولك بالسنتيمتر ونوع القيادة لتحصل فوراً على مقاس العجلة والفريم المناسبين',
          'فلترة بضغطة واحدة لعرض الدراجات المطابقة لمقاسك الموصى به',
          'مقارنة حتى 3 منتجات في السعر والمواصفات والتقييمات والتوفر في شاشة واحدة',
        ],
        narration:
          'ولو بتختار عجلة ومحتار في المقاس، حاسبة المقاس الذكية بتاخد طولك ونوع طريقك وتطلعلك أنسب مقاس عجلة وفريم وتعرضهم لك فوراً. وكمان تقدر تختار لحد تلات منتجات وتفتح شاشة المقارنة علشان تشوف المواصفات والأسعار جنب بعض.',
        visualType: 'size_compare',
      },
      {
        id: 'product-detail',
        badge: '06 · تفاصيل المنتج والتقييمات',
        title: 'معاينة كاملة ومقاس ولون وواتساب',
        subtitle:
          'افتح أي منتج لتحديد المقاس واللون وقراءة تقييمات العملاء أو مشاركة الرابط والاستفسار على واتساب',
        highlights: [
          'اختيار المقاس واللون المتاحين للمنتج قبل الإضافة لعربة التسوق',
          'مشاركة ونسخ رابط المنتج مباشرة أو فتح محادثة واتساب جاهزة باسم المنتج',
          'تقييمات النجوم وآراء حقيقية من العملاء وإمكانية إضافة تقييمك بعد تسجيل الدخول',
        ],
        narration:
          'ولما تفتح تفاصيل أي منتج، هتلاقي المواصفات كاملة واختيار المقاس واللون المتاحين، وكمان زرار نسخ ومشاركة الرابط مع أصحابك، وزرار واتساب للاستفسار الفوري، ده غير آراء وتقييمات العملاء اللي جربوا المنتج قبلك.',
        visualType: 'product_detail',
      },
      {
        id: 'cart-coupon',
        badge: '07 · عربة التسوق وكوبونات الخصم',
        title: 'سلة ذكية متزامنة وكوبونات توفير',
        subtitle:
          'بعد تسجيل الدخول تُحفظ منتجاتك تلقائياً في حسابك مع دعم تطبيق أكواد الخصم الترويجية',
        highlights: [
          'التحكم في الكميات أو حذف المنتجات مع حساب الإجمالي لحظياً',
          'إدخال كوبون الخصم مثل WELCOME10 وتطبيق التخفيض مباشرة على الإجمالي',
          'في وضع الضيف تُغلق عملية الشراء مع توجيه سريع لتسجيل الدخول وإتمام الطلب',
        ],
        narration:
          'دلوقتي بعد ما سجلت دخولك وأضفت منتجاتك، عربة التسوق الذكية بتتحفظ تلقائي على حسابك من أي جهاز. تقدر تزود الكمية أو تقللها، وتكتب كوبون خصم زي ويلكم عشرة وتاخد خصمك في نفس اللحظة.',
        visualType: 'cart_coupon',
      },
      {
        id: 'checkout-shipping',
        badge: '08 · الشحن للمحافظات وإتمام الطلب',
        title: 'تغطية لكل المحافظات والدفع عند الاستلام',
        subtitle:
          'اختر محافظتك ليظهر مصروف الشحن وموعد التوصيل المتوقع مع شحن مجاني للطلبات المؤهلة',
        highlights: [
          'قائمة كاملة بمحافظات مصر مع عرض مدة التوصيل وتكلفة الشحن لكل محافظة',
          'شحن مجاني تلقائياً بمجرد وصول قيمة طلبك للحد المحدد',
          'إدخال عنوانك ورقم الموبايل وملاحظات التوصيل مع الدفع عند الاستلام بعد المعاينة',
        ],
        narration:
          'وفي خطوة إتمام الطلب، بتكتب بياناتك وتختار محافظتك علشان يظهرلك سعر الشحن وميعاد الوصول المتوقع، ولو عديت الحد المحدد بتاخد شحن مجاني تلقائي، والأهم إن الدفع عند الاستلام بعد ما تعاين منتجك بنفسك.',
        visualType: 'checkout_shipping',
      },
      {
        id: 'orders-invoice',
        badge: '09 · متابعة الطلبات وفاتورة PDF',
        title: 'تتبع لحظي لشحنتك وإعادة الطلب بضغطة',
        subtitle:
          'من قائمة حسابك افتح طلباتي لمتابعة حالة الشحن لحظة بلحظة أو طباعة الفاتورة الإلكترونية',
        highlights: [
          'تتبع مراحل الطلب: طلب جديد، تم التأكيد، جاري الشحن، تم التسليم',
          'إعادة طلب نفس المنتجات بضغطة واحدة أو إلغاء الطلب قبل خروجه للشحن',
          'فاتورة إلكترونية احترافية باسم المتجر جاهزة للطباعة أو الحفظ بصيغة PDF',
        ],
        narration:
          'وبعد تأكيد الطلب، تقدر تفتح صفحة طلباتي من قائمة حسابك وتتابع شحنتك خطوة بخطوة من أول ما يتأكد لحد ما يوصلك. وكمان تقدر تطبع فاتورة إلكترونية شاملة أو تحفظها بي دي إف، أو تعيد نفس الطلب تاني بضغطة واحدة.',
        visualType: 'orders_invoice',
      },
      {
        id: 'support-profile',
        badge: '10 · الدعم المباشر والملف الشخصي',
        title: 'تواصل لحظي مع الإدارة وتعديل حسابك',
        subtitle:
          'شات دعم فوري مع صاحب المتجر للرد على استفساراتك وتعديل اسمك وصورتك الشخصية في أي وقت',
        highlights: [
          'محادثة دعم مباشر فورية بالرسائل والوقت الحقيقي بين العميل وصاحب المتجر',
          'الاتصال الهاتفي المباشر برقم خدمة العملاء المتاح في الفوتر والطلبات',
          'تعديل اسمك وصورتك الشخصية بسهولة مع انعكاس التغيير فوراً في الموقع والشجرة',
        ],
        narration:
          'ولو عندك أي استفسار، شات الدعم المباشر بيوصلك بصاحب المتجر فوراً في محادثة حية، وكمان تقدر تعدل اسمك وصورتك من الملف الشخصي علشان تتحدث بياناتك في كل مكان في الموقع تلقائي.',
        visualType: 'support_profile',
      },
      {
        id: 'owner-controls',
        badge: '11 · لوحة تحكم المالك الحصرية',
        title: 'أدوات صاحب المتجر: الألوان والنشاط والمبيعات',
        subtitle:
          'مزايا حصرية تظهر للأونر فقط داخل الإعدادات لإدارة ألوان المتجر ونوع النشاط والطلبات',
        highlights: [
          'أزرار ألوان المتجر وتغيير النشاط التجاري تظهر في الإعدادات لصاحب المتجر فقط',
          'تبديل كامل للمتجر بين دراجات أو كاميرات مراقبة أو سوبر ماركت أو إلكترونيات',
          'إدارة المنتجات والكوبونات وحالات الطلبات مع تقارير المبيعات والمحافظات',
        ],
        narration:
          'أما صاحب المتجر فليه مميزات خاصة بتظهرله هو بس جوه الإعدادات: يقدر يغير ألوان الموقع كله لكل الزوار، ويبدل النشاط التجاري بين الدراجات أو الكاميرات أو السوبر ماركت أو الإلكترونيات، ويتابع المبيعات والطلبات من لوحة الإدارة.',
        visualType: 'owner_controls',
      },
      {
        id: 'tree-3d',
        badge: '12 · الخاتمة: شجرة الزوار 3D التفاعلية',
        title: 'اسمك وصورتك على شجرة المتجر ثلاثية الأبعاد',
        subtitle:
          'في ختام الموقع شجرة شتوية 3D تدور 360 درجة وتحمل أسماء وصور كل الأصدقاء والزوار',
        highlights: [
          'تُضاف صورتك واسمك تلقائياً كزينة مضيئة على الشجرة بمجرد تسجيل دخولك',
          'لف الشجرة يميناً ويساراً 360 درجة لمشاهدة كل الأصدقاء وزوار المتجر',
          'تتحدث صورتك واسمك على الشجرة لحظياً بمجرد تعديل ملفك الشخصي',
        ],
        narration:
          'وفي آخر رحلتنا جوه الموقع، هتنزل تحت تلاقي شجرة الزوار ثلاثية الأبعاد اللي بتلف تلتماية وستين درجة! كل زائر بيسجل دخوله بيظهر اسمه وصورته تلقائي عليها، وأي تعديل في ملفك الشخصي بيتحدث فوراً على الشجرة. يلا سجل دخولك أو جرب وضع الضيف دلوقتي!',
        visualType: 'tree_3d',
      },
    ],
    [storeName, categories]
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, CachedAudioClip>>(new Map());
  const inFlightTtsRef = useRef<Map<string, Promise<CachedAudioClip | null>>>(new Map());

  const [isPlaying, setIsPlaying] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [sceneTime, setSceneTime] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [selectedVoice] = useState<EgyptianVoiceId>(EGYPTIAN_MALE_VOICE);
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [chapterDurations, setChapterDurations] = useState<number[]>(() =>
    Array(12).fill(FALLBACK_CHAPTER_SEC)
  );
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [savedMeta, setSavedMeta] = useState<SavedVideoMeta>({ exists: false });
  const [loadingSavedMeta, setLoadingSavedMeta] = useState(false);
  const [ownerStudioMode, setOwnerStudioMode] = useState(false);
  const [isMicRecording, setIsMicRecording] = useState(false);
  const [micRecordSec, setMicRecordSec] = useState(0);
  const [savingToSite, setSavingToSite] = useState(false);

  const isPlayingRef = useRef(true);
  const activeIdxRef = useRef(0);
  const sceneTimeRef = useRef(0);
  const durationsRef = useRef<number[]>(Array(12).fill(FALLBACK_CHAPTER_SEC));
  const voiceEnabledRef = useRef(true);
  const selectedVoiceRef = useRef<EgyptianVoiceId>(EGYPTIAN_MALE_VOICE);
  const currentPlayingKeyRef = useRef<string | null>(null);
  const waitingAudioRef = useRef(false);
  const postAudioHoldRef = useRef(0);
  const ttsQuotaBlockedRef = useRef(false);
  const liveBedCtxRef = useRef<AudioContext | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRecorderRef = useRef<MediaRecorder | null>(null);
  const micAudioCtxRef = useRef<AudioContext | null>(null);
  const micTimerRef = useRef<number | null>(null);
  const micDrawTimerRef = useRef<number | null>(null);
  const micChunksRef = useRef<BlobPart[]>([]);
  const micCancelledRef = useRef(false);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
  }, [voiceEnabled]);

  useEffect(() => {
    durationsRef.current = chapterDurations;
  }, [chapterDurations]);

  const snowSeeds = useMemo(
    () =>
      Array.from({ length: 44 }, (_, idx) => ({
        x: ((idx * 173) % 1280) / 1280,
        yOffset: ((idx * 251) % 720) / 720,
        r: 1.4 + (idx % 4) * 0.85,
        speed: 0.04 + (idx % 5) * 0.014,
        warm: idx % 3 === 0,
      })),
    []
  );

  const bokehOrbs = useMemo(
    () =>
      Array.from({ length: 6 }, (_, idx) => ({
        x: 120 + idx * 210,
        y: 160 + (idx % 2) * 260,
        r: 90 + (idx % 3) * 45,
        phase: idx * 1.1,
      })),
    []
  );

  const stopLiveSpeechAndBed = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speech synthesis errors
      }
    }
    if (liveBedCtxRef.current) {
      void liveBedCtxRef.current.close().catch(() => undefined);
      liveBedCtxRef.current = null;
    }
  };

  const stopAudioPlayback = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.pause();
      audio.currentTime = 0;
    }
    stopLiveSpeechAndBed();
    currentPlayingKeyRef.current = null;
    waitingAudioRef.current = false;
    postAudioHoldRef.current = 0;
  };

  const ensureUnlockedAudio = () => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    try {
      if (!liveBedCtxRef.current || liveBedCtxRef.current.state === 'closed') {
        const ctx = new AudioContext();
        liveBedCtxRef.current = ctx;
        scheduleStudioMusicBed(ctx, ctx.destination, ctx.currentTime, 130, [10], 0.045);
      }
      if (liveBedCtxRef.current.state === 'suspended') {
        void liveBedCtxRef.current.resume().catch(() => undefined);
      }
    } catch {
      // ignore AudioContext restriction until click
    }
  };

  const playLiveStudioChimeAndBed = () => {
    ensureUnlockedAudio();
  };

  const speakArabicFallback = (chapterIdx: number) => {
    const ch = chapters[chapterIdx];
    if (!ch || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      const arabicVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ar'));
      if (arabicVoices.length === 0) {
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(ch.narration);
      const isFemaleName = (name: string) =>
        /(hoda|salma|laila|zariyah|amina|mariam|female|woman|rana|fatima)/i.test(name);
      const isMaleName = (name: string) =>
        /(shakir|maged|tarik|naayf|hamed|male|man|hassan|omar|khaled|karim)/i.test(name);

      const maleEgyptianVoice =
        arabicVoices.find((v) => v.lang.toLowerCase().startsWith('ar-eg') && isMaleName(v.name)) ||
        arabicVoices.find((v) => isMaleName(v.name)) ||
        arabicVoices.find((v) => v.lang.toLowerCase().startsWith('ar-eg') && !isFemaleName(v.name)) ||
        arabicVoices.find((v) => !isFemaleName(v.name)) ||
        arabicVoices[0];

      if (maleEgyptianVoice) utter.voice = maleEgyptianVoice;
      utter.lang = maleEgyptianVoice?.lang || 'ar-EG';
      // نبرة رجالية هادئة ورزينة وواضحة
      utter.rate = 0.96;
      utter.pitch = maleEgyptianVoice && isFemaleName(maleEgyptianVoice.name) ? 0.72 : 0.86;
      utter.onend = () => {
        if (!open || !isPlayingRef.current || exporting || activeIdxRef.current !== chapterIdx) {
          return;
        }
        postAudioHoldRef.current = 0.45;
      };
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis error
    }
  };

  const buildClipFromArrayBuffer = async (
    arrayBuffer: ArrayBuffer,
    mimeType: string,
    cacheKey: string,
    chapterIdx: number
  ): Promise<CachedAudioClip> => {
    const copy = arrayBuffer.slice(0);
    const blob = new Blob([copy], { type: mimeType });
    const blobUrl = URL.createObjectURL(blob);

    const durationSec = await new Promise<number>((resolve) => {
      const probe = new Audio(blobUrl);
      let settled = false;
      const done = (val: number) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(val);
      };
      const timer = window.setTimeout(() => done(FALLBACK_CHAPTER_SEC), 2500);
      probe.addEventListener(
        'loadedmetadata',
        () => {
          done(
            Number.isFinite(probe.duration) && probe.duration > 0.5
              ? probe.duration
              : FALLBACK_CHAPTER_SEC
          );
        },
        { once: true }
      );
      probe.addEventListener('error', () => done(FALLBACK_CHAPTER_SEC), { once: true });
    });

    const clip: CachedAudioClip = {
      blobUrl,
      arrayBuffer: copy,
      durationSec,
    };
    audioCacheRef.current.set(cacheKey, clip);
    setChapterDurations((prev) => {
      const next = [...prev];
      next[chapterIdx] = Math.max(9.0, durationSec + 0.55);
      return next;
    });
    setAudioError(null);
    return clip;
  };

  const fetchStaticVoiceoverClip = async (
    chapterIdx: number,
    cacheKey: string
  ): Promise<CachedAudioClip | null> => {
    if (chapterIdx < 0 || chapterIdx > 11) return null;
    try {
      const res = await fetch(`/assets/voiceover/ch${chapterIdx}.m4a`);
      if (!res.ok) return null;
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 1024) return null;
      return await buildClipFromArrayBuffer(buf, 'audio/mp4', cacheKey, chapterIdx);
    } catch {
      return null;
    }
  };

  const fetchEgyptianTtsClip = async (
    chapterIdx: number,
    voice: EgyptianVoiceId
  ): Promise<CachedAudioClip | null> => {
    const ch = chapters[chapterIdx];
    if (!ch) return null;
    const key = `${voice}:${ch.id}:${ch.narration}`;
    const existing = audioCacheRef.current.get(key);
    if (existing) return existing;

    const inflight = inFlightTtsRef.current.get(key);
    if (inflight) return inflight;

    const task = (async (): Promise<CachedAudioClip | null> => {
      // 1. الأولوية القصوى للملفات الصوتية الثابتة المحفوظة داخل الموقع (تعمل فوراً بدون طلب AI)
      const preferStatic = chapterIdx > 0 || storeName.trim() === 'بدال برو';
      if (preferStatic) {
        const staticClip = await fetchStaticVoiceoverClip(chapterIdx, key);
        if (staticClip) return staticClip;
      }

      if (!ttsQuotaBlockedRef.current) {
        try {
          const res = await fetch('/api/tts/egyptian', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: ch.narration, voice }),
          });
          const data = (await res.json()) as {
            audioBase64?: string;
            mimeType?: string;
          };
          if (res.ok && data.audioBase64) {
            const binary = atob(data.audioBase64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i += 1) {
              bytes[i] = binary.charCodeAt(i);
            }
            return await buildClipFromArrayBuffer(
              bytes.buffer,
              data.mimeType || 'audio/wav',
              key,
              chapterIdx
            );
          }
          if (res.status === 429 || res.status === 503) {
            ttsQuotaBlockedRef.current = true;
          }
        } catch {
          // fall through to static clip
        }
      }

      // 2. خط رجعة ثابت ومضمون دائماً من ملفات الموقع المحلية
      const fallbackStatic = await fetchStaticVoiceoverClip(chapterIdx, key);
      if (fallbackStatic) return fallbackStatic;

      setAudioError('تعذر تحميل ملف التعليق الصوتي — جاري تشغيل الموسيقى والصوت المحلي.');
      return null;
    })().finally(() => {
      inFlightTtsRef.current.delete(key);
    });

    inFlightTtsRef.current.set(key, task);
    return task;
  };

  const advanceToChapter = (nextIdx: number) => {
    const safeIdx = ((nextIdx % chapters.length) + chapters.length) % chapters.length;
    stopAudioPlayback();
    activeIdxRef.current = safeIdx;
    sceneTimeRef.current = 0;
    setActiveIdx(safeIdx);
    setSceneTime(0);
  };

  const playChapterAudio = async (
    chapterIdx: number,
    voice: EgyptianVoiceId,
    startOffsetSec = 0
  ) => {
    const ch = chapters[chapterIdx];
    if (!ch || !open || !voiceEnabledRef.current || !isPlayingRef.current || exporting) {
      return;
    }

    const requestKey = `${voice}:${chapterIdx}:${ch.id}`;
    if (
      currentPlayingKeyRef.current === requestKey &&
      audioRef.current &&
      !audioRef.current.paused
    ) {
      return;
    }

    waitingAudioRef.current = true;
    setAudioLoading(true);
    const clip = await fetchEgyptianTtsClip(chapterIdx, voice);
    setAudioLoading(false);
    waitingAudioRef.current = false;

    if (clip && !ttsQuotaBlockedRef.current && chapterIdx + 1 < chapters.length) {
      void fetchEgyptianTtsClip(chapterIdx + 1, voice);
    }

    if (
      !open ||
      !voiceEnabledRef.current ||
      !isPlayingRef.current ||
      activeIdxRef.current !== chapterIdx ||
      selectedVoiceRef.current !== voice ||
      exporting
    ) {
      return;
    }

    playLiveStudioChimeAndBed();

    if (!clip) {
      currentPlayingKeyRef.current = `${requestKey}:fallback`;
      speakArabicFallback(chapterIdx);
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    const audio = audioRef.current;
    if (audio.src !== clip.blobUrl) {
      audio.src = clip.blobUrl;
    }
    audio.currentTime = Math.max(0, Math.min(clip.durationSec - 0.1, startOffsetSec));
    postAudioHoldRef.current = 0;
    currentPlayingKeyRef.current = requestKey;

    audio.onended = () => {
      if (
        !open ||
        !isPlayingRef.current ||
        exporting ||
        activeIdxRef.current !== chapterIdx
      ) {
        return;
      }
      postAudioHoldRef.current = 0.5;
    };

    try {
      await audio.play();
      setAutoplayBlocked(false);
    } catch {
      setAutoplayBlocked(true);
    }
  };

  const refreshSavedMeta = async (): Promise<SavedVideoMeta> => {
    setLoadingSavedMeta(true);
    try {
      const res = await fetch('/api/video/saved-explainer/meta', { cache: 'no-store' });
      const data = (await res.json()) as SavedVideoMeta;
      const nextMeta: SavedVideoMeta = data?.exists ? data : { exists: false };
      setSavedMeta(nextMeta);
      return nextMeta;
    } catch {
      setSavedMeta({ exists: false });
      return { exists: false };
    } finally {
      setLoadingSavedMeta(false);
    }
  };

  const cleanupMicRecordingHandles = () => {
    if (micTimerRef.current !== null) {
      window.clearInterval(micTimerRef.current);
      micTimerRef.current = null;
    }
    if (micDrawTimerRef.current !== null) {
      window.clearInterval(micDrawTimerRef.current);
      micDrawTimerRef.current = null;
    }
    if (micStreamRef.current) {
      for (const t of micStreamRef.current.getTracks()) {
        t.stop();
      }
      micStreamRef.current = null;
    }
    if (micAudioCtxRef.current) {
      void micAudioCtxRef.current.close().catch(() => undefined);
      micAudioCtxRef.current = null;
    }
    micRecorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupMicRecordingHandles();
      stopAudioPlayback();
      for (const clip of audioCacheRef.current.values()) {
        URL.revokeObjectURL(clip.blobUrl);
      }
      audioCacheRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!open) {
      micCancelledRef.current = true;
      if (micRecorderRef.current && micRecorderRef.current.state !== 'inactive') {
        try {
          micRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupMicRecordingHandles();
      setIsMicRecording(false);
      setMicRecordSec(0);
      stopAudioPlayback();
      setExporting(false);
      setSavingToSite(false);
      return;
    }
    activeIdxRef.current = 0;
    sceneTimeRef.current = 0;
    setActiveIdx(0);
    setSceneTime(0);
    setIsPlaying(true);
    isPlayingRef.current = true;
    setExportNote(null);
    setAudioError(null);
    setAutoplayBlocked(false);
    setOwnerStudioMode(false);
    void refreshSavedMeta();
    return () => {
      stopAudioPlayback();
    };
  }, [open]);

  const showingSavedVideo = savedMeta.exists && !ownerStudioMode && !isMicRecording && !exporting && !savingToSite;

  useEffect(() => {
    if (!open || showingSavedVideo || isMicRecording) {
      stopAudioPlayback();
      return;
    }
    if (!isPlaying || !voiceEnabled || exporting || savingToSite) {
      stopAudioPlayback();
      return;
    }
    void playChapterAudio(activeIdx, selectedVoice, sceneTimeRef.current);
  }, [open, activeIdx, isPlaying, voiceEnabled, selectedVoice, exporting, savingToSite, showingSavedVideo, isMicRecording]);

  useEffect(() => {
    if (!open || !isOwner || !autoDownload || exporting || loadingSavedMeta) return;
    onAutoDownloadHandled?.();
    void handleExportVideo();
  }, [open, isOwner, autoDownload, loadingSavedMeta]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (exporting) return;
      if (e.key === 'Escape') {
        onClose();
      } else if (e.code === 'Space' && (e.target as HTMLElement)?.tagName !== 'SELECT') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key === 'ArrowLeft') {
        advanceToChapter(activeIdxRef.current + 1);
      } else if (e.key === 'ArrowRight') {
        advanceToChapter(activeIdxRef.current - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, exporting, onClose]);

  const totalDuration = chapterDurations.reduce((a, b) => a + b, 0);
  const elapsedBeforeCurrent = chapterDurations
    .slice(0, activeIdx)
    .reduce((a, b) => a + b, 0);
  const globalCurrentTime = elapsedBeforeCurrent + sceneTime;

  const drawScene = (
    ctx: CanvasRenderingContext2D,
    idx: number,
    localTime: number,
    globalTime: number,
    forceExportActive = false,
    mode: VideoAspectMode = '16:9'
  ) => {
    const isPortrait = mode !== '16:9';
    const W = isPortrait ? 720 : 1280;
    const H = isPortrait ? 1280 : 720;
    const chDuration = durationsRef.current[idx] || FALLBACK_CHAPTER_SEC;
    const enter = easeOutCubic(localTime / 0.58);
    const outro =
      localTime > chDuration - 0.3
        ? Math.max(0.2, (chDuration - localTime) / 0.3)
        : 1;
    const alpha = Math.min(enter, outro);
    const chapter = chapters[idx];

    const cBg = palette.bg;
    const cSurface = palette.surface;
    const cPrimary = palette.primary;
    const cSecondary = palette.secondary;
    const cAccent = palette.accent;
    const cText = palette.text;
    const accentInk = getContrastInk(cAccent);
    const primaryInk = getContrastInk(cPrimary);
    const primaryRgb = hexToCommaRgb(cPrimary);
    const accentRgb = hexToCommaRgb(cAccent);
    const surfaceRgb = hexToCommaRgb(cSurface);
    const bgRgb = hexToCommaRgb(cBg);
    const textRgb = hexToCommaRgb(cText);
    const secondaryRgb = hexToCommaRgb(cSecondary);

    // 1. Dynamic Studio Backdrop with Bokeh Depth
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, cBg);
    bgGrad.addColorStop(0.55, cSurface);
    bgGrad.addColorStop(1, cBg);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    for (const orb of bokehOrbs) {
      const ox = (orb.x / 1280) * W + Math.sin(globalTime * 0.45 + orb.phase) * 28;
      const oy = (orb.y / 720) * H + Math.cos(globalTime * 0.35 + orb.phase) * 24;
      const g = ctx.createRadialGradient(ox, oy, 8, ox, oy, orb.r * 2.1);
      g.addColorStop(0, `rgba(${orb.phase % 2 > 1 ? accentRgb : primaryRgb}, 0.2)`);
      g.addColorStop(1, `rgba(${primaryRgb}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }

    const bottomBarH = isPortrait ? 148 : 86;

    ctx.save();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.045)`;
    ctx.lineWidth = 1;
    for (let gx = 0; gx < W; gx += 80) {
      ctx.beginPath();
      ctx.moveTo(gx, 68);
      ctx.lineTo(gx, H - bottomBarH);
      ctx.stroke();
    }
    ctx.restore();

    for (const s of snowSeeds) {
      const sy = ((s.yOffset + globalTime * s.speed) % 1) * (H + 20) - 10;
      const sx = s.x * W + Math.sin(globalTime * 1.4 + s.x * 12) * 16;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = s.warm ? cAccent : cText;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Top Studio Header Bar with 12-Step Indicator
    ctx.save();
    ctx.fillStyle = `rgba(${bgRgb}, 0.84)`;
    ctx.fillRect(0, 0, W, 68);
    ctx.strokeStyle = `rgba(${accentRgb}, 0.24)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 68);
    ctx.lineTo(W, 68);
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = isPortrait ? '800 19px Cairo, sans-serif' : '800 22px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText(storeName, W - (isPortrait ? 28 : 44), 42);

    const stepW = isPortrait ? 14 : 24;
    const stepGap = isPortrait ? 4 : 6;
    const totalDotsW = chapters.length * (stepW + stepGap) - stepGap;
    const dotsStartX = W / 2 - totalDotsW / 2;
    for (let c = 0; c < chapters.length; c += 1) {
      const dx = dotsStartX + (chapters.length - 1 - c) * (stepW + stepGap);
      const isActive = c === idx;
      const isDone = c < idx;
      drawRoundedRect(ctx, dx, 31, stepW, 6, 3);
      ctx.fillStyle = isActive
        ? cAccent
        : isDone
          ? `rgba(${accentRgb}, 0.52)`
          : `rgba(${textRgb}, 0.18)`;
      ctx.fill();
    }

    ctx.textAlign = 'left';
    ctx.font = isPortrait ? '700 13.5px Cairo, sans-serif' : '700 15px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText(`${idx + 1} / ${chapters.length}`, isPortrait ? 26 : 44, 41);

    const activeVoiceWave =
      voiceEnabledRef.current &&
      !waitingAudioRef.current &&
      (forceExportActive || exporting || isPlayingRef.current);
    const waveStartX = isPortrait ? 92 : 118;
    for (let b = 0; b < 5; b += 1) {
      const bh = activeVoiceWave
        ? 8 + Math.abs(Math.sin(globalTime * 8.2 + b * 1.15)) * 15
        : 5;
      drawRoundedRect(ctx, waveStartX + b * 7.5, 34 - bh / 2, 4.2, bh, 2);
      ctx.fillStyle = activeVoiceWave ? cAccent : `rgba(${textRgb}, 0.3)`;
      ctx.fill();
    }
    ctx.restore();

    // Text Narrative Column (Right in 16:9, Top Half in 9:16)
    ctx.save();
    ctx.globalAlpha = alpha;
    const slideOffset = (1 - enter) * 28;
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';

    const textRightX = isPortrait ? W - 32 : W - 46;
    const badgeW = isPortrait ? 310 : 280;
    const badgeX = (isPortrait ? W - 32 : W - 45) - badgeW;

    drawRoundedRect(ctx, badgeX + slideOffset, 88, badgeW, 34, 10);
    ctx.fillStyle = `rgba(${primaryRgb}, 0.48)`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.52)`;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = '700 13.5px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText(chapter.badge, textRightX - 14 + slideOffset, 110);

    const maxTextW = isPortrait ? 656 : 540;
    ctx.font = isPortrait ? '800 31px Cairo, sans-serif' : '800 34px Cairo, sans-serif';
    ctx.fillStyle = cText;
    const titleLines = wrapArabicLines(ctx, chapter.title, maxTextW);
    let textY = isPortrait ? 160 : 166;
    for (const line of titleLines) {
      ctx.fillText(line, textRightX + slideOffset, textY);
      textY += isPortrait ? 39 : 43;
    }

    ctx.font = isPortrait ? '500 16.5px Cairo, sans-serif' : '500 17.5px Cairo, sans-serif';
    ctx.fillStyle = cSecondary;
    const subLines = wrapArabicLines(ctx, chapter.subtitle, maxTextW);
    textY += 2;
    for (const line of subLines) {
      ctx.fillText(line, textRightX + slideOffset, textY);
      textY += isPortrait ? 24 : 26;
    }

    textY += isPortrait ? 14 : 18;
    const cardRowW = isPortrait ? 656 : 544;
    const cardRowH = isPortrait ? 48 : 54;
    const cardStepY = isPortrait ? 57 : 66;
    chapter.highlights.forEach((item, hIdx) => {
      const hEnter = easeOutBack((localTime - 0.16 * (hIdx + 1)) / 0.48);
      ctx.save();
      ctx.globalAlpha = alpha * Math.max(0, Math.min(1, hEnter));
      const hx = textRightX + (1 - Math.min(1, hEnter)) * 24;

      drawRoundedRect(ctx, hx - cardRowW, textY - 22, cardRowW, cardRowH, 13);
      ctx.fillStyle = `rgba(${surfaceRgb}, 0.9)`;
      ctx.fill();
      ctx.strokeStyle = `rgba(${accentRgb}, 0.28)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = cAccent;
      ctx.beginPath();
      ctx.arc(hx - 24, textY + 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '800 12px Cairo, sans-serif';
      ctx.fillStyle = accentInk;
      ctx.textAlign = 'center';
      ctx.fillText('✓', hx - 24, textY + 6);

      ctx.textAlign = 'right';
      ctx.font = isPortrait ? '600 14px Cairo, sans-serif' : '600 14.5px Cairo, sans-serif';
      ctx.fillStyle = cText;
      ctx.fillText(item, hx - 44, textY + 6);
      ctx.restore();

      textY += cardStepY;
    });
    ctx.restore();

    // Animated Visual Device Showcase Card (Left in 16:9, Bottom Half in 9:16)
    const cardX = isPortrait ? 32 : 44;
    const cardY = isPortrait ? 556 : 90;
    const cardW = isPortrait ? 656 : 582;
    const cardH = isPortrait ? 536 : 516;
    const floatY = Math.sin(globalTime * 2) * 3.5;
    const scaleIn = 0.96 + 0.04 * enter;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cardX + cardW / 2, cardY + floatY + cardH / 2);
    ctx.scale(scaleIn, scaleIn);
    ctx.translate(-(cardX + cardW / 2), -(cardY + floatY + cardH / 2));

    drawRoundedRect(ctx, cardX, cardY + floatY, cardW, cardH, 26);
    ctx.fillStyle = `rgba(${surfaceRgb}, 0.94)`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.42)`;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = `rgba(${bgRgb}, 0.78)`;
    drawRoundedRect(ctx, cardX + 2, cardY + floatY + 2, cardW - 4, 36, 24);
    ctx.fill();
    [cAccent, cSecondary, cPrimary].forEach((dotCol, dIdx) => {
      ctx.fillStyle = dotCol;
      ctx.beginPath();
      ctx.arc(cardX + 24 + dIdx * 16, cardY + floatY + 20, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    const pillW = isPortrait ? 240 : 260;
    drawRoundedRect(ctx, cardX + cardW / 2 - pillW / 2, cardY + floatY + 8, pillW, 22, 11);
    ctx.fillStyle = `rgba(${surfaceRgb}, 0.9)`;
    ctx.fill();
    ctx.font = '600 11px Cairo, sans-serif';
    ctx.fillStyle = `rgba(${textRgb}, 0.65)`;
    ctx.textAlign = 'center';
    ctx.fillText(`🔒 ${storeName}`, cardX + cardW / 2, cardY + floatY + 23);

    drawMockupVisual(
      ctx,
      chapter.visualType,
      cardX + 24,
      cardY + floatY + 50,
      cardW - 48,
      cardH - 70,
      localTime,
      storeName,
      categories,
      {
        cBg,
        cSurface,
        cPrimary,
        cSecondary,
        cAccent,
        cText,
        accentInk,
        primaryInk,
        primaryRgb,
        secondaryRgb,
        accentRgb,
        textRgb,
      }
    );

    ctx.restore();

    // Waiting-for-voiceover pill if TTS clip is still fetching
    if (waitingAudioRef.current && !exporting && !forceExportActive) {
      ctx.save();
      drawRoundedRect(ctx, W / 2 - 150, H - bottomBarH - 44, 300, 34, 17);
      ctx.fillStyle = `rgba(${bgRgb}, 0.9)`;
      ctx.fill();
      ctx.strokeStyle = cAccent;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.font = '700 13px Cairo, sans-serif';
      ctx.fillStyle = cAccent;
      ctx.textAlign = 'center';
      ctx.fillText('جاري تحضير صوت المعلق المصري...', W / 2, H - bottomBarH - 23);
      ctx.restore();
    }

    // Bottom Broadcast Subtitle Bar with Spoken Progress Highlight
    ctx.save();
    ctx.fillStyle = `rgba(${bgRgb}, 0.94)`;
    ctx.fillRect(0, H - bottomBarH, W, bottomBarH);
    ctx.strokeStyle = `rgba(${accentRgb}, 0.24)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, H - bottomBarH);
    ctx.lineTo(W, H - bottomBarH);
    ctx.stroke();

    const speechRatio = Math.max(0, Math.min(1, localTime / Math.max(1, chDuration - 0.5)));
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.font = isPortrait ? '600 17px Cairo, sans-serif' : '600 16.5px Cairo, sans-serif';
    const captionLines = wrapArabicLines(
      ctx,
      chapter.narration,
      isPortrait ? W - 64 : 1140
    ).slice(0, isPortrait ? 3 : 2);
    if (captionLines.length === 1) {
      ctx.fillStyle = speechRatio > 0.12 ? cAccent : cText;
      ctx.fillText(captionLines[0], W / 2, H - (isPortrait ? 78 : 38));
    } else if (captionLines.length === 2) {
      ctx.fillStyle = speechRatio < 0.55 ? cAccent : cText;
      ctx.fillText(captionLines[0], W / 2, H - (isPortrait ? 92 : 51));
      ctx.fillStyle = speechRatio >= 0.45 ? cAccent : `rgba(${textRgb}, 0.85)`;
      ctx.fillText(captionLines[1], W / 2, H - (isPortrait ? 60 : 23));
    } else if (captionLines.length >= 3) {
      ctx.fillStyle = speechRatio < 0.36 ? cAccent : cText;
      ctx.fillText(captionLines[0], W / 2, H - 106);
      ctx.fillStyle = speechRatio >= 0.33 && speechRatio < 0.72 ? cAccent : `rgba(${textRgb}, 0.9)`;
      ctx.fillText(captionLines[1], W / 2, H - 76);
      ctx.fillStyle = speechRatio >= 0.68 ? cAccent : `rgba(${textRgb}, 0.85)`;
      ctx.fillText(captionLines[2], W / 2, H - 46);
    }
    ctx.restore();

    // Global Progress Bar at very bottom
    const totalDur = durationsRef.current.reduce((a, b) => a + b, 0);
    const beforeDur = durationsRef.current.slice(0, idx).reduce((a, b) => a + b, 0);
    const progressPct = Math.min(1, (beforeDur + localTime) / Math.max(1, totalDur));
    ctx.fillStyle = `rgba(${textRgb}, 0.14)`;
    ctx.fillRect(0, H - 6, W, 6);
    const barGrad = ctx.createLinearGradient(0, 0, W, 0);
    barGrad.addColorStop(0, cPrimary);
    barGrad.addColorStop(0.5, cSecondary);
    barGrad.addColorStop(1, cAccent);
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, H - 6, W * progressPct, 6);
  };

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (isPlayingRef.current && !exporting && !waitingAudioRef.current) {
        const audio = audioRef.current;
        const currDuration = durationsRef.current[activeIdxRef.current] || FALLBACK_CHAPTER_SEC;
        let nextTime = sceneTimeRef.current + dt;

        const audioActive =
          voiceEnabledRef.current &&
          audio &&
          !audio.paused &&
          !audio.ended &&
          Number.isFinite(audio.currentTime);

        if (audioActive) {
          nextTime = Math.max(nextTime, audio.currentTime);
        }

        if (postAudioHoldRef.current > 0) {
          postAudioHoldRef.current -= dt;
          if (postAudioHoldRef.current <= 0) {
            postAudioHoldRef.current = 0;
            const nextChapter = (activeIdxRef.current + 1) % chapters.length;
            activeIdxRef.current = nextChapter;
            sceneTimeRef.current = 0;
            setActiveIdx(nextChapter);
            setSceneTime(0);
          } else {
            sceneTimeRef.current = Math.min(currDuration, nextTime);
            setSceneTime(sceneTimeRef.current);
          }
        } else if (nextTime >= currDuration && !audioActive) {
          const nextChapter = (activeIdxRef.current + 1) % chapters.length;
          activeIdxRef.current = nextChapter;
          sceneTimeRef.current = 0;
          setActiveIdx(nextChapter);
          setSceneTime(0);
        } else {
          if (audioActive && nextTime > currDuration - 0.12) {
            nextTime = currDuration - 0.12;
          }
          sceneTimeRef.current = nextTime;
          setSceneTime(nextTime);
        }
      }

      const globalElapsed =
        durationsRef.current.slice(0, activeIdxRef.current).reduce((a, b) => a + b, 0) +
        sceneTimeRef.current;
      drawScene(ctx, activeIdxRef.current, sceneTimeRef.current, globalElapsed);
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, exporting, palette, chapters]);

  const jumpToGlobalTime = (targetSec: number) => {
    let remaining = Math.max(0, targetSec);
    let targetIdx = 0;
    for (let i = 0; i < chapters.length; i += 1) {
      const dur = chapterDurations[i] || FALLBACK_CHAPTER_SEC;
      if (remaining <= dur || i === chapters.length - 1) {
        targetIdx = i;
        break;
      }
      remaining -= dur;
    }
    const clampedLocal = Math.max(
      0,
      Math.min((chapterDurations[targetIdx] || FALLBACK_CHAPTER_SEC) - 0.05, remaining)
    );
    stopAudioPlayback();
    activeIdxRef.current = targetIdx;
    sceneTimeRef.current = clampedLocal;
    setActiveIdx(targetIdx);
    setSceneTime(clampedLocal);
    if (voiceEnabled && isPlaying) {
      ensureUnlockedAudio();
      void playChapterAudio(targetIdx, selectedVoice, clampedLocal);
    }
  };

  const getSafeStoreFilePrefix = () =>
    storeName
      .trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .replace(/^-+|-+$/g, '') || 'store-explainer';

  const triggerFileDownload = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const encodeFullVideoBlob = async (
    targetAspect: VideoAspectMode = '16:9',
    videoBitrate = 3_200_000,
    skipServerMp4Convert = false,
    targetQuality: VideoQualityMode = 'compact',
    forceVoice = false
  ): Promise<{ blob: Blob; totalExportSec: number }> => {
    const previewCanvas = canvasRef.current;
    const previewCtx = previewCanvas?.getContext('2d') || null;
    const EXPORT_W = 1920;
    const EXPORT_H = 1080;
    const EXPORT_SCALE = 1.5;
    const EXPORT_FPS = 30;
    const AUDIO_SAMPLE_RATE = 48_000;
    const AUDIO_BITRATE = 128_000;

    // 1. جلب وفك تشفير التعليق الصوتي المصري لكل الفصول بدقة 48kHz
    const decodedBuffers: (AudioBuffer | null)[] = Array(chapters.length).fill(null);
    const chapterSecList: number[] = [];

    if (voiceEnabled || forceVoice) {
      let decodeCtx: AudioContext | null = null;
      try {
        decodeCtx = new AudioContext({ sampleRate: AUDIO_SAMPLE_RATE });
        for (let i = 0; i < chapters.length; i += 1) {
          setExportProgress(Math.round(((i + 1) / chapters.length) * 22));
          const clip = await fetchEgyptianTtsClip(i, selectedVoice);
          if (clip) {
            try {
              const decoded = await decodeCtx.decodeAudioData(clip.arrayBuffer.slice(0));
              decodedBuffers[i] = decoded;
              chapterSecList.push(Math.max(9.0, decoded.duration + 0.55));
              continue;
            } catch {
              // ignore decode error
            }
          }
          chapterSecList.push(FALLBACK_CHAPTER_SEC);
        }
      } catch {
        chapterSecList.length = 0;
        for (let i = 0; i < chapters.length; i += 1) chapterSecList.push(FALLBACK_CHAPTER_SEC);
      } finally {
        if (decodeCtx) {
          void decodeCtx.close().catch(() => undefined);
        }
      }
    } else {
      for (let i = 0; i < chapters.length; i += 1) chapterSecList.push(FALLBACK_CHAPTER_SEC);
    }

    durationsRef.current = chapterSecList;
    const totalExportSec = chapterSecList.reduce((a, b) => a + b, 0);

    const resolveChapterAt = (elapsedSec: number) => {
      let rem = Math.max(0, elapsedSec);
      for (let i = 0; i < chapterSecList.length; i += 1) {
        if (rem <= chapterSecList[i] || i === chapterSecList.length - 1) {
          return {
            chIdx: i,
            localTime: Math.min(chapterSecList[i], rem),
          };
        }
        rem -= chapterSecList[i];
      }
      return { chIdx: 0, localTime: 0 };
    };

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = EXPORT_W;
    exportCanvas.height = EXPORT_H;
    const exportCtx = exportCanvas.getContext('2d', { alpha: false });
    if (!exportCtx) {
      throw new Error('تعذر تهيئة شاشة التصدير بدقة Full HD.');
    }
    exportCtx.imageSmoothingEnabled = true;
    exportCtx.imageSmoothingQuality = 'high';

    // 2. فحص دعم WebCodecs لإنتاج ملف MP4 (H.264 + AAC) مباشرة بأعلى جودة
    let selectedAvcCodec: string | null = null;
    let audioCodecSupported = false;

    if (
      typeof VideoEncoder !== 'undefined' &&
      typeof AudioEncoder !== 'undefined' &&
      typeof VideoFrame !== 'undefined' &&
      typeof AudioData !== 'undefined'
    ) {
      const avcCandidates = ['avc1.4d002a', 'avc1.64002a', 'avc1.42002a', 'avc1.640028'];
      for (const codec of avcCandidates) {
        try {
          const support = await VideoEncoder.isConfigSupported({
            codec,
            width: EXPORT_W,
            height: EXPORT_H,
            bitrate: videoBitrate,
            framerate: EXPORT_FPS,
          });
          if (support.supported) {
            selectedAvcCodec = codec;
            break;
          }
        } catch {
          // try next profile
        }
      }

      try {
        const audioSupport = await AudioEncoder.isConfigSupported({
          codec: 'mp4a.40.2',
          sampleRate: AUDIO_SAMPLE_RATE,
          numberOfChannels: 2,
          bitrate: AUDIO_BITRATE,
        });
        audioCodecSupported = Boolean(audioSupport.supported);
      } catch {
        audioCodecSupported = false;
      }
    }

    if (selectedAvcCodec && audioCodecSupported) {
      try {
        setExportNote('جاري إنشاء ملف MP4 فائق الجودة (Full HD 1080p · H.264 + AAC)...');

        const totalAudioSamples = Math.max(1, Math.ceil(totalExportSec * AUDIO_SAMPLE_RATE));
        const offlineAudio = new OfflineAudioContext(2, totalAudioSamples, AUDIO_SAMPLE_RATE);
        const hasVoiceClips = decodedBuffers.some(Boolean);
        scheduleStudioMusicBed(
          offlineAudio,
          offlineAudio.destination,
          0,
          totalExportSec,
          chapterSecList,
          hasVoiceClips ? 0.055 : 0.14
        );
        let audioOffsetSec = 0;
        for (let i = 0; i < chapters.length; i += 1) {
          const buf = decodedBuffers[i];
          if (buf) {
            const src = offlineAudio.createBufferSource();
            src.buffer = buf;
            src.connect(offlineAudio.destination);
            src.start(audioOffsetSec);
          }
          audioOffsetSec += chapterSecList[i];
        }
        const mixedAudioBuffer = await offlineAudio.startRendering();
        setExportProgress(28);

        const muxer = new Muxer({
          target: new ArrayBufferTarget(),
          video: {
            codec: 'avc',
            width: EXPORT_W,
            height: EXPORT_H,
            frameRate: EXPORT_FPS,
          },
          audio: {
            codec: 'aac',
            numberOfChannels: 2,
            sampleRate: AUDIO_SAMPLE_RATE,
          },
          fastStart: 'in-memory',
        });

        let encoderFailure: Error | null = null;

        const videoEncoder = new VideoEncoder({
          output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
          error: (err) => {
            encoderFailure = err instanceof Error ? err : new Error('VideoEncoder failed');
          },
        });

        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: (err) => {
            encoderFailure = err instanceof Error ? err : new Error('AudioEncoder failed');
          },
        });

        videoEncoder.configure({
          codec: selectedAvcCodec,
          width: EXPORT_W,
          height: EXPORT_H,
          bitrate: videoBitrate,
          bitrateMode: 'variable',
          framerate: EXPORT_FPS,
        });

        audioEncoder.configure({
          codec: 'mp4a.40.2',
          sampleRate: AUDIO_SAMPLE_RATE,
          numberOfChannels: 2,
          bitrate: AUDIO_BITRATE,
        });

        const chLeft = mixedAudioBuffer.getChannelData(0);
        const chRight =
          mixedAudioBuffer.numberOfChannels > 1 ? mixedAudioBuffer.getChannelData(1) : chLeft;
        const audioChunkFrames = 24_000;
        for (let offset = 0; offset < mixedAudioBuffer.length; offset += audioChunkFrames) {
          if (encoderFailure) throw encoderFailure;
          const len = Math.min(audioChunkFrames, mixedAudioBuffer.length - offset);
          const planar = new Float32Array(len * 2);
          planar.set(chLeft.subarray(offset, offset + len), 0);
          planar.set(chRight.subarray(offset, offset + len), len);

          const audioData = new AudioData({
            format: 'f32-planar',
            sampleRate: AUDIO_SAMPLE_RATE,
            numberOfChannels: 2,
            numberOfFrames: len,
            timestamp: Math.round((offset / AUDIO_SAMPLE_RATE) * 1_000_000),
            data: planar,
          });
          audioEncoder.encode(audioData);
          audioData.close();
          while (audioEncoder.encodeQueueSize > 8) {
            await new Promise((r) => setTimeout(r, 8));
          }
        }
        setExportProgress(34);

        const totalFrames = Math.ceil(totalExportSec * EXPORT_FPS);
        const frameDurationUs = Math.round(1_000_000 / EXPORT_FPS);
        const maxProgress = 82;

        for (let frameIdx = 0; frameIdx < totalFrames; frameIdx += 1) {
          if (encoderFailure) throw encoderFailure;
          const elapsed = frameIdx / EXPORT_FPS;
          const { chIdx, localTime } = resolveChapterAt(elapsed);

          exportCtx.save();
          exportCtx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, 0, 0);
          drawScene(exportCtx, chIdx, localTime, elapsed, true, targetAspect);
          exportCtx.restore();

          if (previewCtx && frameIdx % 6 === 0) {
            activeIdxRef.current = chIdx;
            sceneTimeRef.current = localTime;
            drawScene(previewCtx, chIdx, localTime, elapsed, true, '16:9');
          }

          const frame = new VideoFrame(exportCanvas, {
            timestamp: Math.round(frameIdx * frameDurationUs),
            duration: frameDurationUs,
          });
          videoEncoder.encode(frame, { keyFrame: frameIdx % (EXPORT_FPS * 2) === 0 });
          frame.close();

          if (frameIdx % 4 === 0) {
            setExportProgress(
              Math.min(maxProgress, 34 + Math.round((frameIdx / totalFrames) * (maxProgress - 34)))
            );
            await new Promise((r) => setTimeout(r, 0));
          }
          while (videoEncoder.encodeQueueSize > 8) {
            await new Promise((r) => setTimeout(r, 10));
          }
        }

        if (encoderFailure) throw encoderFailure;
        await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);
        videoEncoder.close();
        audioEncoder.close();
        muxer.finalize();

        const rawMp4Blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
        if (skipServerMp4Convert) {
          return { blob: rawMp4Blob, totalExportSec };
        }

        // ضغط ذكي عبر FFmpeg (libx264 tune animation) للحصول على أصغر حجم ممكن مع الحفاظ على حدة Full HD 1080p
        setExportNote(
          'جاري ضغط الفيديو بذكاء (H.264) لتقليل الحجم للمنصات مع الحفاظ على دقة 1080p...'
        );
        setExportProgress(90);
        try {
          const optRes = await fetch('/api/video/convert-mp4', {
            method: 'POST',
            headers: {
              'Content-Type': 'video/mp4',
              'x-video-quality': targetQuality,
            },
            body: rawMp4Blob,
          });
          if (optRes.ok) {
            return { blob: await optRes.blob(), totalExportSec };
          }
        } catch {
          // fallback to WebCodecs output if server optimize is unavailable
        }

        return { blob: rawMp4Blob, totalExportSec };
      } catch {
        // Fallback to MediaRecorder + FFmpeg
      }
    }

    // 3. المسار الاحتياطي: MediaRecorder + التحويل عبر FFmpeg
    if (typeof MediaRecorder === 'undefined' || !exportCanvas.captureStream) {
      throw new Error('المتصفح الحالي لا يدعم أدوات تصدير الفيديو المطلوبة.');
    }

    setExportNote('جاري تسجيل الفيديو وتحويله عبر الخادم إلى MP4 بأعلى جودة...');
    const audioCtx = new AudioContext({ sampleRate: AUDIO_SAMPLE_RATE });
    const audioDest = audioCtx.createMediaStreamDestination();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    const canvasStream = exportCanvas.captureStream(EXPORT_FPS);
    const tracks = [...canvasStream.getVideoTracks(), ...audioDest.stream.getAudioTracks()];
    const combinedStream = new MediaStream(tracks);

    const nativeMp4Type = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')
      ? 'video/mp4;codecs=avc1,mp4a.40.2'
      : MediaRecorder.isTypeSupported('video/mp4')
        ? 'video/mp4'
        : '';
    const fallbackMime =
      nativeMp4Type ||
      (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
          ? 'video/webm;codecs=vp8,opus'
          : MediaRecorder.isTypeSupported('video/webm')
            ? 'video/webm'
            : '');

    const recorder = fallbackMime
      ? new MediaRecorder(combinedStream, {
          mimeType: fallbackMime,
          videoBitsPerSecond: videoBitrate,
          audioBitsPerSecond: AUDIO_BITRATE,
        })
      : new MediaRecorder(combinedStream);

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      recorder.onerror = () => reject(new Error('تعذر تسجيل مسار الفيديو.'));
      recorder.onstop = () => {
        void audioCtx.close().catch(() => undefined);
        resolve(new Blob(chunks, { type: fallbackMime || 'video/webm' }));
      };

      const startAt = audioCtx.currentTime + 0.15;
      const hasVoiceClips = decodedBuffers.some(Boolean);
      scheduleStudioMusicBed(
        audioCtx,
        audioDest,
        startAt,
        totalExportSec,
        chapterSecList,
        hasVoiceClips ? 0.055 : 0.14
      );

      let offsetSec = startAt;
      for (let i = 0; i < chapters.length; i += 1) {
        const buf = decodedBuffers[i];
        if (buf) {
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          src.connect(audioDest);
          src.start(offsetSec);
        }
        offsetSec += chapterSecList[i];
      }

      recorder.start(250);
      const startWall = performance.now();
      const timer = window.setInterval(() => {
        const elapsed = (performance.now() - startWall) / 1000;
        const { chIdx, localTime } = resolveChapterAt(elapsed);
        exportCtx.save();
        exportCtx.setTransform(EXPORT_SCALE, 0, 0, EXPORT_SCALE, 0, 0);
        drawScene(exportCtx, chIdx, localTime, elapsed, true, targetAspect);
        exportCtx.restore();

        if (previewCtx) {
          activeIdxRef.current = chIdx;
          sceneTimeRef.current = localTime;
          drawScene(previewCtx, chIdx, localTime, elapsed, true, '16:9');
        }

        setExportProgress(Math.min(80, 24 + Math.round((elapsed / totalExportSec) * 56)));
        if (elapsed >= totalExportSec) {
          window.clearInterval(timer);
          recorder.stop();
        }
      }, 33);
    });

    if (skipServerMp4Convert) {
      return { blob: recordedBlob, totalExportSec };
    }

    setExportNote('جاري ضغط وتحويل الفيديو عبر الخادم إلى MP4 بجودة عالية وحجم خفيف...');
    setExportProgress(88);
    const convRes = await fetch('/api/video/convert-mp4', {
      method: 'POST',
      headers: {
        'Content-Type': recordedBlob.type || 'video/webm',
        'x-video-quality': targetQuality,
      },
      body: recordedBlob,
    });
    if (!convRes.ok) {
      if (nativeMp4Type) {
        return { blob: recordedBlob, totalExportSec };
      }
      let errMsg = 'تعذر تحويل الفيديو لصيغة MP4.';
      try {
        const data = (await convRes.json()) as { error?: string };
        if (data.error) errMsg = data.error;
      } catch {
        // keep default error
      }
      throw new Error(errMsg);
    }

    return { blob: await convRes.blob(), totalExportSec };
  };

  const uploadBlobToSavedExplainer = async (blob: Blob, sourceLabel: string) => {
    const res = await fetch('/api/video/save-explainer', {
      method: 'POST',
      headers: {
        'Content-Type': blob.type || 'video/webm',
        'x-user-email': userEmail,
        'x-video-source': sourceLabel,
      },
      body: blob,
    });
    const data = (await res.json()) as SavedVideoMeta & { error?: string };
    if (!res.ok || !data.exists) {
      throw new Error(data.error || 'تعذر حفظ الفيديو داخل الموقع.');
    }
    setSavedMeta(data);
    setOwnerStudioMode(false);
    return data;
  };

  const handleExportVideo = async () => {
    if (!isOwner) return;
    if (savedMeta.exists && !ownerStudioMode) {
      setExportNote('جاري تنزيل الفيديو المحفوظ بالموقع...');
      try {
        const res = await fetch('/api/video/saved-explainer.mp4');
        if (!res.ok) throw new Error('تعذر تنزيل الفيديو المحفوظ.');
        const blob = await res.blob();
        const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
        triggerFileDownload(blob, `${getSafeStoreFilePrefix()}-FullHD-1080p.mp4`);
        setExportNote(`تم تحميل الفيديو المحفوظ (${sizeMb} MB) بنجاح!`);
      } catch (err) {
        setExportNote(err instanceof Error ? err.message : 'تعذر تحميل الفيديو.');
      }
      return;
    }

    const safeDurationBackup = [...durationsRef.current];
    setExportNote('جاري تجهيز فيديو MP4 بدقة Full HD 1080p وحجم خفيف مناسب لكل المنصات...');
    setExporting(true);
    setExportProgress(2);
    setIsPlaying(false);
    stopAudioPlayback();

    try {
      const { blob } = await encodeFullVideoBlob('16:9', 3_200_000, false, 'compact', true);
      const sizeMb = (blob.size / (1024 * 1024)).toFixed(1);
      triggerFileDownload(blob, `${getSafeStoreFilePrefix()}-FullHD-1080p.mp4`);
      setExportProgress(100);
      setExportNote(
        `تم تحميل الفيديو بصيغة MP4 (1080p) بحجم ${sizeMb} MB — جاهز للنشر على تيك توك وإنستجرام وفيسبوك وتيليجرام ويوتيوب بأعلى وضوح!`
      );
      setIsPlaying(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تصدير الفيديو بصيغة MP4.';
      setExportNote(msg);
    } finally {
      durationsRef.current = safeDurationBackup;
      setExporting(false);
    }
  };

  const handleSaveBuiltInVideoToSite = async () => {
    if (!isOwner || exporting || savingToSite || isMicRecording) return;
    const safeDurationBackup = [...durationsRef.current];
    setExportNote('جاري تسجيل وتثبيت الفيديو بالصوت المصري داخل الموقع بشكل دائم...');
    setSavingToSite(true);
    setExporting(true);
    setExportProgress(2);
    setIsPlaying(false);
    stopAudioPlayback();

    try {
      const { blob } = await encodeFullVideoBlob('16:9', 3_200_000, true, 'compact', true);
      setExportProgress(90);
      setExportNote('جاري ضغط وحفظ الفيديو داخل الموقع (MP4) ليشاهده الجميع فوراً...');
      const saved = await uploadBlobToSavedExplainer(blob, 'built-in-egyptian');
      const sizeMb = ((saved.sizeBytes || blob.size) / (1024 * 1024)).toFixed(1);
      setExportProgress(100);
      setExportNote(
        `تم حفظ الفيديو بالصوت المصري داخل الموقع (${sizeMb} MB) — سيعرض الموقع هذا الفيديو المسجل لجميع الزوار دون الحاجة لأي توليد صوت ذكي.`
      );
    } catch (err) {
      setExportNote(err instanceof Error ? err.message : 'تعذر حفظ الفيديو في الموقع.');
    } finally {
      durationsRef.current = safeDurationBackup;
      setExporting(false);
      setSavingToSite(false);
    }
  };

  const handleStartMicRecording = async () => {
    if (!isOwner || isMicRecording || exporting || savingToSite) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setExportNote('المتصفح الحالي لا يدعم تسجيل الصوت من الميكروفون مباشرة.');
      return;
    }

    setExportNote(null);
    stopAudioPlayback();
    setVoiceEnabled(false);
    setOwnerStudioMode(true);

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = micStream;

      const audioCtx = new AudioContext({ sampleRate: 48_000 });
      micAudioCtxRef.current = audioCtx;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const micSource = audioCtx.createMediaStreamSource(micStream);
      const micGain = audioCtx.createGain();
      micGain.gain.value = 1.25;
      const compressor = audioCtx.createDynamicsCompressor();
      const audioDest = audioCtx.createMediaStreamDestination();
      micSource.connect(micGain);
      micGain.connect(compressor);
      compressor.connect(audioDest);

      const recCanvas = document.createElement('canvas');
      recCanvas.width = 1920;
      recCanvas.height = 1080;
      const recCtx = recCanvas.getContext('2d');
      if (!recCtx) {
        throw new Error('تعذر تهيئة لوحة تسجيل الفيديو.');
      }

      advanceToChapter(0);
      setIsPlaying(true);
      isPlayingRef.current = true;

      const startWall = performance.now();
      micDrawTimerRef.current = window.setInterval(() => {
        const elapsed = (performance.now() - startWall) / 1000;
        recCtx.save();
        recCtx.setTransform(1.5, 0, 0, 1.5, 0, 0);
        drawScene(recCtx, activeIdxRef.current, sceneTimeRef.current, elapsed, true, '16:9');
        recCtx.restore();
      }, 33);

      const canvasStream = recCanvas.captureStream(30);
      const combined = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioDest.stream.getAudioTracks(),
      ]);

      const mimeType = MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')
        ? 'video/mp4;codecs=avc1,mp4a.40.2'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
            ? 'video/webm;codecs=vp8,opus'
            : MediaRecorder.isTypeSupported('video/webm')
              ? 'video/webm'
              : '';

      const recorder = mimeType
        ? new MediaRecorder(combined, {
            mimeType,
            videoBitsPerSecond: 2_800_000,
            audioBitsPerSecond: 128_000,
          })
        : new MediaRecorder(combined);

      micChunksRef.current = [];
      micCancelledRef.current = false;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          micChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const recorded = new Blob(micChunksRef.current, { type: mimeType || 'video/webm' });
        micChunksRef.current = [];
        cleanupMicRecordingHandles();
        setIsMicRecording(false);
        setMicRecordSec(0);
        if (micCancelledRef.current) {
          setExportNote('تم إلغاء التسجيل الصوتي.');
          return;
        }
        if (recorded.size < 4096) {
          setExportNote('التسجيل قصير جداً — حاول التسجيل لبضع ثوانٍ.');
          return;
        }
        void (async () => {
          setSavingToSite(true);
          setExportNote('جاري تحويل وحفظ الفيديو المسجل بصوتك داخل الموقع...');
          try {
            const saved = await uploadBlobToSavedExplainer(recorded, 'owner-mic');
            const sizeMb = ((saved.sizeBytes || recorded.size) / (1024 * 1024)).toFixed(1);
            setExportNote(
              `تم حفظ الفيديو بصوتك داخل الموقع (${sizeMb} MB)! كل من يفتح فيديو الشرح سيشاهد تسجيلك الآن.`
            );
          } catch (err) {
            setExportNote(
              err instanceof Error ? err.message : 'تعذر حفظ الفيديو المسجل بصوتك.'
            );
          } finally {
            setSavingToSite(false);
          }
        })();
      };

      micRecorderRef.current = recorder;
      recorder.start(250);
      setIsMicRecording(true);
      setMicRecordSec(0);
      micTimerRef.current = window.setInterval(() => {
        setMicRecordSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      cleanupMicRecordingHandles();
      setIsMicRecording(false);
      setExportNote(
        err instanceof Error
          ? `تعذر تشغيل الميكروفون: ${err.message}`
          : 'يرجى السماح بالوصول إلى الميكروفون من المتصفح لتسجيل الفيديو بصوتك.'
      );
    }
  };

  const handleFinishMicRecording = () => {
    if (!isMicRecording || !micRecorderRef.current) return;
    micCancelledRef.current = false;
    setIsPlaying(false);
    if (micRecorderRef.current.state !== 'inactive') {
      micRecorderRef.current.stop();
    }
  };

  const handleCancelMicRecording = () => {
    if (!isMicRecording || !micRecorderRef.current) return;
    micCancelledRef.current = true;
    setIsPlaying(false);
    if (micRecorderRef.current.state !== 'inactive') {
      micRecorderRef.current.stop();
    } else {
      cleanupMicRecordingHandles();
      setIsMicRecording(false);
    }
  };

  const handleUploadVideoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isOwner) return;
    if (file.size > 145 * 1024 * 1024) {
      setExportNote('حجم الفيديو أكبر من الحد المسموح (145 MB).');
      return;
    }
    setSavingToSite(true);
    setExportNote('جاري رفع وضغط الفيديو وحفظه داخل الموقع...');
    try {
      const saved = await uploadBlobToSavedExplainer(file, 'uploaded');
      const sizeMb = ((saved.sizeBytes || file.size) / (1024 * 1024)).toFixed(1);
      setExportNote(`تم رفع وحفظ الفيديو بالموقع بنجاح (${sizeMb} MB).`);
    } catch (err) {
      setExportNote(err instanceof Error ? err.message : 'تعذر رفع الفيديو للموقع.');
    } finally {
      setSavingToSite(false);
    }
  };

  const handleDeleteSavedVideo = async () => {
    if (!isOwner || savingToSite || exporting) return;
    setSavingToSite(true);
    try {
      const res = await fetch('/api/video/saved-explainer', {
        method: 'DELETE',
        headers: { 'x-user-email': userEmail },
      });
      if (!res.ok) throw new Error('تعذر حذف الفيديو المحفوظ.');
      setSavedMeta({ exists: false });
      setOwnerStudioMode(false);
      setExportNote('تمت إزالة الفيديو المسجل — عاد الموقع للعرض التفاعلي بالصوت الثابت.');
    } catch (err) {
      setExportNote(err instanceof Error ? err.message : 'تعذر حذف الفيديو المحفوظ.');
    } finally {
      setSavingToSite(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="فيديو شرح الموقع من الصفر حتى الشجرة"
        onClick={(e) => {
          e.stopPropagation();
          if (!showingSavedVideo && !isMicRecording && autoplayBlocked && voiceEnabled && isPlaying) {
            ensureUnlockedAudio();
            setAutoplayBlocked(false);
            void playChapterAudio(activeIdx, selectedVoice, sceneTimeRef.current);
          }
        }}
        className="explainer-video-stage glass-card flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-brand-accent/30 bg-brand-bg"
      >
        {/* الرأس */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-accent/20 bg-brand-bg/90 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-accent/40 bg-brand-surface">
              <Film className="h-4 w-4 text-brand-accent" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-brand-text sm:text-lg">
                شرح {storeName} الكامل · من تسجيل الدخول للشجرة
              </h2>
              <p className="text-[11px] text-brand-secondary">
                {showingSavedVideo
                  ? 'فيديو مسجل محفوظ بالموقع · يعمل بالصوت مباشرة بدون أي استهلاك ذكاء اصطناعي'
                  : '12 فصلاً بدقة Full HD 1080p · تعليق صوتي مصري محفوظ بالكامل بالموقع'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!showingSavedVideo && !isMicRecording && (
              <>
                <div className="flex items-center gap-1.5 rounded-xl border border-brand-accent/30 bg-brand-surface px-3 py-1.5">
                  <Mic className="h-3.5 w-3.5 text-brand-accent" />
                  <span className="text-xs font-bold text-brand-text">
                    صوت مصري رجالي محفوظ
                  </span>
                </div>

                <button
                  type="button"
                  disabled={exporting || savingToSite}
                  onClick={() => {
                    ensureUnlockedAudio();
                    const next = !voiceEnabled;
                    setVoiceEnabled(next);
                    if (!next) {
                      stopAudioPlayback();
                    } else if (isPlaying) {
                      void playChapterAudio(activeIdx, selectedVoice, sceneTimeRef.current);
                    }
                  }}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                    voiceEnabled
                      ? 'border-brand-accent bg-brand-accent text-brand-bg'
                      : 'border-brand-accent/35 bg-brand-surface text-brand-text hover:border-brand-accent'
                  }`}
                >
                  {audioLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : voiceEnabled ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                  <span>
                    {audioLoading
                      ? 'جاري تجهيز الصوت...'
                      : voiceEnabled
                        ? 'الصوت: مفعّل'
                        : 'تشغيل الصوت'}
                  </span>
                </button>
              </>
            )}

            {isOwner && (
              <button
                type="button"
                disabled={exporting || savingToSite || isMicRecording}
                onClick={handleExportVideo}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-brand-primary bg-brand-primary px-3 text-xs font-bold text-white transition-colors hover:brightness-110 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                <span>
                  {exporting
                    ? `جاري التصدير... ${exportProgress}%`
                    : 'تحميل MP4 (1080p)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الفيديو"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-brand-text hover:border-brand-accent"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* شاشة الفيديو */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {/* أدوات المالك لتسجيل الفيديو بالصوت أو حفظه داخل الموقع */}
          {isOwner && (
            <div className="mb-3 rounded-2xl border border-brand-accent/30 bg-brand-surface/75 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-brand-accent">
                  <Video className="h-4 w-4" />
                  <span>
                    {savedMeta.exists
                      ? `فيديو الموقع محفوظ حالياً (${((savedMeta.sizeBytes || 0) / (1024 * 1024)).toFixed(1)} MB) ويعرض للجميع بالصوت`
                      : 'استوديو المالك: سجّل الفيديو بصوتك أو ثبّته بالصوت المصري داخل الموقع'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isMicRecording && (
                    <>
                      <button
                        type="button"
                        disabled={exporting || savingToSite}
                        onClick={handleStartMicRecording}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/35 disabled:opacity-60"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        <span>تسجيل بصوتي وحفظه بالموقع</span>
                      </button>

                      <button
                        type="button"
                        disabled={exporting || savingToSite}
                        onClick={handleSaveBuiltInVideoToSite}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-brand-accent/50 bg-brand-accent/15 px-3 text-xs font-bold text-brand-accent transition-colors hover:bg-brand-accent hover:text-brand-bg disabled:opacity-60"
                      >
                        {savingToSite ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        <span>تثبيت الفيديو بالصوت المصري بالموقع</span>
                      </button>

                      <input
                        ref={uploadInputRef}
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={handleUploadVideoFile}
                      />
                      <button
                        type="button"
                        disabled={exporting || savingToSite}
                        onClick={() => uploadInputRef.current?.click()}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3 text-xs font-bold text-brand-text transition-colors hover:border-brand-accent disabled:opacity-60"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>رفع فيديو MP4 جاهز</span>
                      </button>
                    </>
                  )}

                  {savedMeta.exists && !isMicRecording && (
                    <>
                      <button
                        type="button"
                        disabled={exporting || savingToSite}
                        onClick={() => setOwnerStudioMode((prev) => !prev)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-brand-accent/40 bg-brand-bg px-3 text-xs font-bold text-brand-accent"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{ownerStudioMode ? 'مشاهدة الفيديو المحفوظ' : 'معاينة العرض التفاعلي'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={exporting || savingToSite}
                        onClick={handleDeleteSavedVideo}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-500/15 px-2.5 text-xs font-bold text-red-200 hover:bg-red-500/30 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف المحفوظ</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {isMicRecording && (
                <div className="mt-3 rounded-xl border border-rose-400/45 bg-rose-500/15 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-rose-200">
                      <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
                      <span>جاري التسجيل بصوتك الآن · {formatClock(micRecordSec)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          advanceToChapter(activeIdx + 1);
                          setIsPlaying(true);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-brand-accent/50 bg-brand-bg px-3 text-xs font-bold text-brand-accent"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>المشهد التالي ({activeIdx + 1}/12)</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleFinishMicRecording}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>إنهاء وحفظ بالموقع</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelMicRecording}
                        className="inline-flex h-8 items-center rounded-lg border border-white/20 bg-white/5 px-2.5 text-xs font-bold text-slate-200"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 rounded-lg bg-black/30 px-3 py-2 text-xs leading-relaxed text-brand-text">
                    <strong className="text-brand-accent">النص المقترح للمشهد {activeIdx + 1}: </strong>
                    {chapters[activeIdx]?.narration}
                  </p>
                </div>
              )}
            </div>
          )}

          {audioError && !showingSavedVideo && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
              <span>{audioError}</span>
              <button
                type="button"
                disabled={exporting}
                onClick={() => {
                  ttsQuotaBlockedRef.current = false;
                  setAudioError(null);
                  stopAudioPlayback();
                  if (voiceEnabled && isPlaying) {
                    void playChapterAudio(activeIdx, selectedVoice, sceneTimeRef.current);
                  }
                }}
                className="rounded-lg border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-400/25"
              >
                إعادة محاولة الصوت
              </button>
            </div>
          )}
          {autoplayBlocked && voiceEnabled && !showingSavedVideo && !isMicRecording && (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-brand-accent/40 bg-brand-accent/10 px-4 py-2 text-xs text-brand-accent">
              <span>المتصفح ينتظر تفاعل لتشغيل الصوت — اضغط لتشغيل الصوت الآن</span>
              <button
                type="button"
                onClick={() => {
                  ensureUnlockedAudio();
                  setAutoplayBlocked(false);
                  void playChapterAudio(activeIdx, selectedVoice, sceneTimeRef.current);
                }}
                className="rounded-lg bg-brand-accent px-3 py-1 text-[11px] font-bold text-brand-bg"
              >
                تشغيل الصوت
              </button>
            </div>
          )}
          {exportNote && (
            <p className="mb-3 rounded-xl border border-brand-accent/35 bg-brand-surface px-4 py-2 text-xs text-brand-accent">
              {exportNote}
            </p>
          )}

          {showingSavedVideo ? (
            <div className="relative overflow-hidden rounded-2xl border border-brand-accent/25 bg-black shadow-2xl">
              <video
                key={savedMeta.updatedAt || 'saved'}
                src={`/api/video/saved-explainer.mp4?v=${encodeURIComponent(savedMeta.updatedAt || '1')}`}
                controls
                playsInline
                preload="metadata"
                className="aspect-video w-full bg-black"
              />
            </div>
          ) : (
          <div className="relative overflow-hidden rounded-2xl border border-brand-accent/25 bg-brand-bg shadow-2xl">
            <div className="relative flex items-center justify-center bg-black/25">
              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                onClick={() => {
                  if (exporting || isMicRecording) return;
                  ensureUnlockedAudio();
                  if (autoplayBlocked && voiceEnabled && isPlaying) {
                    setAutoplayBlocked(false);
                    void playChapterAudio(activeIdx, selectedVoice, sceneTimeRef.current);
                    return;
                  }
                  setIsPlaying((prev) => !prev);
                }}
                className="aspect-video w-full cursor-pointer"
              />
              {autoplayBlocked && voiceEnabled && !exporting && !isMicRecording && (
                <button
                  type="button"
                  onClick={() => {
                    ensureUnlockedAudio();
                    setAutoplayBlocked(false);
                    void playChapterAudio(activeIdx, selectedVoice, sceneTimeRef.current);
                  }}
                  className="absolute bottom-4 left-4 z-10 inline-flex items-center gap-2 rounded-xl border border-brand-accent bg-brand-bg/90 px-4 py-2 text-xs font-bold text-brand-accent shadow-lg backdrop-blur-md hover:bg-brand-accent hover:text-brand-bg"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>اضغط لتشغيل التعليق الصوتي</span>
                </button>
              )}
            </div>

            {/* شريط التحكم في المشغل */}
            <div className="flex flex-wrap items-center gap-2.5 border-t border-brand-accent/15 bg-brand-bg/95 px-4 py-2.5">
              <button
                type="button"
                disabled={exporting}
                onClick={() => {
                  ensureUnlockedAudio();
                  setIsPlaying((prev) => !prev);
                }}
                aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-accent text-brand-bg transition-transform hover:scale-105 disabled:opacity-60"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => {
                  advanceToChapter(activeIdx - 1);
                  setIsPlaying(true);
                }}
                aria-label="المشهد السابق"
                title="المشهد السابق"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-brand-text hover:border-brand-accent"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => {
                  advanceToChapter(activeIdx + 1);
                  setIsPlaying(true);
                }}
                aria-label="المشهد التالي"
                title="المشهد التالي"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-brand-text hover:border-brand-accent"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => {
                  advanceToChapter(0);
                  setIsPlaying(true);
                }}
                aria-label="إعادة من البداية"
                title="إعادة من البداية"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-brand-text hover:border-brand-accent"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <div className="flex flex-1 items-center gap-3" dir="ltr">
                <span className="text-xs font-bold text-brand-accent tabular-nums">
                  {formatClock(globalCurrentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, totalDuration - 0.1)}
                  step={0.1}
                  disabled={exporting}
                  value={globalCurrentTime}
                  aria-label="التحكم في وقت الفيديو"
                  onChange={(e) => jumpToGlobalTime(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-brand-accent"
                />
                <span className="text-xs text-brand-text/75 tabular-nums">
                  {formatClock(totalDuration)}
                </span>
              </div>
            </div>
          </div>
          )}

          {/* أزرار الانتقال المباشر بين الـ 12 فصلاً */}
          {!showingSavedVideo && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-bold text-brand-secondary">
              فصول الشرح الكاملة (من تسجيل الدخول إلى شجرة الزوار 3D):
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {chapters.map((ch, idx) => {
                const active = idx === activeIdx;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={exporting}
                    onClick={() => {
                      advanceToChapter(idx);
                      setIsPlaying(true);
                    }}
                    className={`rounded-xl border px-3 py-2 text-right transition-colors ${
                      active
                        ? 'border-brand-accent bg-brand-accent text-brand-bg'
                        : 'border-brand-accent/20 bg-brand-surface/70 text-brand-text hover:border-brand-accent/60'
                    }`}
                  >
                    <p
                      className={`text-[10px] font-bold ${
                        active ? 'text-brand-bg/80' : 'text-brand-accent'
                      }`}
                    >
                      {ch.badge}
                    </p>
                    <p className="mt-0.5 truncate text-xs font-bold">{ch.title}</p>
                  </button>
                );
              })}
            </div>
          </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface CanvasThemeTokens {
  cBg: string;
  cSurface: string;
  cPrimary: string;
  cSecondary: string;
  cAccent: string;
  cText: string;
  accentInk: string;
  primaryInk: string;
  primaryRgb: string;
  secondaryRgb: string;
  accentRgb: string;
  textRgb: string;
}

function drawMockupVisual(
  ctx: CanvasRenderingContext2D,
  type: VisualType,
  x: number,
  y: number,
  w: number,
  _h: number,
  t: number,
  storeName: string,
  categories: [CategoryMeta, CategoryMeta, CategoryMeta],
  theme: CanvasThemeTokens
) {
  const {
    cBg,
    cSurface,
    cPrimary,
    cSecondary,
    cAccent,
    cText,
    accentInk,
    primaryInk,
    primaryRgb,
    secondaryRgb,
    accentRgb,
    textRgb,
  } = theme;

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';

  if (type === 'auth_gate') {
    drawRoundedRect(ctx, x + 28, y + 6, w - 56, 410, 20);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = '800 21px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.textAlign = 'center';
    ctx.fillText(`بوابة الدخول · ${storeName}`, x + w / 2, y + 48);

    // Email & password input mock fields
    ['البريد الإلكتروني: user@example.com', 'كلمة المرور: ••••••••'].forEach((lbl, i) => {
      const fy = y + 72 + i * 56;
      drawRoundedRect(ctx, x + 56, fy, w - 112, 42, 12);
      ctx.fillStyle = cSurface;
      ctx.fill();
      ctx.strokeStyle = `rgba(${accentRgb}, 0.28)`;
      ctx.stroke();
      ctx.font = '500 14px Cairo, sans-serif';
      ctx.fillStyle = cText;
      ctx.textAlign = 'right';
      ctx.fillText(lbl, x + w - 72, fy + 26);
    });

    // Primary Sign-in Button
    const isGuestTurn = (t % 6) > 3;
    drawRoundedRect(ctx, x + 56, y + 190, w - 112, 46, 12);
    ctx.fillStyle = cAccent;
    ctx.fill();
    ctx.font = '800 16px Cairo, sans-serif';
    ctx.fillStyle = accentInk;
    ctx.textAlign = 'center';
    ctx.fillText('تسجيل الدخول / المتابعة عبر جوجل', x + w / 2, y + 219);

    // Guest Mode Button
    drawRoundedRect(ctx, x + 56, y + 256, w - 112, 50, 12);
    ctx.fillStyle = isGuestTurn ? `rgba(${primaryRgb}, 0.55)` : cSurface;
    ctx.fill();
    ctx.strokeStyle = cAccent;
    ctx.lineWidth = isGuestTurn ? 2 : 1.2;
    ctx.stroke();
    ctx.font = '800 16px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('👁 الدخول كضيف (تصفح المتجر فقط)', x + w / 2, y + 287);

    // Restriction notice box
    drawRoundedRect(ctx, x + 56, y + 324, w - 112, 68, 12);
    ctx.fillStyle = `rgba(${primaryRgb}, 0.24)`;
    ctx.fill();
    ctx.font = '600 13.5px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('وضع الضيف يعرض المنتجات والأسعار والمقارنة', x + w / 2, y + 352);
    ctx.fillStyle = cSecondary;
    ctx.fillText('وللشراء يلزم تسجيل الدخول بحسابك', x + w / 2, y + 376);

    drawPointerCursor(
      ctx,
      x + w / 2 + 20,
      isGuestTurn ? y + 282 : y + 214,
      (t * 0.8) % 1,
      cAccent,
      cBg
    );
  } else if (type === 'hero_settings') {
    // Top Header Bar inside Mockup
    drawRoundedRect(ctx, x, y + 4, w, 58, 14);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.38)`;
    ctx.stroke();

    ctx.font = '800 17px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText(storeName, x + w - 20, y + 39);

    // User avatar chip + Settings gear right beside it
    drawRoundedRect(ctx, x + 128, y + 15, 118, 36, 10);
    ctx.fillStyle = cSurface;
    ctx.fill();
    ctx.font = '700 13px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.textAlign = 'center';
    ctx.fillText('👤 حسابي', x + 187, y + 38);

    drawRoundedRect(ctx, x + 16, y + 15, 102, 36, 10);
    ctx.fillStyle = cAccent;
    ctx.fill();
    ctx.fillStyle = accentInk;
    ctx.fillText('⚙ الإعدادات', x + 67, y + 38);
    ctx.textAlign = 'right';

    // Open Settings Dropdown Card
    drawRoundedRect(ctx, x + 16, y + 74, 290, 198, 16);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = cAccent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const activeRow = Math.floor(t * 0.8) % 3;
    const rows = [
      { label: 'وضع الإضاءة', badge: (t % 4) > 2 ? 'نهاري' : 'ليلي' },
      { label: 'تساقط الثلج', badge: (t % 3) > 1.5 ? 'متوقف' : 'مفعّل' },
      { label: 'فيديو شرح الموقع', badge: 'تشغيل' },
    ];
    rows.forEach((r, idx) => {
      const ry = y + 92 + idx * 54;
      drawRoundedRect(ctx, x + 28, ry, 266, 44, 10);
      ctx.fillStyle = idx === activeRow ? `rgba(${primaryRgb}, 0.45)` : cSurface;
      ctx.fill();
      ctx.font = '700 14px Cairo, sans-serif';
      ctx.fillStyle = cText;
      ctx.fillText(r.label, x + 282, ry + 27);
      ctx.fillStyle = cAccent;
      ctx.textAlign = 'left';
      ctx.fillText(r.badge, x + 40, ry + 27);
      ctx.textAlign = 'right';
    });

    // Hero Showcase beside dropdown
    drawRoundedRect(ctx, x + 322, y + 74, w - 322, 198, 16);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${secondaryRgb}, 0.4)`;
    ctx.stroke();
    ctx.font = '800 18px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('واجهة منظمة', x + w - 18, y + 124);
    ctx.font = '500 14px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('تناسق تام للألوان', x + w - 18, y + 164);
    ctx.fillText('وتساقط ثلج هادئ', x + w - 18, y + 196);

    // Bottom info banner
    drawRoundedRect(ctx, x, y + 292, w, 124, 18);
    ctx.fillStyle = `rgba(${primaryRgb}, 0.28)`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
    ctx.stroke();
    ctx.font = '700 18px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('الشريط العلوي في مستوى واحد بدون أي زحام', x + w - 20, y + 344);
    ctx.font = '500 14px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('إعدادات المظهر والثلج كلها في مكان واحد جنب اسمك', x + w - 20, y + 382);

    drawPointerCursor(ctx, x + 150, y + 114 + activeRow * 54, (t * 0.8) % 1, cAccent, cBg);
  } else if (type === 'categories') {
    const activeCat = Math.floor(t * 0.85) % 4;
    const pills = ['الكل', ...categories.map((c) => c.label)];
    const pw = (w - 24) / 4;
    pills.forEach((lbl, idx) => {
      const px = x + w - (idx + 1) * pw - idx * 8;
      const isAct = activeCat === idx;
      drawRoundedRect(ctx, px, y + 12, pw, 42, 12);
      ctx.fillStyle = isAct ? cAccent : cBg;
      ctx.fill();
      ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
      ctx.stroke();
      ctx.font = '700 13px Cairo, sans-serif';
      ctx.fillStyle = isAct ? accentInk : cText;
      ctx.textAlign = 'center';
      ctx.fillText(lbl, px + pw / 2, y + 38);
      ctx.textAlign = 'right';
    });

    const tileW = (w - 24) / 3;
    categories.forEach((cat, i) => {
      const tx = x + w - (i + 1) * tileW - i * 12;
      const ty = y + 80;
      const lift = Math.sin(t * 2.5 + i) * 4;
      drawRoundedRect(ctx, tx, ty + lift, tileW, 174, 18);
      ctx.fillStyle = cBg;
      ctx.fill();
      ctx.strokeStyle = activeCat === i + 1 ? cAccent : `rgba(${secondaryRgb}, 0.42)`;
      ctx.lineWidth = activeCat === i + 1 ? 2 : 1.2;
      ctx.stroke();

      ctx.font = '700 17px Cairo, sans-serif';
      ctx.fillStyle = cAccent;
      ctx.fillText(cat.label, tx + tileW - 14, ty + lift + 56);
      ctx.font = '500 13px Cairo, sans-serif';
      ctx.fillStyle = cText;
      ctx.fillText('4 منتجات متوفرة', tx + tileW - 14, ty + lift + 98);
      ctx.fillStyle = cSecondary;
      ctx.fillText('عرض القسم ←', tx + tileW - 14, ty + lift + 138);
    });

    drawRoundedRect(ctx, x, y + 280, w, 134, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.32)`;
    ctx.stroke();
    ctx.font = '700 18px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('♥ قائمة المفضلة الخاصة بك', x + w - 22, y + 332);
    ctx.font = '500 15px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('اضغط على القلب في أي منتج لحفظه والرجوع إليه فوراً', x + w - 22, y + 372);

    const curPx = x + w - (activeCat + 1) * pw - activeCat * 8 + pw / 2;
    drawPointerCursor(ctx, curPx, y + 34, (t * 0.85) % 1, cAccent, cBg);
  } else if (type === 'search_budget') {
    drawRoundedRect(ctx, x, y + 4, w, 58, 16);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = cAccent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const queryChars = 'Trinx M136 Pro · 29"'.slice(
      0,
      Math.max(1, Math.min(20, Math.floor((t * 8) % 24)))
    );
    ctx.font = '600 18px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText(`بحث: ${queryChars}|`, x + w - 22, y + 40);

    drawRoundedRect(ctx, x + 20, y + 17, 130, 32, 10);
    ctx.fillStyle = `rgba(${primaryRgb}, 0.45)`;
    ctx.fill();
    ctx.font = '700 12px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.textAlign = 'center';
    ctx.fillText('3 نتائج مطابقة', x + 85, y + 38);
    ctx.textAlign = 'right';

    drawRoundedRect(ctx, x, y + 80, w, 118, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.3)`;
    ctx.stroke();

    const minP = Math.round(2500 + Math.sin(t * 1.6) * 800);
    const maxP = Math.round(11500 + Math.cos(t * 1.6) * 1200);
    ctx.font = '700 17px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText(
      `الميزانية: من ${minP.toLocaleString('en-US')} إلى ${maxP.toLocaleString('en-US')} ج.م`,
      x + w - 22,
      y + 120
    );

    ctx.fillStyle = `rgba(${textRgb}, 0.16)`;
    drawRoundedRect(ctx, x + 28, y + 154, w - 56, 8, 4);
    ctx.fill();
    const animStart = 76 + Math.sin(t * 1.6) * 24;
    const animWidth = 260 + Math.cos(t * 1.6) * 32;
    ctx.fillStyle = cAccent;
    drawRoundedRect(ctx, x + animStart, y + 154, animWidth, 8, 4);
    ctx.fill();

    [x + animStart, x + animStart + animWidth].forEach((hx) => {
      ctx.fillStyle = cText;
      ctx.beginPath();
      ctx.arc(hx, y + 158, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cAccent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });

    for (let i = 0; i < 2; i += 1) {
      const cy = y + 216 + i * 106;
      drawRoundedRect(ctx, x, cy, w, 92, 16);
      ctx.fillStyle = cBg;
      ctx.fill();
      ctx.strokeStyle = `rgba(${secondaryRgb}, 0.42)`;
      ctx.stroke();
      ctx.font = '700 18px Cairo, sans-serif';
      ctx.fillStyle = cText;
      ctx.fillText(
        i === 0 ? 'Trinx M136 Pro · فرامل ديسك شيمانو' : 'Galaxy RL420 · سرعات طريق أصلية',
        x + w - 22,
        cy + 38
      );
      ctx.font = '700 16px Cairo, sans-serif';
      ctx.fillStyle = cAccent;
      ctx.fillText(i === 0 ? '9,450 ج.م' : '8,200 ج.م', x + w - 22, cy + 70);
    }

    drawPointerCursor(ctx, x + animStart + animWidth, y + 158, (t * 0.9) % 1, cAccent, cBg);
  } else if (type === 'size_compare') {
    drawRoundedRect(ctx, x, y + 4, w, 170, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
    ctx.stroke();

    const heightVal = Math.round(172 + Math.sin(t * 1.8) * 11);
    const wheel = heightVal < 168 ? '26"' : heightVal < 180 ? '27.5"' : '29"';
    ctx.font = '700 19px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText(`حاسبة المقاس · طولك: ${heightVal} سم`, x + w - 22, y + 42);
    ctx.font = '600 16px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText(`المقاس الأنسب لك: عجلات ${wheel} · ثبات وراحة كاملة`, x + w - 22, y + 84);
    drawRoundedRect(ctx, x + 22, y + 108, w - 44, 44, 12);
    ctx.fillStyle = cAccent;
    ctx.fill();
    ctx.font = '700 16px Cairo, sans-serif';
    ctx.fillStyle = accentInk;
    ctx.textAlign = 'center';
    ctx.fillText('عرض الدراجات المناسبة لطولك فوراً', x + w / 2, y + 136);
    ctx.textAlign = 'right';

    const colW = (w - 24) / 3;
    ['المواصفات', 'السعر', 'التقييم'].forEach((label, i) => {
      const cx = x + w - (i + 1) * colW - i * 12;
      const cy = y + 194;
      const isBest = i === 1;
      drawRoundedRect(ctx, cx, cy, colW, 224, 16);
      ctx.fillStyle = isBest ? `rgba(${primaryRgb}, 0.3)` : cBg;
      ctx.fill();
      ctx.strokeStyle = isBest ? cAccent : `rgba(${secondaryRgb}, 0.38)`;
      ctx.lineWidth = isBest ? 2 : 1.2;
      ctx.stroke();

      if (isBest) {
        drawRoundedRect(ctx, cx + 16, cy - 12, colW - 32, 24, 8);
        ctx.fillStyle = cAccent;
        ctx.fill();
        ctx.font = '800 11px Cairo, sans-serif';
        ctx.fillStyle = accentInk;
        ctx.textAlign = 'center';
        ctx.fillText('★ الأنسب قيمة', cx + colW / 2, cy + 4);
        ctx.textAlign = 'right';
      }

      ctx.font = '700 17px Cairo, sans-serif';
      ctx.fillStyle = cAccent;
      ctx.fillText(`منتج ${i + 1}`, cx + colW - 14, cy + 42);
      ctx.font = '500 14px Cairo, sans-serif';
      ctx.fillStyle = cText;
      ctx.fillText(`${label}: ممتاز`, cx + colW - 14, cy + 88);
      ctx.fillText('✓ متاح للشحن', cx + colW - 14, cy + 128);
      ctx.fillText('★ 4.9 / 5', cx + colW - 14, cy + 168);
    });

    drawPointerCursor(ctx, x + w / 2, y + 130, (t * 0.8) % 1, cAccent, cBg);
  } else if (type === 'product_detail') {
    drawRoundedRect(ctx, x, y + 6, w, 412, 20);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
    ctx.stroke();

    ctx.font = '800 22px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('اختيار المقاس واللون + التقييمات الحقيقية', x + w - 24, y + 48);

    const activeSz = Math.floor(t * 0.9) % 3;
    ['26"', '27.5"', '29"'].forEach((sz, i) => {
      const bx = x + w - 24 - (i + 1) * 90 - i * 10;
      drawRoundedRect(ctx, bx, y + 76, 90, 40, 10);
      ctx.fillStyle = i === activeSz ? cAccent : cSurface;
      ctx.fill();
      ctx.strokeStyle = `rgba(${accentRgb}, 0.45)`;
      ctx.stroke();
      ctx.font = '700 16px Cairo, sans-serif';
      ctx.fillStyle = i === activeSz ? accentInk : cText;
      ctx.textAlign = 'center';
      ctx.fillText(sz, bx + 45, y + 102);
      ctx.textAlign = 'right';
    });

    [cPrimary, cSecondary, cAccent].forEach((col, cIdx) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x + 44 + cIdx * 36, y + 96, 12, 0, Math.PI * 2);
      ctx.fill();
      if (cIdx === activeSz) {
        ctx.strokeStyle = cText;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    });

    drawRoundedRect(ctx, x + 24, y + 140, w - 48, 54, 14);
    ctx.fillStyle = `rgba(${primaryRgb}, 0.45)`;
    ctx.fill();
    ctx.strokeStyle = cSecondary;
    ctx.stroke();
    ctx.font = '700 17px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('استفسار مباشر على واتساب · نسخ رابط المنتج', x + w - 44, y + 174);

    drawRoundedRect(ctx, x + 24, y + 216, w - 48, 176, 16);
    ctx.fillStyle = cSurface;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.25)`;
    ctx.stroke();
    ctx.font = '700 17px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('★★★★★  عميل موثق · تقييم حقيقي', x + w - 42, y + 258);
    ctx.font = '500 16px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('“خامة أصلية وتوصيل سريع والدفع بعد المعاينة.”', x + w - 42, y + 300);
    ctx.fillStyle = cSecondary;
    ctx.fillText('إضافة تقييمك متاحة مباشرة بعد تسجيل الدخول', x + w - 42, y + 344);

    const activeBx = x + w - 24 - (activeSz + 1) * 90 - activeSz * 10 + 45;
    drawPointerCursor(ctx, activeBx, y + 96, (t * 0.9) % 1, cAccent, cBg);
  } else if (type === 'cart_coupon') {
    drawRoundedRect(ctx, x, y + 6, w, 136, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
    ctx.stroke();
    ctx.font = '700 18px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('منتجات العربة محفوظة ومتزامنة مع حسابك', x + w - 22, y + 48);
    ctx.font = '600 16px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('الكمية: 1 × 9,450 ج.م · التحكم بالزيادة أو الحذف', x + w - 22, y + 90);

    drawRoundedRect(ctx, x, y + 160, w, 132, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = cAccent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '800 20px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('كوبون الخصم: WELCOME10 (-10%) ✓', x + w - 22, y + 212);
    ctx.font = '600 15px Cairo, sans-serif';
    ctx.fillStyle = cSecondary;
    ctx.fillText('توفير فوري: -945 ج.م · الصافي: 8,505 ج.م', x + w - 22, y + 252);

    drawRoundedRect(ctx, x, y + 312, w, 104, 18);
    ctx.fillStyle = cAccent;
    ctx.fill();
    ctx.font = '800 21px Cairo, sans-serif';
    ctx.fillStyle = accentInk;
    ctx.textAlign = 'center';
    ctx.fillText('إتمام الطلب والمتابعة لبيانات الشحن ←', x + w / 2, y + 372);
    ctx.textAlign = 'right';

    drawPointerCursor(ctx, x + w / 2, y + 212, (t * 0.85) % 1, cAccent, cBg);
  } else if (type === 'checkout_shipping') {
    const govs = ['القاهرة والجيزة (48 ساعة)', 'الإسكندرية والدلتا (2-3 أيام)', 'محافظات الصعيد (3-4 أيام)'];
    const actGov = Math.floor(t * 0.8) % 3;

    drawRoundedRect(ctx, x, y + 6, w, 290, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
    ctx.stroke();

    ctx.font = '800 19px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('اختر المحافظة وموعد التوصيل المتوقع:', x + w - 22, y + 48);

    govs.forEach((gLabel, gi) => {
      const gy = y + 72 + gi * 54;
      const sel = gi === actGov;
      drawRoundedRect(ctx, x + 22, gy, w - 44, 44, 12);
      ctx.fillStyle = sel ? `rgba(${primaryRgb}, 0.48)` : cSurface;
      ctx.fill();
      ctx.strokeStyle = sel ? cAccent : `rgba(${accentRgb}, 0.2)`;
      ctx.stroke();
      ctx.font = '700 15px Cairo, sans-serif';
      ctx.fillStyle = sel ? cAccent : cText;
      ctx.fillText(gLabel, x + w - 38, gy + 28);
    });

    ctx.font = '700 16px Cairo, sans-serif';
    ctx.fillStyle = cSecondary;
    ctx.fillText('✓ شحن مجاني للطلبات المؤهلة · الدفع عند الاستلام بعد المعاينة', x + w - 22, y + 266);

    drawRoundedRect(ctx, x, y + 314, w, 102, 18);
    ctx.fillStyle = cAccent;
    ctx.fill();
    ctx.font = '800 22px Cairo, sans-serif';
    ctx.fillStyle = accentInk;
    ctx.textAlign = 'center';
    ctx.fillText('تأكيد وإرسال الطلب الآن ✓', x + w / 2, y + 372);
    ctx.textAlign = 'right';

    drawPointerCursor(ctx, x + w / 2, y + 365, (t * 0.9) % 1, primaryInk, cAccent);
  } else if (type === 'orders_invoice') {
    const steps = ['طلب جديد', 'تم التأكيد', 'جاري الشحن', 'تم التسليم'];
    const activeStep = Math.floor((t * 1.1) % 4);
    const sw = (w - 30) / 4;

    ctx.fillStyle = `rgba(${textRgb}, 0.14)`;
    ctx.fillRect(x + 30, y + 54, w - 60, 4);
    ctx.fillStyle = cAccent;
    const progW = ((activeStep + 0.5) / 4) * (w - 60);
    ctx.fillRect(x + w - 30 - progW, y + 54, progW, 4);

    steps.forEach((label, i) => {
      const sx = x + w - (i + 1) * sw - i * 10;
      const done = i <= activeStep;
      drawRoundedRect(ctx, sx, y + 16, sw, 80, 14);
      ctx.fillStyle = done ? cPrimary : cBg;
      ctx.fill();
      ctx.strokeStyle = done ? cAccent : 'rgba(255,255,255,0.16)';
      ctx.lineWidth = done ? 2 : 1;
      ctx.stroke();
      ctx.font = '700 14px Cairo, sans-serif';
      ctx.fillStyle = done ? primaryInk : cText;
      ctx.textAlign = 'center';
      ctx.fillText(label, sx + sw / 2, y + 62);
      ctx.textAlign = 'right';
    });

    drawRoundedRect(ctx, x + 22, y + 116, w - 44, 300, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.font = '800 21px Cairo, sans-serif';
    ctx.fillStyle = cPrimary;
    ctx.fillText(`فاتورة إلكترونية معتمدة · ${storeName}`, x + w - 46, y + 162);
    ctx.font = '600 16px Cairo, sans-serif';
    ctx.fillStyle = '#182008';
    ctx.fillText('رقم الطلب: #LQ-502814 · الحالة: جاري الشحن', x + w - 46, y + 202);
    ctx.fillText('الإجمالي شامل الشحن: 9,450 ج.م', x + w - 46, y + 240);

    drawRoundedRect(ctx, x + 46, y + 340, 210, 48, 12);
    ctx.fillStyle = cPrimary;
    ctx.fill();
    ctx.font = '700 15px Cairo, sans-serif';
    ctx.fillStyle = primaryInk;
    ctx.textAlign = 'center';
    ctx.fillText('طباعة / حفظ PDF', x + 151, y + 370);

    drawRoundedRect(ctx, x + 276, y + 340, 200, 48, 12);
    ctx.fillStyle = cSurface;
    ctx.fill();
    ctx.fillStyle = cAccent;
    ctx.fillText('إعادة الطلب بضغطة زر', x + 376, y + 370);
    ctx.textAlign = 'right';

    drawPointerCursor(ctx, x + 151, y + 364, (t * 0.8) % 1, cAccent, cBg);
  } else if (type === 'support_profile') {
    drawRoundedRect(ctx, x, y + 6, w, 250, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
    ctx.stroke();

    ctx.font = '800 18px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('💬 شات الدعم المباشر الفوري', x + w - 22, y + 46);

    // Bubble 1 (customer)
    drawRoundedRect(ctx, x + 120, y + 72, w - 144, 56, 14);
    ctx.fillStyle = `rgba(${primaryRgb}, 0.45)`;
    ctx.fill();
    ctx.font = '600 15px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('السلام عليكم، إيه أنسب مقاس لطول 175 سم؟', x + w - 40, y + 106);

    // Bubble 2 (owner reply)
    const replyVisible = easeOutCubic(Math.max(0, t - 1.2) / 0.6);
    ctx.save();
    ctx.globalAlpha = replyVisible;
    drawRoundedRect(ctx, x + 24, y + 144, w - 130, 56, 14);
    ctx.fillStyle = cSurface;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.35)`;
    ctx.stroke();
    ctx.font = '600 15px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('أهلاً بك! مقاس 27.5 بوصة ممتاز جداً لطولك ✓', x + w - 122, y + 178);
    ctx.restore();

    // Profile Edit Card below
    drawRoundedRect(ctx, x, y + 276, w, 140, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${secondaryRgb}, 0.38)`;
    ctx.stroke();
    ctx.fillStyle = cAccent;
    ctx.beginPath();
    ctx.arc(x + w - 58, y + 346, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '800 19px Cairo, sans-serif';
    ctx.fillStyle = accentInk;
    ctx.textAlign = 'center';
    ctx.fillText('👤', x + w - 58, y + 354);
    ctx.textAlign = 'right';
    ctx.font = '700 18px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.fillText('تعديل الملف الشخصي (الاسم والصورة)', x + w - 106, y + 332);
    ctx.font = '500 14.5px Cairo, sans-serif';
    ctx.fillStyle = cSecondary;
    ctx.fillText('أي تعديل ينعكس فوراً في الحساب وعلى شجرة الزوار', x + w - 106, y + 368);
  } else if (type === 'owner_controls') {
    const presets = ['متجر دراجات', 'كاميرات مراقبة', 'سوبر ماركت', 'إلكترونيات ذكية'];
    const pw = (w - 16) / 2;
    const activePreset = Math.floor(t * 0.85) % 4;
    presets.forEach((p, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const px = x + w - (col + 1) * pw - col * 16;
      const py = y + 8 + row * 84;
      const active = activePreset === i;
      drawRoundedRect(ctx, px, py, pw, 70, 14);
      ctx.fillStyle = active ? cPrimary : cBg;
      ctx.fill();
      ctx.strokeStyle = active ? cAccent : `rgba(${accentRgb}, 0.25)`;
      ctx.stroke();
      ctx.font = '700 16px Cairo, sans-serif';
      ctx.fillStyle = active ? primaryInk : cText;
      ctx.fillText(p, px + pw - 16, py + 42);
    });

    drawRoundedRect(ctx, x, y + 186, w, 232, 18);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.32)`;
    ctx.stroke();

    ctx.font = '700 17.5px Cairo, sans-serif';
    ctx.fillStyle = cAccent;
    ctx.fillText('للمالك فقط: ألوان المتجر + النشاط التجاري + المبيعات', x + w - 22, y + 224);

    const bars = [0.48, 0.72, 0.64, 0.92, 0.8];
    bars.forEach((ratio, i) => {
      const bh = 122 * ratio * easeOutCubic(Math.min(1, t / 0.8));
      const bx = x + 42 + i * 94;
      const by = y + 394 - bh;
      drawRoundedRect(ctx, bx, by, 52, bh, 10);
      ctx.fillStyle = i === 3 ? cAccent : cSecondary;
      ctx.fill();
    });

    const pCol = activePreset % 2;
    const pRow = Math.floor(activePreset / 2);
    const curX = x + w - (pCol + 1) * pw - pCol * 16 + pw / 2;
    const curY = y + 8 + pRow * 84 + 35;
    drawPointerCursor(ctx, curX, curY, (t * 0.85) % 1, cAccent, cBg);
  } else {
    // 12 · 3D Visitor Tree Finale
    drawRoundedRect(ctx, x, y + 6, w, 314, 20);
    ctx.fillStyle = cBg;
    ctx.fill();
    ctx.strokeStyle = `rgba(${accentRgb}, 0.38)`;
    ctx.stroke();

    const cx = x + w / 2;
    const sway = Math.sin(t * 1.6) * 4;

    // Tree tiers
    [
      { topY: y + 44, baseW: 72, h: 86 },
      { topY: y + 96, baseW: 112, h: 98 },
      { topY: y + 150, baseW: 150, h: 110 },
    ].forEach((tier, ti) => {
      ctx.fillStyle = ti % 2 === 0 ? cPrimary : `rgba(${primaryRgb}, 0.85)`;
      ctx.beginPath();
      ctx.moveTo(cx + sway, tier.topY);
      ctx.lineTo(cx - tier.baseW / 2, tier.topY + tier.h);
      ctx.lineTo(cx + tier.baseW / 2, tier.topY + tier.h);
      ctx.closePath();
      ctx.fill();
    });

    // Golden topper star
    ctx.fillStyle = cAccent;
    ctx.beginPath();
    ctx.arc(cx + sway, y + 38, 13, 0, Math.PI * 2);
    ctx.fill();

    // 5 Orbiting 3D visitor badges around the tree
    const visitorNames = ['أحمد', 'سارة', 'بيشوي', 'مريم', 'كريم'];
    visitorNames.forEach((vName, i) => {
      const ang = t * 1.35 + (i * Math.PI * 2) / visitorNames.length;
      const vx = cx + Math.cos(ang) * 162;
      const vy = y + 156 + Math.sin(ang) * 52;
      ctx.fillStyle = cSurface;
      ctx.beginPath();
      ctx.arc(vx, vy, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cAccent;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '700 10.5px Cairo, sans-serif';
      ctx.fillStyle = cAccent;
      ctx.textAlign = 'center';
      ctx.fillText(vName, vx, vy + 4);
    });

    ctx.font = '800 17px Cairo, sans-serif';
    ctx.fillStyle = cText;
    ctx.textAlign = 'center';
    ctx.fillText('شجرة الزوار 3D التفاعلية · تدور 360 درجة', cx, y + 298);
    ctx.textAlign = 'right';

    drawRoundedRect(ctx, x, y + 334, w, 84, 16);
    ctx.fillStyle = cAccent;
    ctx.fill();
    ctx.font = '800 18px Cairo, sans-serif';
    ctx.fillStyle = accentInk;
    ctx.textAlign = 'center';
    ctx.fillText('سجّل دخولك أو تصفح كضيف وابدأ رحلتك الآن!', x + w / 2, y + 384);
    ctx.textAlign = 'right';
  }

  ctx.restore();
}
