// @ts-nocheck
// داخل ملف auth.js

document.addEventListener("DOMContentLoaded", () => {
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

                // 2. جلب بيانات المستخدم لمعرفة صلاحياته (هل هو طبيب أم سكرتير؟)
                // تأكد من أن اسم الجدول هو Users (حسب رسمتك السابقة)
                const { data: userData, error: userError } = await db
                    .from("users")
                    .select("role, full_name")
                    .eq("user_id", userId)
                    .single();

                if (userError) throw userError;

                // حفظ اسم المستخدم للترحيب به
                localStorage.setItem("clinic_user_name", userData.full_name);

                // 3. التوجيه الذكي بناءً على الصلاحية
                if (userData.role === "secretary" || userData.role === "sec") {
                    // هندسة الربط: جلب رقم الطبيب المرتبط بهذا السكرتير
                    const { data: secData, error: secError } = await db
                        .from("secretaries") // تأكد من اسم الجدول
                        .select("doctor_id")
                        .eq("user_id", userId)
                        .single();

                    if (secError || !secData) {
                        throw new Error(
                            "حساب السكرتير هذا غير مربوط بأي طبيب في قاعدة البيانات.",
                        );
                    }

                    // 🎯 الهدف تحقق: حفظ رقم الطبيب في الذاكرة
                    localStorage.setItem("doctor_id", secData.doctor_id);

                    window.location.href = "sec-main.html";
                } else if (
                    userData.role === "doctor" ||
                    userData.role === "dr"
                ) {
                    // إذا كان طبيباً، نجلب الـ doctor_id الخاص به هو شخصياً
                    const { data: docData, error: docError } = await db
                        .from("doctors") // تأكد من اسم الجدول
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
                errorMsg.innerText =
                    "❌ البريد الإلكتروني أو كلمة المرور غير صحيحة، أو توجد مشكلة في إعدادات الحساب.";
            } finally {
                loginBtn.innerText = "تسجيل الدخول";
                loginBtn.disabled = false;
            }
        });
    }
});
