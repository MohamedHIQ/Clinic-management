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

    // المتغيرات الأساسية
    const tbody = document.querySelector("#doctors-table tbody");
    const pageSelect = document.getElementById("page-select");
    const totalCountText = document.getElementById("total-count-text");
    const searchInput = document.getElementById("search-input");
    const searchBtn = document.getElementById("search-btn");
    const resetBtn = document.getElementById("reset-btn");

    const itemsPerPage = 10;
    let currentPage = 1;
    let currentSearchTerm = "";

    // ==========================================
    // 2. المحرك الرئيسي (جلب البيانات + البحث + الترقيم)
    // ==========================================
    async function fetchDoctors(pageNumber = 1) {
        currentPage = pageNumber;
        tbody.innerHTML = `<tr><td colspan="10" class="loading-msg">جارٍ جلب البيانات... ⏳</td></tr>`; // 🎯 10 أعمدة الآن

        const from = (pageNumber - 1) * itemsPerPage;
        const to = from + itemsPerPage - 1;

        try {
            // 🎯 أضفنا حقل status للاستعلام
            let query = db.from("doctors").select(
                `
                    doctor_id, 
                    specialization,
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
                    query = query.eq("doctor_id", currentSearchTerm);
                } else {
                    query = query.ilike(
                        "users.full_name",
                        `%${currentSearchTerm}%`,
                    );
                }
            }

            const { data: doctors, count, error } = await query.range(from, to);

            if (error) throw error;

            updatePaginationUI(count || 0);

            tbody.innerHTML = "";
            if (!doctors || doctors.length === 0) {
                tbody.innerHTML = `<tr><td colspan="10" class="loading-msg" style="color:#e74c3c;">لم يتم العثور على نتائج متطابقة.</td></tr>`;
                return;
            }

            doctors.sort((a, b) => {
                const dateA = new Date(a.users?.created_at || 0);
                const dateB = new Date(b.users?.created_at || 0);
                return dateB - dateA;
            });

            doctors.forEach((doc, index) => {
                const dateOptions = {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                };

                const rawDate =
                    doc.users && doc.users.created_at
                        ? doc.users.created_at
                        : new Date();
                const creationDate = new Date(rawDate).toLocaleDateString(
                    "ar-EG",
                    dateOptions,
                );

                const birthDate =
                    doc.users && doc.users.birth_date
                        ? new Date(doc.users.birth_date).toLocaleDateString(
                              "ar-EG",
                              dateOptions,
                          )
                        : "غير مسجل";

                const fullName =
                    doc.users && doc.users.full_name
                        ? doc.users.full_name
                        : "غير معروف";
                const phone =
                    doc.users && doc.users.phone ? doc.users.phone : "غير مسجل";
                const rawGender =
                    doc.users && doc.users.gender ? doc.users.gender : null;
                const gender =
                    rawGender === "m"
                        ? "ذكر"
                        : rawGender === "f"
                          ? "أنثى"
                          : "غير محدد";
                const spec = doc.specialization || "غير مسجل";

                // 🎯 تحديد وتنسيق الحالة
                const currentStatus =
                    doc.users && doc.users.status ? doc.users.status : "active";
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
                    <td><span class="spec-badge">${spec}</span></td>
                    <td><span class="${statusClass}">${statusText}</span></td> <td>${gender}</td>
                    <td><span dir="ltr">${phone}</span></td>
                    <td>${birthDate}</td> 
                    <td><span class="id-badge">${doc.doctor_id}</span></td>
                    <td>${creationDate}</td>
                    <td>
                        <button class="btn-edit" onclick="editDoctor('${doc.doctor_id}')">تعديل ✏️</button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            console.error("Error fetching doctors:", error);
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

    pageSelect.addEventListener("change", (e) => {
        fetchDoctors(parseInt(e.target.value));
    });

    searchBtn.addEventListener("click", () => {
        currentSearchTerm = searchInput.value.trim();
        if (currentSearchTerm) {
            resetBtn.classList.remove("hidden");
            fetchDoctors(1);
        }
    });

    resetBtn.addEventListener("click", () => {
        searchInput.value = "";
        currentSearchTerm = "";
        resetBtn.classList.add("hidden");
        fetchDoctors(1);
    });

    window.editDoctor = function (doctorId) {
        window.location.href = `admin-edit-doctor.html?id=${doctorId}`;
    };

    fetchDoctors(1);
});
