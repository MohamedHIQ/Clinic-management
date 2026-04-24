// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    const db = window.db;

    const adminId = localStorage.getItem("admin_id");
    const {
        data: { session },
    } = await db.auth.getSession();

    if (!adminId || !session) {
        window.location.href = "login.html";
        return;
    }

    const tbody = document.querySelector("#patients-table tbody");
    const pageSelect = document.getElementById("page-select");
    const totalCountText = document.getElementById("total-count-text");
    const searchInput = document.getElementById("search-input");
    const searchBtn = document.getElementById("search-btn");
    const resetBtn = document.getElementById("reset-btn");

    const itemsPerPage = 10;
    let currentPage = 1;
    let currentSearchTerm = "";

    async function fetchPatients(pageNumber = 1) {
        currentPage = pageNumber;
        tbody.innerHTML = `<tr><td colspan="9" class="loading-msg">جارٍ جلب البيانات... ⏳</td></tr>`;

        const from = (pageNumber - 1) * itemsPerPage;
        const to = from + itemsPerPage - 1;

        try {
            // الاستعلام من جدول المرضى مباشرة
            let query = db.from("patients").select("*", { count: "exact" });

            if (currentSearchTerm) {
                const isUUID =
                    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                        currentSearchTerm,
                    );
                if (isUUID) {
                    query = query.eq("patient_id", currentSearchTerm);
                } else {
                    query = query.ilike("full_name", `%${currentSearchTerm}%`);
                }
            }

            const {
                data: patients,
                count,
                error,
            } = await query
                .range(from, to)
                .order("created_at", { ascending: false });

            if (error) throw error;

            updatePaginationUI(count || 0);

            tbody.innerHTML = "";
            if (!patients || patients.length === 0) {
                tbody.innerHTML = `<tr><td colspan="9" class="loading-msg" style="color:#e74c3c;">لم يتم العثور على مرضى.</td></tr>`;
                return;
            }

            patients.forEach((patient, index) => {
                const dateOptions = {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                };

                const creationDate = patient.created_at
                    ? new Date(patient.created_at).toLocaleDateString(
                          "ar-EG",
                          dateOptions,
                      )
                    : "غير معروف";

                const birthDate = patient.birth_date
                    ? new Date(patient.birth_date).toLocaleDateString(
                          "ar-EG",
                          dateOptions,
                      )
                    : "غير مسجل";

                const fullName = patient.full_name || "غير معروف";
                const phone = patient.phone || "غير مسجل";
                const gender =
                    patient.gender === "male"
                        ? "ذكر"
                        : patient.gender === "female"
                          ? "أنثى"
                          : "غير محدد";
                const bloodType = patient.blood_type || "غير مسجل";

                const serialNumber = from + index + 1;

                //  إصلاح الأخطاء في بناء الصف
                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td><strong>${serialNumber}</strong></td>
                    <td><strong>${fullName}</strong></td>
                    <td>${gender}</td>
                    <td><span class="spec-badge" style="background:#ffebee; color:#c62828;">${bloodType}</span></td>
                    <td><span dir="ltr">${phone}</span></td>
                    <td>${birthDate}</td>
                    <td><span class="id-badge">${patient.patient_id}</span></td>
                    <td>${creationDate}</td>
                    <td class="actions-cell">
                        <button class="btn-record" onclick="viewMedicalRecord('${patient.patient_id}')" title="عرض السجل الطبي">
                            السجل الطبي 📂
                        </button>
                        <button class="btn-edit" onclick="editPatient('${patient.patient_id}')">
                            تعديل ✏️
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            console.error("Error fetching patients:", error);
            tbody.innerHTML = `<tr><td colspan="9" class="loading-msg" style="color: red;">❌ حدث خطأ أثناء جلب البيانات.</td></tr>`;
        }
    }

    function updatePaginationUI(totalItems) {
        totalCountText.innerText = `إجمالي النتائج: ${totalItems}`;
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

    pageSelect.addEventListener("change", (e) =>
        fetchPatients(parseInt(e.target.value)),
    );

    searchBtn.addEventListener("click", () => {
        currentSearchTerm = searchInput.value.trim();
        if (currentSearchTerm) {
            resetBtn.classList.remove("hidden");
            fetchPatients(1);
        }
    });

    resetBtn.addEventListener("click", () => {
        searchInput.value = "";
        currentSearchTerm = "";
        resetBtn.classList.add("hidden");
        fetchPatients(1);
    });

    //  دوال التوجيه للروابط
    window.editPatient = function (patientId) {
        window.location.href = `admin-edit-patient.html?id=${patientId}`;
    };

    window.viewMedicalRecord = function (patientId) {
        window.location.href = `admin-medical-record.html?id=${patientId}`;
    };

    // التشغيل الأول
    fetchPatients(1);
});
