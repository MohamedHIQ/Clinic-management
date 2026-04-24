// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    /** @type {import('@supabase/supabase-js').SupabaseClient} */
    const db = window.db;

    const {
        data: { session },
    } = await db.auth.getSession();
    if (!session) {
        window.location.href = "login.html";
        return;
    }
    // 1. حماية الصفحة واستخراج الـ ID (كما فعلنا سابقاً)
    const urlParams = new URLSearchParams(window.location.search);
    const appointmentId = urlParams.get("app_id");
    if (!appointmentId) {
        window.location.href = "dashboard-doc.html";
        return;
    }

    try {
        // 2. جلب بيانات المريض + ال patient_id (ضروري للبحث عن تاريخه)
        const { data: appData, error: appError } = await db
            .from("appointments")
            .select(
                `
                patient_id,
                patients (full_name, gender, blood_type, allergies)
            `,
            )
            .eq("appointment_id", appointmentId)
            .single();

        if (appError) throw appError;

        const p = appData.patients;
        const patientId = appData.patient_id;

        // عرض بيانات المريض الحالية
        document.getElementById("patient-details").innerHTML = `
            <strong>الاسم:</strong> ${p.full_name} | <strong>الجنس:</strong> ${p.gender === "male" ? "ذكر" : "أنثى"} | 
            <strong>الحساسية:</strong> <span style="color:red;">${p.allergies || "لا توجد"}</span>
        `;

        // 3. جلب الزيارات السابقة لهذا المريض
        fetchPreviousRecords(patientId, appointmentId);
    } catch (err) {
        console.error(err);
    }

    // === دالة جلب الزيارات السابقة ===
    async function fetchPreviousRecords(patientId, currentAppId) {
        const recordsDiv = document.getElementById("previous-records");

        try {
            const { data: records, error } = await db
                .from("medical_records")
                .select(
                    `
                    created_at,
                    diagnosis,
                    prescription,
                    
                    appointments!inner(patient_id)
                `,
                    // تأكد من جلب السجلات الخاصة بهذا المريض فقط
                )
                .eq("appointments.patient_id", patientId)
                //نرتب السجلات تنازلياً.
                .order("created_at", { ascending: false });

            if (error) throw error;

            if (!records || records.length === 0) {
                recordsDiv.innerHTML =
                    '<p style="color: #bdc3c7;">لا توجد سجلات سابقة لهذا المريض.</p>';
                return;
            }

            recordsDiv.innerHTML = ""; // مسح جملة التحميل
            records.forEach((rec) => {
                const date = new Date(rec.created_at).toLocaleDateString(
                    "ar-EG",
                );
                recordsDiv.innerHTML += `
                    <div style="border-bottom: 1px dashed #ccc; padding: 10px 0;">
                        <span style="background: #f1c40f; padding: 2px 7px; border-radius: 3px; font-size: 12px;">تاريخ الزيارة: ${date}</span>
                        <p style="margin: 5px 0;"><strong>التشخيص:</strong> ${rec.diagnosis}</p>
                        <p style="margin: 5px 0; font-size: 14px; color: #555;"><strong>العلاج:</strong> ${rec.prescription}</p>
                    </div>
                `;
            });
        } catch (err) {
            console.error("Error fetching records:", err);
            recordsDiv.innerHTML = "❌ تعذر جلب السجلات السابقة.";
        }
    }
    // 4. برمجة زر حفظ وإنهاء المعاينة
    const form = document.getElementById("medical-form");
    const saveBtn = document.getElementById("save-btn");

    form.addEventListener("submit", async (e) => {
        e.preventDefault(); // منع تحديث الصفحة

        const diagnosis = document.getElementById("diagnosis").value;
        const prescription = document.getElementById("prescription").value;
        const notes = document.getElementById("notes").value;

        saveBtn.innerText = "جارٍ الحفظ...";
        saveBtn.disabled = true;

        try {
            // أ) إدخال السجل الطبي في جدول medical_records
            const { error: recordError } = await db
                .from("medical_records")
                .insert([
                    {
                        appointment_id: appointmentId,
                        diagnosis: diagnosis,
                        prescription: prescription,
                        notes: notes,
                    },
                ]);

            if (recordError) throw recordError;

            // ب) تحديث حالة الموعد إلى "مكتمل" (completed)
            const { error: updateError } = await db
                .from("appointments")
                .update({ status: "completed" })
                .eq("appointment_id", appointmentId);

            if (updateError) throw updateError;

            // ج) إشعار بالنجاح والعودة للوحة التحكم
            alert("✅ تم حفظ السجل الطبي وإنهاء المعاينة بنجاح!");
            window.location.href = "dashboard-doc.html";
        } catch (err) {
            console.error(err);
            alert("❌ حدث خطأ أثناء الحفظ. يرجى المحاولة مرة أخرى.");
            saveBtn.innerText = "حفظ وإنهاء المعاينة";
            saveBtn.disabled = false;
        }
    });
});
