// @ts-nocheck
document.addEventListener("DOMContentLoaded", () => {
    /** @type {import('@supabase/supabase-js').SupabaseClient} */
    const db = window.db;

    const loginBtn = document.getElementById("loginBtn");
    const errorMsg = document.getElementById("errorMsg");

    if (loginBtn) {
        loginBtn.addEventListener("click", async (e) => {
            e.preventDefault();

            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value;

            if (!email || !password) {
                errorMsg.innerText =
                    "يرجى إدخال البريد الإلكتروني وكلمة المرور.";
                return;
            }

            loginBtn.innerText = "جارٍ التحقق... ⏳";
            loginBtn.disabled = true;
            errorMsg.innerText = "";

            try {
                // 1. تسجيل الدخول عبر نظام المصادقة
                const { data: authData, error: authError } =
                    await db.auth.signInWithPassword({
                        email: email,
                        password: password,
                    });

                if (authError) throw authError;

                const userId = authData.user.id;

                // 2. جلب بيانات المستخدم (بما فيها الحالة status 🎯)
                const { data: userData, error: userError } = await db
                    .from("users")
                    .select("role, full_name, status")
                    .eq("user_id", userId)
                    .single();

                if (userError) throw userError;

                //  3. التحقق من حالة الحساب (مفعل أم معطل)
                if (userData.status === "disabled") {
                    await db.auth.signOut(); // تسجيل خروج فوري لطرده من النظام
                    throw new Error("account_disabled"); // رمي خطأ مخصص ليتم التقاطه في الأسفل
                }

                // حفظ اسم المستخدم للترحيب به
                localStorage.setItem("clinic_user_name", userData.full_name);

                // 4. التوجيه الذكي بناء على الصلاحية
                if (userData.role === "admin") {
                    const { data: adminData, error: adminError } = await db
                        .from("admins")
                        .select("admin_id")
                        .eq("user_id", userId)
                        .single();

                    if (adminError || !adminData) {
                        throw new Error(
                            "حساب الإدارة هذا غير موجود في جدول المديرين.",
                        );
                    }

                    localStorage.setItem("admin_id", adminData.admin_id);
                    window.location.href = "admin-main.html";
                }
                // مسار السكرتير (Secretary)
                else if (
                    userData.role === "secretary" ||
                    userData.role === "sec"
                ) {
                    const { data: secData, error: secError } = await db
                        .from("secretaries")
                        .select("secretary_id, doctor_id")
                        .eq("user_id", userId)
                        .single();

                    if (secError || !secData) {
                        throw new Error(
                            "حساب السكرتير هذا غير مربوط بأي طبيب في قاعدة البيانات.",
                        );
                    }

                    localStorage.setItem("secretary_id", secData.secretary_id);
                    localStorage.setItem("doctor_id", secData.doctor_id);
                    window.location.href = "sec-main.html";
                }
                // مسار الطبيب (Doctor)
                else if (userData.role === "doctor" || userData.role === "dr") {
                    const { data: docData, error: docError } = await db
                        .from("doctors")
                        .select("doctor_id")
                        .eq("user_id", userId)
                        .single();

                    if (docData) {
                        localStorage.setItem("doctor_id", docData.doctor_id);
                    }
                    window.location.href = "dashboard-doc.html";
                }
            } catch (error) {
                console.error("Login error:", error);

                //  عرض رسالة مخصصة إذا كان الحساب معطلاً
                if (error.message === "account_disabled") {
                    errorMsg.innerText =
                        "❌ عذراً، هذا الحساب معطل حالياً. يرجى مراجعة إدارة النظام.";
                } else {
                    errorMsg.innerText =
                        "البريد الإلكتروني أو كلمة المرور غير صحيحة، أو توجد مشكلة في إعدادات الحساب.";
                }
            } finally {
                loginBtn.innerText = "تسجيل الدخول";
                loginBtn.disabled = false;
            }
        });
    }
});
