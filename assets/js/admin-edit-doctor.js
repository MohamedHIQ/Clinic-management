// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    const db = window.db;
    const urlParams = new URLSearchParams(window.location.search);
    const doctorId = urlParams.get("id");

    if (!doctorId) {
        window.location.href = "admin-doctors.html";
        return;
    }

    let globalUserId = null;

    try {
        const { data: docData, error } = await db
            .from("doctors")
            .select(
                `
                specialization,
                user_id,
                users (full_name, phone, gender, birth_date)
            `,
            )
            .eq("doctor_id", doctorId)
            .single();

        if (error) throw error;

        globalUserId = docData.user_id;
        const userData = docData.users || {};

        // 1. معالجة التاريخ (تحويله لتنسيق YYYY-MM-DD)
        let formattedDate = "";
        if (userData.birth_date) {
            // نأخذ أول 10 حروف فقط (مثلاً: 1990-01-01) ليفهمها المتصفح
            formattedDate = userData.birth_date.split("T")[0];
        }

        // 2. حقن البيانات في الخانات
        document.getElementById("fullName").value = userData.full_name || "";
        document.getElementById("phone").value = userData.phone || "";
        document.getElementById("gender").value = userData.gender || "m";
        document.getElementById("birthDate").value = formattedDate; // 🎯 تم التعديل هنا
        document.getElementById("specialization").value =
            docData.specialization || "";

        console.log("البيانات المستلمة من القاعدة:", userData); // للتأكد في Console
    } catch (err) {
        console.error("Fetch Error:", err);
        alert("❌ فشل في جلب بيانات الطبيب.");
    }

    // 3. برمجة زر الحفظ
    const form = document.getElementById("edit-doctor-form");
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const updatedData = {
            fullName: document.getElementById("fullName").value.trim(),
            phone: document.getElementById("phone").value.trim(),
            gender: document.getElementById("gender").value,
            birthDate: document.getElementById("birthDate").value, // 🎯 الحقل الجديد
            specialization: document
                .getElementById("specialization")
                .value.trim(),
        };

        try {
            // تحديث جدول users (أضفنا birth_date هنا)
            const { error: userErr } = await db
                .from("users")
                .update({
                    full_name: updatedData.fullName,
                    phone: updatedData.phone,
                    gender: updatedData.gender,
                    birth_date: updatedData.birthDate, // 🎯 تحديث التاريخ في القاعدة
                })
                .eq("user_id", globalUserId);

            if (userErr) throw userErr;

            // تحديث جدول doctors
            const { error: docErr } = await db
                .from("doctors")
                .update({ specialization: updatedData.specialization })
                .eq("doctor_id", doctorId);

            if (docErr) throw docErr;

            alert("✅ تم تحديث كافة البيانات بما فيها تاريخ الميلاد بنجاح!");
            window.location.href = "admin-doctors.html";
        } catch (err) {
            alert("❌ حدث خطأ أثناء الحفظ.");
        }
    });
});
