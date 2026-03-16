// @ts-nocheck
document.addEventListener("DOMContentLoaded", async () => {
    /** @type {import('@supabase/supabase-js').SupabaseClient} */
    const db = window.db;

    // 1. حماية الصفحة
    const {
        data: { session },
    } = await db.auth.getSession();
    if (!session) {
        window.location.href = "login.html";
        return;
    }

    // جلب رقم الطبيب المرتبط بهذا السكرتير
    const doctorId = localStorage.getItem("doctor_id");
    if (!doctorId) {
        alert("❌ خطأ: لم يتم العثور على طبيب مرتبط بهذا الحساب.");
        return;
    }

    // 2. دالة جلب قائمة الانتظار لليوم الحالي
    async function fetchWaitingList() {
        const tbody = document.querySelector("#waiting-table tbody");

        // تجهيز تاريخ بداية اليوم لتصفية المواعيد السابقة
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const startIso = startOfToday.toISOString();

        try {
            // جلب المواعيد المرتبطة بهذا الطبيب والخاصة باليوم فقط
            const { data, error } = await db
                .from("appointments")
                .select(
                    `
                    appointment_id, sequence, status, created_at,
                    patients (full_name)
                `,
                )
                .eq("doctor_id", doctorId)
                .gte("created_at", startIso) // مواعيد اليوم فقط
                .order("sequence", { ascending: true }); // ترتيب حسب الدور

            if (error) throw error;

            // تحديث الإحصائيات العلوية (نعد الجميع بما فيهم المكتملين)
            const pending = data.filter((a) => a.status === "pending").length;
            const inProgress = data.filter(
                (a) => a.status === "in_progress",
            ).length;
            const completed = data.filter(
                (a) => a.status === "completed",
            ).length;

            document.getElementById("count-pending").innerText = pending;
            document.getElementById("count-progress").innerText = inProgress;
            document.getElementById("count-completed").innerText = completed;

            // 🎯 السحر هنا: فلترة البيانات لإخفاء المرضى المكتملين من الجدول السفلي
            const activeData = data.filter((a) => a.status !== "completed");

            // بناء الجدول
            tbody.innerHTML = "";
            if (!activeData || activeData.length === 0) {
                tbody.innerHTML =
                    '<tr><td colspan="5" style="text-align: center;">لا يوجد مرضى في قائمة الانتظار الحالية ☕</td></tr>';
                return;
            }

            activeData.forEach((appointment) => {
                const patientName =
                    appointment.patients?.full_name || "مريض غير معروف";

                // تنسيق الوقت
                const timeStr = new Date(
                    appointment.created_at,
                ).toLocaleTimeString("ar-EG", {
                    hour: "2-digit",
                    minute: "2-digit",
                });

                // تحديد شكل شارة الحالة
                let badgeHtml = "";
                let actionHtml = "";

                if (appointment.status === "pending") {
                    badgeHtml =
                        '<span class="badge pending">⏳ قيد الانتظار</span>';
                    actionHtml = `<button class="cancel-btn" onclick="cancelAppointment('${appointment.appointment_id}')">إلغاء الموعد</button>`;
                } else if (appointment.status === "in_progress") {
                    badgeHtml =
                        '<span class="badge progress">🩺 في غرفة الطبيب</span>';
                    actionHtml = `<button class="cancel-btn" disabled>لا يمكن الإلغاء</button>`;
                }

                tbody.innerHTML += `
                    <tr>
                        <td><strong>#${appointment.sequence || "-"}</strong></td>
                        <td><strong>${patientName}</strong></td>
                        <td>${badgeHtml}</td>
                        <td>${timeStr}</td>
                        <td>${actionHtml}</td>
                    </tr>
                `;
            });
        } catch (error) {
            console.error("Error fetching waiting list:", error);
            tbody.innerHTML =
                '<tr><td colspan="5" style="text-align: center; color: red;">❌ حدث خطأ في جلب البيانات.</td></tr>';
        }
        // تم إزالة fetchWaitingList(); من هنا لأنها كانت تسبب تجميد المتصفح
    }

    // 3. دالة إلغاء الموعد
    window.cancelAppointment = async function (appointmentId) {
        if (!confirm("هل أنت متأكد من إلغاء هذا الموعد وحذفه من القائمة؟"))
            return;

        try {
            const { error } = await db
                .from("appointments")
                .delete()
                .eq("appointment_id", appointmentId);

            if (error) throw error;

            // 🎯 السطر السحري تم وضعه هنا ليعمل بعد نجاح الحذف مباشرة
            fetchWaitingList();
        } catch (err) {
            console.error("Error deleting:", err);
            alert("❌ فشل الإلغاء.");
        }
    };

    // استدعاء البيانات لأول مرة
    fetchWaitingList();

    // 4. التحديث اللحظي (Real-time)
    const realtimeChannel = db
        .channel("waiting-room-channel")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "appointments",
            },
            (payload) => {
                fetchWaitingList();
            },
        )
        .subscribe();
});
