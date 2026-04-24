// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    const db = window.db;
    const urlParams = new URLSearchParams(window.location.search);
    const secId = urlParams.get("id");

    if (!secId) {
        window.location.href = "admin-secretaries.html";
        return;
    }

    let globalUserId = null;

    // ==========================================
    // 1. جلب قائمة الأطباء وتعبئة القائمة المنسدلة
    // ==========================================
    async function loadDoctors() {
        const linkedDoctorSelect = document.getElementById("linkedDoctor");
        try {
            const { data: docs } = await db
                .from("doctors")
                .select("doctor_id, users(full_name)");
            linkedDoctorSelect.innerHTML = `<option value="">-- اختر الطبيب المسؤول --</option>`;
            if (docs) {
                docs.forEach((doc) => {
                    const name = doc.users?.full_name || "طبيب مجهول";
                    linkedDoctorSelect.innerHTML += `<option value="${doc.doctor_id}">${name}</option>`;
                });
            }
        } catch (error) {
            console.error("Error loading doctors:", error);
            linkedDoctorSelect.innerHTML = `<option value="">❌ فشل تحميل الأطباء</option>`;
        }
    }

    // ==========================================
    // 2. جلب بيانات السكرتير وحقنها في النموذج
    // ==========================================
    async function loadSecretaryData() {
        try {
            const { data: secData, error } = await db
                .from("secretaries")
                .select(
                    `
                    doctor_id,
                    user_id,
                    users (full_name, phone, gender, birth_date)
                `,
                )
                .eq("secretary_id", secId)
                .single();

            if (error) throw error;

            globalUserId = secData.user_id;
            const userData = secData.users || {};

            let formattedDate = "";
            if (userData.birth_date) {
                formattedDate = userData.birth_date.split("T")[0];
            }

            document.getElementById("fullName").value =
                userData.full_name || "";
            document.getElementById("phone").value = userData.phone || "";
            document.getElementById("gender").value = userData.gender || "m";
            document.getElementById("birthDate").value = formattedDate;
            document.getElementById("linkedDoctor").value =
                secData.doctor_id || "";
        } catch (err) {
            console.error("Fetch Error:", err);
            alert("❌ فشل في جلب بيانات السكرتير.");
        }
    }

    // ==========================================
    // 3. برمجة زر الحفظ
    // ==========================================
    const form = document.getElementById("edit-secretary-form");
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const updatedData = {
            fullName: document.getElementById("fullName").value.trim(),
            phone: document.getElementById("phone").value.trim(),
            gender: document.getElementById("gender").value,
            birthDate: document.getElementById("birthDate").value,
            doctorId: document.getElementById("linkedDoctor").value, // 🎯 الحقل الخاص بجدول السكرتارية
        };

        try {
            // تحديث جدول users
            const { error: userErr } = await db
                .from("users")
                .update({
                    full_name: updatedData.fullName,
                    phone: updatedData.phone,
                    gender: updatedData.gender,
                    birth_date: updatedData.birthDate,
                })
                .eq("user_id", globalUserId);

            if (userErr) throw userErr;

            // تحديث جدول السكرتارية (ارتباط الطبيب)
            const { error: secErr } = await db
                .from("secretaries")
                .update({ doctor_id: updatedData.doctorId })
                .eq("secretary_id", secId);

            if (secErr) throw secErr;

            alert("✅ تم تحديث بيانات السكرتير وارتباطه بالطبيب بنجاح!");
            window.location.href = "admin-secretaries.html";
        } catch (err) {
            alert("❌ حدث خطأ أثناء الحفظ.");
        }
    });

    // التشغيل التزامني: جلب الأطباء أولاً ثم بيانات السكرتير
    await loadDoctors();
    await loadSecretaryData();
});
