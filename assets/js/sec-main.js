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
    // 2. عرض اسم السكرتير
    const userName = localStorage.getItem("clinic_user_name");
    if (userName) {
        document.getElementById("welcome-text").innerText =
            "أهلاً بك، " + userName;
    }
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            await db.auth.signOut();
            localStorage.removeItem("clinic_user_name");
            window.location.href = "login.html";
        });
    }
});
