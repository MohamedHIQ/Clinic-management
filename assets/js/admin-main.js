// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    /** @type {import('@supabase/supabase-js').SupabaseClient} */
    const db = window.db;

    // 1. حماية الصفحة
    const {
        data: { session },
    } = await db.auth.getSession();
    if (!session) {
        window.location.href = "login.html";
        return;
    }

    // (اختياري) حماية إضافية: التأكد من أنه أدمن وليس طبيباً يتلاعب بالروابط
    const adminId = localStorage.getItem("admin_id");
    if (!adminId) {
        alert("❌ دخول غير مصرح به. هذه الصفحة مخصصة للإدارة فقط.");
        window.location.href = "login.html";
        return;
    }

    // 2. عرض اسم الادمن
    const userName = localStorage.getItem("clinic_user_name");
    if (userName) {
        document.getElementById("welcome-text").innerText =
            "أهلاً بك يا ادمن: " + userName;
    }

    // 3. برمجة زر تسجيل الخروج
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            await db.auth.signOut();
            localStorage.clear(); // مسح كل التوكنات لضمان الأمان
            window.location.href = "login.html";
        });
    }
});
