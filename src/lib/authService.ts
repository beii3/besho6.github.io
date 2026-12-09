import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { AuthUser } from '../types';
import { isSupabaseConfigured, supabase, translateSupabaseError } from './supabaseClient';

export const ADMIN_EMAIL = (
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim() || 'beshoy786786@gmail.com'
).toLowerCase();

export const OWNER_DISPLAY_NAME = 'bes7o9';

export function isAdminUser(user: AuthUser | null): boolean {
  if (!user || !user.email) return false;
  return user.email.trim().toLowerCase() === ADMIN_EMAIL;
}

function resolveDisplayName(email: string, rawName?: string): string | undefined {
  const trimmed = rawName?.trim();
  if (trimmed) return trimmed;
  if (email.trim().toLowerCase() === ADMIN_EMAIL) return OWNER_DISPLAY_NAME;
  return undefined;
}

const LOCAL_USERS_KEY = 'laqta_local_users_v1';
const LOCAL_SESSION_KEY = 'laqta_local_session_v1';
const PROFILE_OVERRIDES_KEY = 'laqta_profile_overrides_v1';

interface ProfileOverride {
  fullName?: string;
  avatarUrl?: string | null;
}

function readProfileOverrides(): Record<string, ProfileOverride> {
  try {
    const raw = localStorage.getItem(PROFILE_OVERRIDES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ProfileOverride>) : {};
  } catch {
    return {};
  }
}

function saveProfileOverride(user: AuthUser, override: ProfileOverride) {
  try {
    const map = readProfileOverrides();
    if (user.id) map[user.id] = override;
    if (user.email) map[user.email.trim().toLowerCase()] = override;
    localStorage.setItem(PROFILE_OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function applyProfileOverride(user: AuthUser): AuthUser {
  const map = readProfileOverrides();
  const keyById = user.id ? map[user.id] : undefined;
  const keyByEmail = user.email ? map[user.email.trim().toLowerCase()] : undefined;
  const override = keyById || keyByEmail;
  if (!override) return user;

  return {
    ...user,
    fullName: override.fullName !== undefined ? override.fullName : user.fullName,
    avatarUrl:
      override.avatarUrl === null
        ? undefined
        : override.avatarUrl !== undefined
          ? override.avatarUrl
          : user.avatarUrl,
  };
}

// In-memory only (cleared on sign-out, never persisted to storage)
let googleOAuthAccessToken: string | null = null;

export function getGoogleOAuthAccessToken(): string | null {
  return googleOAuthAccessToken;
}

function getFirebaseAuth(): Auth | null {
  try {
    if (!firebaseConfig?.apiKey || !firebaseConfig?.projectId) return null;
    const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    return getAuth(app);
  } catch {
    return null;
  }
}

function mapFirebaseUser(fbUser: FirebaseUser): AuthUser {
  const email = (fbUser.email ?? '').trim().toLowerCase();
  return applyProfileOverride({
    id: fbUser.uid,
    email,
    fullName: resolveDisplayName(email, fbUser.displayName ?? undefined),
    avatarUrl: fbUser.photoURL ?? undefined,
  });
}

function translateFirebaseGoogleError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  if (code === 'auth/popup-closed-by-user') {
    return 'تم إغلاق نافذة اختيار حساب جوجل قبل إتمام تسجيل الدخول.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'تم إلغاء الطلب السابق، يرجى المحاولة مرة أخرى.';
  }
  if (code === 'auth/popup-blocked') {
    return 'المتصفح منع فتح نافذة حسابات جوجل. يرجى السماح بالنوافذ المنبثقة لهذا الموقع والمحاولة مجدداً.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return host
      ? `نطاق الموقع (${host}) غير مضاف بعد في Firebase Console ← Authentication ← Settings ← Authorized domains لتسجيل الدخول عبر جوجل.`
      : 'نطاق التشغيل الحالي غير مضاف في قائمة النطاقات المصرح بها لتسجيل الدخول عبر جوجل.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'تسجيل الدخول عبر جوجل غير مُفعّل في مشروع المصادقة حالياً.';
  }
  if (code === 'auth/network-request-failed') {
    return 'تعذر الاتصال بخوادم جوجل، تحقق من اتصال الإنترنت وحاول مرة أخرى.';
  }
  return 'تعذر تسجيل الدخول عبر جوجل. يرجى المحاولة مرة أخرى.';
}

interface LocalUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  fullName: string;
  avatarUrl?: string;
}

async function sha256(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getLocalUsers(): LocalUserRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as LocalUserRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalUsers(users: LocalUserRecord[]) {
  localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
}

function readLocalSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthUser;
    if (parsed.id === 'google-preview-user') {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      return null;
    }
    return applyProfileOverride(parsed);
  } catch {
    return null;
  }
}

