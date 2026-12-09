import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function translateSupabaseError(error: unknown): string {
  const raw =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error
          ? String((error as { message: unknown }).message)
          : '';

  const msg = raw.toLowerCase();

  if (msg.includes('owner_cannot_decorate') || msg.includes('violates row-level security policy')) {
    return 'لا يمكنك إضافة زينة على شجرتك الخاصة. شارك الرابط مع أصدقائك ليعلّقوا أمنياتهم!';
  }
  if (msg.includes('visitor_limit_reached')) {
    return 'وصلت للحد الأقصى للزينات على هذه الشجرة (3 زينات لكل زائر).';
  }
  if (msg.includes('invalid_ornament_coordinates')) {
    return 'الموضع المختار خارج حدود الشجرة، يرجى الضغط مباشرة على الشجرة.';
  }
  if (msg.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (msg.includes('email not confirmed')) {
    return 'يرجى تأكيد بريدك الإلكتروني من الرسالة المرسلة إليك أولاً.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول.';
  }
  if (msg.includes('password should be at least')) {
    return 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.';
  }
  if (msg.includes('unable to validate email address') || msg.includes('invalid email')) {
    return 'يرجى إدخال بريد إلكتروني صحيح.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'تم إرسال عدد كبير من الطلبات، يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
  }
  if (msg.includes('network') || msg.includes('failed to fetch')) {
    return 'تعذر الاتصال بالخادم، تحقق من اتصال الإنترنت وحاول مجدداً.';
  }
  if (msg.includes('provider is not enabled')) {
    return 'تسجيل الدخول عبر جوجل غير مفعّل حالياً في إعدادات المشروع.';
  }

  return raw ? 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.' : 'حدث خطأ أثناء تنفيذ العملية.';
}
