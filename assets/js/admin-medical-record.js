// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    const db = window.db;
    const urlParams = new URLSearchParams(window.location.search);
    const patientId = urlParams.get("id");

    const adminId = localStorage.getItem("admin_id");
    const {
        data: { session },
    } = await db.auth.getSession();
    if (!adminId || !session || !patientId) {
        window.location.href = "admin-patients.html";
        return;
    }

    // متغيرات الترقيم
    const itemsPerPage = 5; //  5 زيارات في كل صفحة
    let currentPage = 1;
    const pageSelect = document.getElementById("page-select");
    const totalCountText = document.getElementById("total-count-text");
    const paginationContainer = document.getElementById("pagination-container");

    // ==========================================
    // 1. جلب بيانات المريض (Profile)
    // ==========================================
    async function loadPatientProfile() {
        try {
            const { data: patient, error } = await db
                .from("patients")
                .select("*")
                .eq("patient_id", patientId)
                .single();
            if (error) throw error;

            const dateOptions = {
                year: "numeric",
                month: "long",
                day: "numeric",
            };
            const birthDate = patient.birth_date
                ? new Date(patient.birth_date).toLocaleDateString(
                      "ar-EG",
                      dateOptions,
                  )
                : "غير مسجل";
            const gender =
                patient.gender === "male"
                    ? "ذكر"
                    : patient.gender === "female"
                      ? "أنثى"
                      : "غير محدد";

            document.getElementById("patient-name").innerText =
                patient.full_name || "اسم غير معروف";
            document.getElementById("patient-id").innerText =
                patient.patient_id;
            document.getElementById("patient-gender").innerText = gender;
            document.getElementById("patient-dob").innerText = birthDate;
            document.getElementById("patient-phone").innerText =
                patient.phone || "غير مسجل";
            document.getElementById("patient-blood").innerText =
                patient.blood_type || "غير مسجل";

            const allergiesEl = document.getElementById("patient-allergies");
            if (patient.allergies && patient.allergies.trim() !== "") {
                allergiesEl.innerText = patient.allergies;
                allergiesEl.style.fontWeight = "bold";
            } else {
                allergiesEl.innerText = "لا توجد سجلات حساسية مسجلة للمريض.";
                allergiesEl.style.color = "#7f8c8d";
            }
        } catch (error) {
            console.error("Profile Error:", error);
        }
    }

    // ==========================================
    // 2. جلب السجلات الطبية مع الترقيم
    // ==========================================
    async function loadMedicalHistory(pageNumber = 1) {
        currentPage = pageNumber;
        const historyContainer = document.getElementById(
            "medical-history-list",
        );
        historyContainer.innerHTML = `<div class="loading-msg">جارٍ جلب سجلات الصفحة ${pageNumber}... ⏳</div>`;

        // حساب النطاق (مثلاً الصفحة 1: من 0 إلى 4)
        const from = (pageNumber - 1) * itemsPerPage;
        const to = from + itemsPerPage - 1;

        try {
            //  استخدام !inner يضمن أننا نعد ونجلب فقط المواعيد التي لها سجل طبي
            const {
                data: appointments,
                count,
                error,
            } = await db
                .from("appointments")
                .select(
                    `
                    appointment_date,
                    status,
                    doctors (users (full_name)),
                    medical_records!inner (diagnosis, prescription, notes, created_at)
                `,
                    { count: "exact" },
                )
                .eq("patient_id", patientId)
                .order("appointment_date", { ascending: false })
                .range(from, to);

            if (error) throw error;

            historyContainer.innerHTML = "";

            // تحديث واجهة الترقيم
            if (count > 0) {
                updatePaginationUI(count);
                paginationContainer.style.display = "flex"; // إظهار الترقيم
            } else {
                paginationContainer.style.display = "none"; // إخفاء الترقيم إذا لم تكن هناك بيانات
                historyContainer.innerHTML = `
                    <div style="text-align: center; background: #fff; padding: 40px; border-radius: 12px; color: #7f8c8d;">
                        <h3>📭 لا توجد سجلات طبية</h3>
                        <p>لم يقم هذا المريض بأي زيارات مسجلة في النظام حتى الآن.</p>
                    </div>`;
                return;
            }

            // بناء البطاقات
            appointments.forEach((visit) => {
                const record = Array.isArray(visit.medical_records)
                    ? visit.medical_records[0]
                    : visit.medical_records;
                const dateOptions = {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                };
                const visitDate = visit.appointment_date
                    ? new Date(visit.appointment_date).toLocaleDateString(
                          "ar-EG",
                          dateOptions,
                      )
                    : "تاريخ غير معروف";

                let doctorName = "طبيب غير معروف";
                if (
                    visit.doctors &&
                    visit.doctors.users &&
                    visit.doctors.users.full_name
                )
                    doctorName = visit.doctors.users.full_name;

                const diagnosis = (
                    record.diagnosis || "لم يتم كتابة تشخيص."
                ).replace(/\n/g, "<br>");
                const prescription = (
                    record.prescription || "لا توجد أدوية مصروفة."
                ).replace(/\n/g, "<br>");
                const notes = (
                    record.notes || "لا توجد ملاحظات إضافية."
                ).replace(/\n/g, "<br>");

                const card = document.createElement("div");
                card.className = "record-card";
                card.innerHTML = `
                    <div class="record-header">
                        <span class="record-date">📅 ${visitDate}</span>
                        <span class="record-doctor">👨‍⚕️ إشراف د. ${doctorName}</span>
                    </div>
                    <div class="record-body">
                        <div class="record-field field-diagnosis">
                            <h4>🩺 التشخيص الطبي</h4><p>${diagnosis}</p>
                        </div>
                        <div class="record-field field-prescription">
                            <h4>💊 الوصفة الطبية (الأدوية)</h4><p>${prescription}</p>
                        </div>
                        <div class="record-field">
                            <h4>📝 ملاحظات وتوصيات</h4><p>${notes}</p>
                        </div>
                    </div>
                `;
                historyContainer.appendChild(card);
            });
        } catch (error) {
            console.error("History Error:", error);
            historyContainer.innerHTML = `<div class="loading-msg" style="color: red;">❌ حدث خطأ أثناء جلب السجلات الطبية.</div>`;
        }
    }

    // ==========================================
    // 3. تحديث واجهة الترقيم
    // ==========================================
    function updatePaginationUI(totalItems) {
        totalCountText.innerText = `إجمالي الزيارات المسجلة: ${totalItems}`;
        const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;

        pageSelect.innerHTML = "";
        for (let i = 1; i <= totalPages; i++) {
            const option = document.createElement("option");
            option.value = i;
            option.innerText = `الصفحة ${i}`;
            if (i === currentPage) option.selected = true;
            pageSelect.appendChild(option);
        }
    }

    // مراقبة تغيير الصفحة
    pageSelect.addEventListener("change", (e) => {
        loadMedicalHistory(parseInt(e.target.value));
    });

    // التشغيل
    await loadPatientProfile();
    loadMedicalHistory(1);
});
