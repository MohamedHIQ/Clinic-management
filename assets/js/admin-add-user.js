// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    const db = window.db;

    // 1. حماية الصفحة
    const adminId = localStorage.getItem("admin_id");
    const {
        data: { session },
    } = await db.auth.getSession();
    if (!adminId || !session) {
        window.location.href = "login.html";
        return;
    }

    const form = document.getElementById("add-user-form");
    const roleSelect = document.getElementById("role");
    const specGroup = document.getElementById("spec-group");
    const doctorLinkGroup = document.getElementById("doctor-link-group");
    const doctorIdInput = document.getElementById("linkedDoctorId");
    const submitBtn = document.getElementById("submit-btn");

    // 2. التحكم في ظهور الحقول حسب الرتبة
    roleSelect.addEventListener("change", () => {
        if (roleSelect.value === "doctor") {
            specGroup.classList.remove("hidden");
            doctorLinkGroup.classList.add("hidden");
            document.getElementById("specialization").required = true;
            doctorIdInput.required = false;
        } else {
            specGroup.classList.add("hidden");
            doctorLinkGroup.classList.remove("hidden");
            document.getElementById("specialization").required = false;
            doctorIdInput.required = true;
        }
    });

    // 3. عملية إنشاء الحساب (الروبوت المحدث) 🤖
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const fullName = document.getElementById("fullName").value.trim();
        const role = document.getElementById("role").value;
        const gender = document.getElementById("gender").value;
        const birthDate = document.getElementById("birthDate").value;
        const phone = document.getElementById("phone").value.trim();
        const specialization = document
            .getElementById("specialization")
            .value.trim();
        const doctorId = doctorIdInput.value.trim();

        submitBtn.innerText = "جارٍ إنشاء الحساب وحفظ البيانات... 🤖";
        submitBtn.disabled = true;

        try {
            // الخطوة أ: التسجيل في Auth الرئيسي
            const { data: authData, error: authError } = await db.auth.signUp({
                email: email,
                password: password,
            });

            if (authError) throw authError;
            const newUserId = authData.user.id;

            // الخطوة ب: الإدخال في جدول users العام (تم إضافة الإيميل هنا 🎯)
            const { error: userError } = await db.from("users").insert({
                user_id: newUserId,
                full_name: fullName,
                email: email, // 🎯 هذا هو السطر الذي كان ينقصك
                role: role,
                status: "active", // تفعيل الحساب تلقائياً
                gender: gender,
                birth_date: birthDate,
                phone: phone,
            });

            if (userError) throw userError;

            // الخطوة ج: الإدخال في الجداول التخصصية
            if (role === "doctor") {
                const { error: docError } = await db.from("doctors").insert({
                    user_id: newUserId,
                    specialization: specialization,
                });
                if (docError) throw docError;
            } else if (role === "secretary") {
                const { error: secError } = await db
                    .from("secretaries")
                    .insert({
                        user_id: newUserId,
                        doctor_id: doctorId,
                    });
                if (secError) throw secError;
            }

            alert(`✅ تم إنشاء حساب ${fullName} وحفظ بريده الإلكتروني بنجاح.`);
            form.reset();
            roleSelect.dispatchEvent(new Event("change"));
        } catch (err) {
            console.error("Error:", err);
            alert(`❌ فشل : ${err.message}`);
        } finally {
            submitBtn.innerText = "إنشاء الحساب وتفعيل الصلاحيات 🚀";
            submitBtn.disabled = false;
        }
    });

    roleSelect.dispatchEvent(new Event("change"));
});
