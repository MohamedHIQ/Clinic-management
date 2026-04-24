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

    // ==========================================
    // 2. دالة جلب الإحصائيات المتقدمة
    // ==========================================
    async function fetchCounts() {
        try {
            //  أ. فحص حالة النظام (Ping بسيط لقاعدة البيانات)
            const { error: pingError } = await db
                .from("users")
                .select("user_id", { head: true, count: "exact" });
            const statusEl = document.getElementById("system-status");
            if (!pingError) {
                statusEl.innerText = "متصل ويعمل 🟢";
                statusEl.style.color = "#2ecc71";
            } else {
                statusEl.innerText = "غير متصل 🔴";
                statusEl.style.color = "#e74c3c";
            }

            //  ب. جلب عدد الأطباء وحساب الأرباح المتوقعة
            const { count: docsCount } = await db
                .from("doctors")
                .select("*", { count: "exact", head: true });
            const finalDocsCount = docsCount || 0;
            document.getElementById("count-doctors").innerText = finalDocsCount;

            // معادلة الأرباح (99$ عن كل طبيب)
            const expectedRev = finalDocsCount * 99;
            document.getElementById("expected-revenue").innerText =
                `$${expectedRev.toLocaleString()}`;

            //  ج. جلب عدد السكرتارية
            const { count: secsCount } = await db
                .from("secretaries")
                .select("*", { count: "exact", head: true });
            document.getElementById("count-secretaries").innerText =
                secsCount || 0;

            //  د. جلب عدد المرضى الإجمالي
            const { count: patsCount } = await db
                .from("patients")
                .select("*", { count: "exact", head: true });
            document.getElementById("count-patients").innerText =
                patsCount || 0;

            //  هـ. جلب مرضى آخر شهر (30 يوماً)
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            const isoDate = thirtyDaysAgo.toISOString(); // تحويل التاريخ لصيغة تفهمها قاعدة البيانات

            const { count: recentPatsCount } = await db
                .from("patients")
                .select("*", { count: "exact", head: true })
                .gte("created_at", isoDate); // .gte = Greater Than or Equal (أكبر من أو يساوي هذا التاريخ)

            document.getElementById("count-patients-month").innerText =
                recentPatsCount || 0;
        } catch (error) {
            console.error("Error fetching counts:", error);
        }
    }

    // ==========================================
    // 3. دالة جلب أحدث المرضى المسجلين
    // ==========================================
    async function fetchRecentActivity() {
        const tbody = document.getElementById("recent-patients-tbody");
        try {
            const { data: recentPatients, error } = await db
                .from("patients")
                .select("full_name, phone, gender, created_at")
                .order("created_at", { ascending: false })
                .limit(); // جلب أحدث 7 مرضى للجدول

            if (error) throw error;

            tbody.innerHTML = "";

            if (!recentPatients || recentPatients.length === 0) {
                tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;">لا يوجد مرضى مسجلين بعد.</td></tr>`;
                return;
            }

            recentPatients.forEach((patient) => {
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
                const gender =
                    patient.gender === "male"
                        ? "ذكر"
                        : patient.gender === "female"
                          ? "أنثى"
                          : "غير محدد";
                const phone = patient.phone || "غير مسجل";

                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td><strong>${patient.full_name || "غير معروف"}</strong></td>
                    <td><span dir="ltr">${phone}</span></td>
                    <td>${gender}</td>
                    <td>${creationDate}</td>
                `;
                tbody.appendChild(tr);
            });
        } catch (error) {
            console.error("Error fetching recent activity:", error);
            tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color: red;">❌ فشل جلب النشاط الأخير.</td></tr>`;
        }
    }

    // تشغيل الدوال بمجرد فتح الصفحة
    fetchCounts();
    fetchRecentActivity();
});
