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

    // 2. السحر الهندسي: قراءة الرابط لملء البيانات تلقائياً
    const urlParams = new URLSearchParams(window.location.search);
    const passedName = urlParams.get("name");
    const passedGender = urlParams.get("gender");

    if (passedName) {
        document.getElementById("fullName").value = passedName;
    }
    if (passedGender) {
        document.getElementById("gender").value = passedGender;
    }

    // 3. برمجة زر الحفظ
    const form = document.getElementById("add-patient-form");
    const saveBtn = document.getElementById("save-btn");

    form.addEventListener("submit", async (e) => {
        e.preventDefault(); // منع تحديث الصفحة

        // جلب البيانات من الخانات
        const fullName = document.getElementById("fullName").value.trim();
        const gender = document.getElementById("gender").value;
        const birth_date = document.getElementById("birth_date").value;
        const phone = document.getElementById("phone").value.trim();
        const bloodType = document.getElementById("bloodType").value;
        const allergies = document.getElementById("allergies").value.trim();

        saveBtn.innerText = "جارٍ الحفظ... ⏳";
        saveBtn.disabled = true;

        try {
            // إدراج المريض في قاعدة البيانات
            const { error } = await db.from("patients").insert([
                {
                    full_name: fullName,
                    gender: gender,
                    birth_date: birth_date, // تأكدنا من إضافته للجدول سابقاً
                    phone: phone,
                    blood_type: bloodType || null,
                    allergies: allergies || null,
                },
            ]);

            if (error) throw error;

            alert(`✅ تم فتح ملف جديد للمريض: ${fullName} بنجاح!`);

            // إرجاع السكرتير لصفحة البحث لكي يقوم بحجز الموعد للمريض الجديد
            window.location.href = "sec-book.html";
        } catch (err) {
            console.error("Error adding patient:", err);
            alert("❌ حدث خطأ أثناء الحفظ، يرجى المحاولة مرة أخرى.");
        } finally {
            saveBtn.innerText = "حفظ بيانات المريض";
            saveBtn.disabled = false;
        }
    });
});
