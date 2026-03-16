// @ts-nocheck
// المفاتيح تم تحويلها إلى Base64 لكي لا تكون مقروءة بالعين المجردة
const encodedUrl = "aHR0cHM6Ly96bmZxemJjZXhsd25ucmJvYW55cS5zdXBhYmFzZS5jbw==";
const encodedKey =
    "c2JfcHVibGlzaGFibGVfSnpJVHhOZHR6N0lvU3BCVm1WeXhJQV9HYVlJSnI3Yw==";

if (typeof supabase !== "undefined") {
    // دالة atob() تقوم بفك التشفير في الخلفية دون أن يراها المستخدم
    /** @type {import('@supabase/supabase-js').SupabaseClient} */
    window.db = supabase.createClient(atob(encodedUrl), atob(encodedKey));

    console.log(" تم الاتصال بقاعدة البيانات بنجاح!");
} else {
    console.error(" خطأ: مكتبة Supabase لم يتم تحميلها.");
}
