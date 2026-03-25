// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    const db = window.db;

    // 1. حماية الصفحة
    const {
        data: { session },
    } = await db.auth.getSession();
    if (!session) {
        window.location.href = "login.html";
        return;
    }

    // 2. التقاط رقم المريض من الرابط (URL)
    const urlParams = new URLSearchParams(window.location.search);
    const patientId = urlParams.get("id");

    if (!patientId) {
        alert("❌ خطأ: لم يتم تحديد المريض المراد تعديله.");
        window.location.href = "sec-book.html";
        return;
    }

    // 3. جلب بيانات المريض القديمة وتعبئة النموذج بها
    try {
        const { data: patientData, error } = await db
            .from("patients")
            .select("*")
            .eq("patient_id", patientId)
            .single();

        if (error) throw error;

        // تعبئة الخانات تلقائياً
        document.getElementById("fullName").value = patientData.full_name;
        document.getElementById("gender").value = patientData.gender;
        document.getElementById("birth_date").value = patientData.birth_date;
        document.getElementById("phone").value = patientData.phone;

        if (patientData.blood_type) {
            document.getElementById("bloodType").value = patientData.blood_type;
        }
        if (patientData.allergies) {
            document.getElementById("allergies").value = patientData.allergies;
        }
    } catch (err) {
        console.error("Error fetching patient details:", err);
        alert("❌ تعذر جلب بيانات المريض من قاعدة البيانات.");
    }

    // 4. برمجة زر تحديث البيانات
    const form = document.getElementById("edit-patient-form");
    const saveBtn = document.getElementById("save-btn");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        // جلب البيانات المعدلة من الخانات
        const fullName = document.getElementById("fullName").value.trim();
        const gender = document.getElementById("gender").value;
        const birth_date = document.getElementById("birth_date").value;
        const phone = document
            .getElementById("phone")
            .value.replaceAll(" ", "");
        const allergies = document.getElementById("allergies").value.trim();
        const bloodType = document.getElementById("bloodType").value;
        saveBtn.innerText = "جارٍ التحديث... ⏳";
        saveBtn.disabled = true;

        try {
            // استخدام update لتحديث السجل
            const { error } = await db
                .from("patients")
                .update({
                    full_name: fullName,
                    gender: gender,
                    birth_date: birth_date,
                    phone: phone,
                    blood_type: bloodType || null,
                    allergies: allergies || null,
                })
                .eq("patient_id", patientId); // شرط التحديث: نفس المريض فقط!

            if (error) throw error;

            alert(`✅ تم تحديث بيانات المريض: ${fullName} بنجاح!`);

            // إرجاع السكرتير لصفحة البحث ليستكمل عمله
            window.location.href = "sec-book.html";
        } catch (err) {
            console.error("Error updating patient:", err);
            alert("❌ حدث خطأ أثناء التحديث، يرجى المحاولة مرة أخرى.");
        } finally {
            saveBtn.innerText = "حفظ التعديلات 💾";
            saveBtn.disabled = false;
        }
    });
});
