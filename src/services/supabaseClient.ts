import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/**
 * عميل Supabase للمتصفح. يستخدم المفتاح القابل للنشر فقط،
 * وصلاحيات الوصول تُحدد بسياسات RLS في قاعدة البيانات.
 */
export const supabase: SupabaseClient | null =
  url && publishableKey ? createClient(url, publishableKey) : null;

export const isSupabaseConfigured = () => supabase !== null;
