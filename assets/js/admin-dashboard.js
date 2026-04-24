// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    const db = window.db;
    const adminId = localStorage.getItem("admin_id");

    const tbody = document.querySelector("#users-table tbody");
    const searchInput = document.getElementById("search-input");
    const searchBtn = document.getElementById("search-btn");
    const resetBtn = document.getElementById("reset-btn");
    const pageSelect = document.getElementById("page-select");
    const totalCountText = document.getElementById("total-count-text");

    // ==========================================
    // 1. القياس الحقيقي لاستجابة السيرفر وحالة القاعدة
    // ==========================================
    async function measureRealPing() {
        const pingEl = document.getElementById("ping-time");
        const dbStatusEl = document.getElementById("db-status"); // 🎯 جلب عنصر حالة القاعدة

        if (!pingEl) return;

        pingEl.innerText = "جارِ الفحص... ⏳";
        pingEl.style.color = "#7f8c8d";

        if (dbStatusEl) {
            dbStatusEl.innerText = "جارِ الفحص... ⏳";
            dbStatusEl.style.color = "#7f8c8d";
        }

        try {
            const startTime = performance.now();
            await db.from("users").select("user_id", { head: true, limit: 1 });
            const endTime = performance.now();
            const realPing = Math.floor(endTime - startTime);

            pingEl.innerText = realPing + "ms";

            if (realPing < 150) {
                pingEl.style.color = "#2ecc71";
            } else if (realPing < 300) {
                pingEl.style.color = "#f39c12";
            } else {
                pingEl.style.color = "#e74c3c";
            }
            pingEl.style.fontWeight = "bold";

            //  تحديث حالة القاعدة إلى "متصل" إذا نجح الفحص
            if (dbStatusEl) {
                dbStatusEl.innerText = "متصل 🟢";
                dbStatusEl.style.color = "#2ecc71";
            }
        } catch (err) {
            console.error("Ping Error:", err);
            pingEl.innerText = "فشل 🔴";
            pingEl.style.color = "#e74c3c";

            //  تحديث حالة القاعدة إلى "مقطوع" إذا فشل الفحص
            if (dbStatusEl) {
                dbStatusEl.innerText = "غير متصل 🔴";
                dbStatusEl.style.color = "#e74c3c";
            }
        }
    }

    // تشغيل الفحص الحقيقي فور فتح الصفحة
    measureRealPing();

    // إعادة الفحص الحقيقي كل 30 ثانية لتحديث الحالة آلياً
    setInterval(measureRealPing, 30000);

    // ==========================================
    //  إعدادات الترقيم والبحث
    // ==========================================
    const itemsPerPage = 10;
    let currentPage = 1;
    let currentSearchTerm = "";

    // ==========================================
    // 2. المحرك الرئيسي للجلب مع الترقيم
    // ==========================================
    async function fetchAllUsers(pageNumber = 1) {
        currentPage = pageNumber;
        tbody.innerHTML = `<tr><td colspan="8" class="loading-msg">جارٍ جلب البيانات... ⏳</td></tr>`;

        const from = (pageNumber - 1) * itemsPerPage;
        const to = from + itemsPerPage - 1;

        try {
            let query = db.from("users").select("*", { count: "exact" });

            if (currentSearchTerm) {
                const isUUID =
                    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                        currentSearchTerm,
                    );
                if (isUUID) {
                    query = query.eq("user_id", currentSearchTerm);
                } else {
                    query = query.or(
                        `full_name.ilike.%${currentSearchTerm}%,email.ilike.%${currentSearchTerm}%`,
                    );
                }
            }

            const {
                data: users,
                count,
                error,
            } = await query
                .order("created_at", { ascending: false })
                .range(from, to);

            if (error) throw error;

            updatePaginationUI(count || 0);

            tbody.innerHTML = "";
            if (!users || users.length === 0) {
                tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;">لا توجد نتائج.</td></tr>`;
                return;
            }

            users.forEach((user, index) => {
                const isAdminRole = user.role === "admin";
                const currentStatus = user.status || "active";
                const statusText =
                    currentStatus === "disabled" ? "معطل 🔴" : "نشط 🟢";
                const statusClass =
                    currentStatus === "disabled"
                        ? "status-disabled"
                        : "status-active";
                const actionBtnText =
                    currentStatus === "disabled" ? "تفعيل ✅" : "تعطيل 🚫";
                const actionBtnClass =
                    currentStatus === "disabled" ? "btn-enable" : "btn-disable";

                const serialNumber = from + index + 1;

                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td>${serialNumber}</td>
                    <td><strong>${user.full_name}</strong></td>
                    <td><span dir="ltr" style="color:#3498db; font-weight:bold;">${user.email || "---"}</span></td>
                    <td>${user.role}</td>
                    <td><span class="${statusClass}">${statusText}</span></td>
                    <td>${new Date(user.created_at).toLocaleDateString("ar-EG")}</td>
                    <td><small class="id-badge">${user.user_id}</small></td>
                    <td>
                        <button class="btn-toggle ${actionBtnClass}" 
                            onclick="toggleUserStatus('${user.user_id}', '${currentStatus}', '${user.full_name}')"
                            ${isAdminRole ? 'disabled style="opacity:0.4; cursor:not-allowed;"' : ""}>
                            ${actionBtnText}
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } catch (err) {
            console.error(err);
            tbody.innerHTML = `<tr><td colspan="8" class="loading-msg" style="color:red">❌ فشل جلب البيانات.</td></tr>`;
        }
    }

    function updatePaginationUI(totalItems) {
        totalCountText.innerText = `إجمالي المستخدمين: ${totalItems}`;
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
        fetchAllUsers(parseInt(e.target.value));
    });

    searchBtn.addEventListener("click", () => {
        currentSearchTerm = searchInput.value.trim();
        if (currentSearchTerm) {
            resetBtn.classList.remove("hidden");
            fetchAllUsers(1);
        }
    });

    resetBtn.addEventListener("click", () => {
        searchInput.value = "";
        currentSearchTerm = "";
        resetBtn.classList.add("hidden");
        fetchAllUsers(1);
    });

    window.toggleUserStatus = async function (id, status, name) {
        const newStatus = status === "disabled" ? "active" : "disabled";
        if (
            confirm(
                `هل أنت متأكد من تغيير حالة [${name}] إلى ${newStatus === "disabled" ? "معطل" : "نشط"}؟`,
            )
        ) {
            const { error } = await db
                .from("users")
                .update({ status: newStatus })
                .eq("user_id", id);
            if (!error) fetchAllUsers(currentPage);
        }
    };

    fetchAllUsers(1);
});