function setLocalSession(user: AuthUser | null) {
  if (user) {
    localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(LOCAL_SESSION_KEY);
  }
  window.dispatchEvent(new CustomEvent('laqta-auth-change', { detail: user }));
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const fbAuth = getFirebaseAuth();
  if (fbAuth) {
    try {
      await fbAuth.authStateReady();
      if (fbAuth.currentUser) {
        return mapFirebaseUser(fbAuth.currentUser);
      }
    } catch {
      // fallback to supabase / local session
    }
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return applyProfileOverride({
      id: data.user.id,
      email: data.user.email ?? '',
      fullName: resolveDisplayName(
        data.user.email ?? '',
        data.user.user_metadata?.full_name as string | undefined
      ),
      avatarUrl: data.user.user_metadata?.avatar_url as string | undefined,
    });
  }

  return readLocalSession();
}

export function subscribeToAuth(callback: (user: AuthUser | null) => void): () => void {
  const unsubs: Array<() => void> = [];
  const fbAuth = getFirebaseAuth();

  if (fbAuth) {
    const unsubFb = onAuthStateChanged(fbAuth, (fbUser) => {
      if (fbUser) {
        callback(mapFirebaseUser(fbUser));
        return;
      }
      if (!isSupabaseConfigured) {
        callback(readLocalSession());
      }
    });
    unsubs.push(unsubFb);
  }

  if (isSupabaseConfigured && supabase) {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (fbAuth?.currentUser) {
        callback(mapFirebaseUser(fbAuth.currentUser));
        return;
      }
      if (!session?.user) {
        callback(null);
      } else {
        const em = session.user.email ?? '';
        callback(
          applyProfileOverride({
            id: session.user.id,
            email: em,
            fullName: resolveDisplayName(
              em,
              session.user.user_metadata?.full_name as string | undefined
            ),
            avatarUrl: session.user.user_metadata?.avatar_url as string | undefined,
          })
        );
      }
    });
    unsubs.push(() => data.subscription.unsubscribe());
  } else {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<AuthUser | null>;
      callback(custom.detail ? applyProfileOverride(custom.detail) : null);
    };
    window.addEventListener('laqta-auth-change', handler);
    unsubs.push(() => window.removeEventListener('laqta-auth-change', handler));
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export async function signInWithEmail(
  emailOrOwnerName: string,
  password: string
): Promise<{ user: AuthUser | null; error: string | null }> {
  const rawInput = emailOrOwnerName.trim().toLowerCase();
  const cleanEmail = rawInput === OWNER_DISPLAY_NAME.toLowerCase() ? ADMIN_EMAIL : rawInput;
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { user: null, error: 'يرجى إدخال بريد إلكتروني صحيح أو اسم المستخدم.' };
  }
  if (password.length < 6) {
    return { user: null, error: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) {
      return { user: null, error: translateSupabaseError(error) };
    }
    const authUser: AuthUser | null = data.user
      ? applyProfileOverride({
          id: data.user.id,
          email: data.user.email ?? cleanEmail,
          fullName: resolveDisplayName(
            data.user.email ?? cleanEmail,
            data.user.user_metadata?.full_name as string | undefined
          ),
          avatarUrl: data.user.user_metadata?.avatar_url as string | undefined,
        })
      : null;
    return { user: authUser, error: null };
  }

  const users = getLocalUsers();
  const found = users.find((u) => u.email === cleanEmail);
  const hash = await sha256(password);
  if (!found || found.passwordHash !== hash) {
    return { user: null, error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' };
  }
  const authUser = applyProfileOverride({
    id: found.id,
    email: found.email,
    fullName: resolveDisplayName(found.email, found.fullName),
    avatarUrl: found.avatarUrl,
  });
  setLocalSession(authUser);
  return { user: authUser, error: null };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string
): Promise<{ user: AuthUser | null; error: string | null; needsConfirmation?: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim();
  if (!cleanName) {
    return { user: null, error: 'يرجى كتابة الاسم الكامل.' };
  }
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { user: null, error: 'يرجى إدخال بريد إلكتروني صحيح.' };
  }
  if (password.length < 6) {
    return { user: null, error: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: { full_name: cleanName },
        emailRedirectTo: window.location.origin,
      },
    });
    if (error) {
      return { user: null, error: translateSupabaseError(error) };
    }
    const needsConfirmation = Boolean(data.user && !data.session);
    const authUser: AuthUser | null =
      data.user && data.session
        ? applyProfileOverride({
            id: data.user.id,
            email: data.user.email ?? cleanEmail,
            fullName: cleanName,
          })
        : null;
    return { user: authUser, error: null, needsConfirmation };
  }

  const users = getLocalUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    return { user: null, error: 'هذا البريد الإلكتروني مسجل بالفعل. جرّب تسجيل الدخول.' };
  }
  const hash = await sha256(password);
  const newUser: LocalUserRecord = {
    id: crypto.randomUUID(),
    email: cleanEmail,
    passwordHash: hash,
    fullName: cleanName,
  };
  saveLocalUsers([...users, newUser]);
  const authUser = applyProfileOverride({
    id: newUser.id,
    email: newUser.email,
    fullName: newUser.fullName,
  });
  setLocalSession(authUser);
  return { user: authUser, error: null };
}

