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

    // 1. تشغيل الساعة الرقمية للمراجعين
    setInterval(() => {
        const now = new Date();
        document.getElementById("clock").innerText = now.toLocaleTimeString(
            "ar-EG",
            { hour: "2-digit", minute: "2-digit", second: "2-digit" },
        );
    }, 1000);

    // 2. التحقق من الطبيب
    const doctorId = localStorage.getItem("doctor_id");
    if (!doctorId) {
        console.error("لا يوجد معرف طبيب لعرض القائمة.");
        return;
    }

    // 3. دالة جلب البيانات وعرضها
    async function fetchPublicQueue() {
        const tbody = document.querySelector("#waiting-table tbody");

        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const startIso = startOfToday.toISOString();

        try {
            const { data, error } = await db
                .from("appointments")
                .select(
                    `
                    sequence, status, created_at,
                    patients (full_name)
                `,
                )
                .eq("doctor_id", doctorId)
                .gte("created_at", startIso)
                .order("sequence", { ascending: true });

            if (error) throw error;

            //   فلترة البيانات لإخفاء المرضى المكتملين من شاشة العرض
            const activePatients = data.filter((a) => a.status !== "completed");

            tbody.innerHTML = "";
            if (!activePatients || activePatients.length === 0) {
                tbody.innerHTML =
                    '<tr><td colspan="4" style="text-align: center; font-size: 24px;">لا يوجد مراجعين في الانتظار حالياً</td></tr>';
                return;
            }

            activePatients.forEach((appointment) => {
                const patientName = appointment.patients?.full_name || "مريض";
                //ترجمة الوقت لصيغة مفهومة
                const timeStr = new Date(
                    appointment.created_at,
                ).toLocaleTimeString("ar-EG", {
                    hour: "2-digit",
                    minute: "2-digit",
                });

                let badgeHtml = "";
                let rowClass = "";

                if (appointment.status === "pending") {
                    badgeHtml =
                        '<span class="badge pending">⏳ قيد الانتظار</span>';
                } else if (appointment.status === "in_progress") {
                    badgeHtml =
                        '<span class="badge progress">🩺 بالداخل</span>';
                    rowClass = "active-patient";
                }

                tbody.innerHTML += `
                    <tr class="${rowClass}">
                        <td><strong>#${appointment.sequence || "-"}</strong></td>
                        <td><strong>${patientName}</strong></td>
                        <td>${badgeHtml}</td>
                        <td>${timeStr}</td>
                    </tr>
                `;
            });
        } catch (error) {
            console.error("Error fetching public queue:", error);
            tbody.innerHTML =
                '<tr><td colspan="4" style="text-align: center; color: red;">❌ تعذر جلب البيانات</td></tr>';
        }
    }

    // جلب القائمة أول مرة
    fetchPublicQueue();

    // 4. البث اللحظي
    const realtimeChannel = db
        .channel("public-waiting-channel")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "appointments",
            },
            (payload) => {
                fetchPublicQueue();
            },
        )
        .subscribe();
});
