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

    const tbody = document.querySelector("#secretaries-table tbody");
    const pageSelect = document.getElementById("page-select");
    const totalCountText = document.getElementById("total-count-text");
    const searchInput = document.getElementById("search-input");
    const searchBtn = document.getElementById("search-btn");
    const resetBtn = document.getElementById("reset-btn");

    const itemsPerPage = 10;
    let currentPage = 1;
    let currentSearchTerm = "";

    let doctorsDict = {};

    async function fetchDoctorsDictionary() {
        try {
            const { data: docs } = await db
                .from("doctors")
                .select("doctor_id, users(full_name)");
            if (docs) {
                docs.forEach((doc) => {
                    doctorsDict[doc.doctor_id] =
                        doc.users?.full_name || "طبيب مجهول";
                });
            }
        } catch (error) {
            console.error("Error fetching doctors dict:", error);
        }
    }

    async function fetchSecretaries(pageNumber = 1) {
        currentPage = pageNumber;
        tbody.innerHTML = `<tr><td colspan="10" class="loading-msg">جارٍ جلب البيانات... ⏳</td></tr>`;

        const from = (pageNumber - 1) * itemsPerPage;
        const to = from + itemsPerPage - 1;

        try {
            // 🎯 إضافة حقل الحالة للاستعلام
            let query = db.from("secretaries").select(
                `
                    secretary_id, 
                    doctor_id,
                    user_id,
                    users!inner (full_name, phone, gender, created_at, birth_date, status) 
                `,
                { count: "exact" },
            );

            if (currentSearchTerm) {
                const isUUID =
                    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                        currentSearchTerm,
                    );
                if (isUUID) {
                    query = query.eq("secretary_id", currentSearchTerm);
                } else {
                    query = query.ilike(
                        "users.full_name",
                        `%${currentSearchTerm}%`,
                    );
                }
            }

            const { data: secs, count, error } = await query.range(from, to);

            if (error) throw error;

            updatePaginationUI(count || 0);

            tbody.innerHTML = "";
            if (!secs || secs.length === 0) {
                tbody.innerHTML = `<tr><td colspan="10" class="loading-msg" style="color:#e74c3c;">لم يتم العثور على نتائج متطابقة.</td></tr>`;
                return;
            }

            secs.sort((a, b) => {
                const dateA = new Date(a.users?.created_at || 0);
                const dateB = new Date(b.users?.created_at || 0);
                return dateB - dateA;
            });

            secs.forEach((sec, index) => {
                const dateOptions = {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                };
                const rawDate = sec.users?.created_at || new Date();
                const creationDate = new Date(rawDate).toLocaleDateString(
                    "ar-EG",
                    dateOptions,
                );
                const birthDate = sec.users?.birth_date
                    ? new Date(sec.users.birth_date).toLocaleDateString(
                          "ar-EG",
                          dateOptions,
                      )
                    : "غير مسجل";

                const fullName = sec.users?.full_name || "غير معروف";
                const phone = sec.users?.phone || "غير مسجل";
                const rawGender = sec.users?.gender;
                const gender =
                    rawGender === "m"
                        ? "ذكر"
                        : rawGender === "f"
                          ? "أنثى"
                          : "غير محدد";

                const doctorName =
                    doctorsDict[sec.doctor_id] || "غير مربوط بطبيب";

                // 🎯 تحديد وتنسيق الحالة
                const currentStatus =
                    sec.users && sec.users.status ? sec.users.status : "active";
                const statusText =
                    currentStatus === "disabled" ? "معطل 🔴" : "نشط 🟢";
                const statusClass =
                    currentStatus === "disabled"
                        ? "status-disabled"
                        : "status-active";

                const serialNumber = from + index + 1;

                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td><strong>${serialNumber}</strong></td>
                    <td><strong>${fullName}</strong></td>
                    <td><span class="spec-badge" style="background:#e8f5e9; color:#2e7d32;">${doctorName}</span></td>
                    <td><span class="${statusClass}">${statusText}</span></td> <td>${gender}</td>
                    <td><span dir="ltr">${phone}</span></td>
                    <td>${birthDate}</td>
                    <td><span class="id-badge">${sec.secretary_id}</span></td>
                    <td>${creationDate}</td>
                    <td>
                        <button class="btn-edit" onclick="editSecretary('${sec.secretary_id}')">تعديل ✏️</button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            console.error("Error fetching secretaries:", error);
            tbody.innerHTML = `<tr><td colspan="10" class="loading-msg" style="color: red;">❌ حدث خطأ أثناء جلب البيانات.</td></tr>`;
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
        fetchSecretaries(parseInt(e.target.value)),
    );
    searchBtn.addEventListener("click", () => {
        currentSearchTerm = searchInput.value.trim();
        if (currentSearchTerm) {
            resetBtn.classList.remove("hidden");
            fetchSecretaries(1);
        }
    });
    resetBtn.addEventListener("click", () => {
        searchInput.value = "";
        currentSearchTerm = "";
        resetBtn.classList.add("hidden");
        fetchSecretaries(1);
    });

    window.editSecretary = function (secId) {
        window.location.href = `admin-edit-secretary.html?id=${secId}`;
    };

    await fetchDoctorsDictionary();
    fetchSecretaries(1);
});