export async function signInWithGoogle(): Promise<{ user: AuthUser | null; error: string | null }> {
  const fbAuth = getFirebaseAuth();
  if (fbAuth) {
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/userinfo.email');
      provider.addScope('https://www.googleapis.com/auth/userinfo.profile');
      provider.setCustomParameters({ prompt: 'select_account' });

      const result = await signInWithPopup(fbAuth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      googleOAuthAccessToken = credential?.accessToken ?? null;

      const authUser = mapFirebaseUser(result.user);
      localStorage.removeItem(LOCAL_SESSION_KEY);
      window.dispatchEvent(new CustomEvent('laqta-auth-change', { detail: authUser }));
      return { user: authUser, error: null };
    } catch (err: unknown) {
      return { user: null, error: translateFirebaseGoogleError(err) };
    }
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.href,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) {
      return { user: null, error: translateSupabaseError(error) };
    }
    return { user: null, error: null };
  }

  return {
    user: null,
    error: 'خدمة اختيار حسابات جوجل غير مهيأة في هذه البيئة. يمكنك تسجيل الدخول بالبريد الإلكتروني.',
  };
}

export async function updateUserProfile(
  currentUser: AuthUser,
  updates: { fullName: string; avatarUrl?: string | null }
): Promise<{ user: AuthUser | null; error: string | null }> {
  const cleanName = updates.fullName.trim();
  if (cleanName.length < 2) {
    return { user: null, error: 'يرجى كتابة اسم لا يقل عن حرفين.' };
  }

  const nextAvatar =
    updates.avatarUrl === null
      ? undefined
      : updates.avatarUrl !== undefined
        ? updates.avatarUrl
        : currentUser.avatarUrl;

  const updatedUser: AuthUser = {
    ...currentUser,
    fullName: cleanName,
    avatarUrl: nextAvatar,
  };

  saveProfileOverride(currentUser, {
    fullName: cleanName,
    avatarUrl: updates.avatarUrl === null ? null : nextAvatar,
  });

  const fbAuth = getFirebaseAuth();
  if (fbAuth?.currentUser) {
    try {
      await updateProfile(fbAuth.currentUser, { displayName: cleanName });
    } catch {
      // ignore firebase displayName sync failure; local override still persists
    }
  }

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.auth.updateUser({
        data: { full_name: cleanName },
      });
    } catch {
      // ignore supabase metadata sync failure
    }
  } else {
    const users = getLocalUsers();
    const nextUsers = users.map((u) =>
      u.id === currentUser.id || u.email === currentUser.email.trim().toLowerCase()
        ? { ...u, fullName: cleanName, avatarUrl: nextAvatar }
        : u
    );
    saveLocalUsers(nextUsers);
    const localSession = readLocalSession();
    if (localSession) {
      setLocalSession(updatedUser);
    } else {
      window.dispatchEvent(new CustomEvent('laqta-auth-change', { detail: updatedUser }));
    }
    return { user: updatedUser, error: null };
  }

  window.dispatchEvent(new CustomEvent('laqta-auth-change', { detail: updatedUser }));
  return { user: updatedUser, error: null };
}

export async function signOutUser(): Promise<void> {
  googleOAuthAccessToken = null;
  const fbAuth = getFirebaseAuth();
  if (fbAuth) {
    try {
      await firebaseSignOut(fbAuth);
    } catch {
      // ignore firebase signout error
    }
  }
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
  }
  setLocalSession(null);
}
