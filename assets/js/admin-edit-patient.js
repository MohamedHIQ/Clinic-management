// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    const db = window.db;
    const urlParams = new URLSearchParams(window.location.search);
    const patientId = urlParams.get("id");

    if (!patientId) {
        window.location.href = "admin-patients.html";
        return;
    }

    // 1. جلب بيانات المريض
    try {
        const { data: patientData, error } = await db
            .from("patients")
            .select("*")
            .eq("patient_id", patientId)
            .single();

        if (error) throw error;

        // معالجة التاريخ ليتوافق مع حقل input type="date"
        let formattedDate = "";
        if (patientData.birth_date) {
            formattedDate = patientData.birth_date.split("T")[0];
        }

        // حقن البيانات في الخانات
        document.getElementById("fullName").value = patientData.full_name || "";
        document.getElementById("gender").value = patientData.gender || "male";
        document.getElementById("birthDate").value = formattedDate;
        document.getElementById("phone").value = patientData.phone || "";
        document.getElementById("bloodType").value =
            patientData.blood_type || "";
        document.getElementById("allergies").value =
            patientData.allergies || "";
    } catch (err) {
        console.error("Fetch Error:", err);
        alert("❌ فشل في جلب بيانات المريض.");
    }

    // 2. برمجة زر الحفظ
    const form = document.getElementById("edit-patient-form");
    const saveBtn = document.getElementById("save-btn");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        saveBtn.innerText = "جارٍ التحديث... ⏳";
        saveBtn.disabled = true;

        const updatedData = {
            full_name: document.getElementById("fullName").value.trim(),
            gender: document.getElementById("gender").value,
            birth_date: document.getElementById("birthDate").value,
            phone: document.getElementById("phone").value.replaceAll(" ", ""),
            blood_type: document.getElementById("bloodType").value || null,
            allergies:
                document.getElementById("allergies").value.trim() || null,
        };

        try {
            const { error } = await db
                .from("patients")
                .update(updatedData)
                .eq("patient_id", patientId);

            if (error) throw error;

            alert("✅ تم تحديث بيانات المريض بنجاح!");
            window.location.href = "admin-patients.html";
        } catch (err) {
            alert("❌ حدث خطأ أثناء الحفظ.");
            console.error(err);
        } finally {
            saveBtn.innerText = "حفظ التعديلات 💾";
            saveBtn.disabled = false;
        }
    });
});
