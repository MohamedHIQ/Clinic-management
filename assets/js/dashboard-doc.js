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

    // 2. عرض اسم الطبيب وجلب المعرف الخاص به (مهم جداً للفلترة)
    const doctorName = localStorage.getItem("clinic_user_name");
    const doctorId = localStorage.getItem("doctor_id"); // 👈 جلبنا رقم الطبيب

    if (doctorName) {
        document.getElementById("welcome-text").innerText =
            "أهلاً بك، " + doctorName;
    }

    if (!doctorId) {
        console.error("لم يتم العثور على معرف الطبيب في الذاكرة.");
        // يمكنك إظهار رسالة خطأ هنا إذا رغبت
    }

    // 3. برمجة زر تسجيل الخروج
    const logoutBtn = document.getElementById("logout-btn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            await db.auth.signOut();
            localStorage.clear(); // تنظيف الذاكرة بالكامل أفضل من مسح عنصر واحد
            window.location.href = "login.html";
        });
    }

    // ==========================================
    // 4. دالة جلب قائمة الانتظار (الخاصة بهذا الطبيب فقط)
    // ==========================================
    async function fetchQueue() {
        const tbody = document.querySelector("#queue-table tbody");
        if (!tbody || !doctorId) return; // تأكدنا من وجود رقم الطبيب

        try {
            const now = new Date();
            const startOfToday = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate(),
            ).toISOString();
            const startOfCurrentMonth = new Date(
                now.getFullYear(),
                now.getMonth(),
                1,
            ).toISOString();
            const startOfLastMonth = new Date(
                now.getFullYear(),
                now.getMonth() - 1,
                1,
            ).toISOString();
            const endOfLastMonth = new Date(
                now.getFullYear(),
                now.getMonth(),
                0,
                23,
                59,
                59,
            ).toISOString();

            // 🎯 التعديل الأهم: جلب قائمة الانتظار لليوم ولهذا الطبيب تحديداً
            const { data, error } = await db
                .from("appointments")
                .select(
                    `
                    appointment_id, sequence, status, created_at,
                    patients (full_name, gender, blood_type, allergies)
                `,
                )
                .eq("doctor_id", doctorId) // 👈 السر هنا
                .in("status", ["pending", "in_progress"])
                .gte("created_at", startOfToday)
                .order("sequence", { ascending: true });

            if (error) throw error;

            // تحديث الإحصائيات (مفلترة لهذا الطبيب أيضاً)
            const pendingCount = data.filter(
                (a) => a.status === "pending",
            ).length;
            document.getElementById("stat-pending").innerText = pendingCount;

            const { count: todayDone } = await db
                .from("appointments")
                .select("*", { count: "exact", head: true })
                .eq("doctor_id", doctorId) // 👈 إحصائياته هو فقط
                .eq("status", "completed")
                .gte("created_at", startOfToday);
            document.getElementById("stat-completed").innerText =
                todayDone || 0;

            const { count: monthCount } = await db
                .from("appointments")
                .select("*", { count: "exact", head: true })
                .eq("doctor_id", doctorId) // 👈 إحصائياته هو فقط
                .eq("status", "completed")
                .gte("created_at", startOfCurrentMonth);
            if (document.getElementById("stat-month")) {
                document.getElementById("stat-month").innerText =
                    monthCount || 0;
            }

            const { count: lastMonthCount } = await db
                .from("appointments")
                .select("*", { count: "exact", head: true })
                .eq("doctor_id", doctorId) // 👈 إحصائياته هو فقط
                .eq("status", "completed")
                .gte("created_at", startOfLastMonth)
                .lte("created_at", endOfLastMonth);
            if (document.getElementById("stat-last-month")) {
                document.getElementById("stat-last-month").innerText =
                    lastMonthCount || 0;
            }

            // بناء الجدول
            tbody.innerHTML = "";
            if (!data || data.length === 0) {
                tbody.innerHTML =
                    '<tr><td colspan="7" style="text-align: center; color: #7f8c8d;">لا يوجد مرضى في قائمة الانتظار اليوم ☕</td></tr>';
                return;
            }

            data.forEach((appointment) => {
                const patient = appointment.patients;
                let statusBadge =
                    appointment.status === "pending"
                        ? '<span style="background: #f39c12; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px;">قيد الانتظار ⏳</span>'
                        : '<span style="background: #2ecc71; color: white; padding: 4px 8px; border-radius: 4px; font-size: 12px;">في المعاينة 🩺</span>';

                let actionButton =
                    appointment.status === "pending"
                        ? `<button class="btn-enter" onclick="startConsultation('${appointment.appointment_id}', '${patient.full_name}')">إدخال للمعاينة</button>`
                        : `<button class="btn-enter" style="background: #3498db;" onclick="window.location.href='consultation.html?app_id=${appointment.appointment_id}'">متابعة المعاينة</button>`;

                tbody.innerHTML += `
                <tr style="${appointment.status === "in_progress" ? "background-color: #e8f8f5;" : ""}">
                    <td><strong>#${appointment.sequence || "-"}</strong></td>
                    <td>${statusBadge}</td>
                    <td><strong>${patient.full_name}</strong></td>
                    <td>${patient.gender === "male" ? "ذكر" : "أنثى"}</td>
                    <td><span style="background: #e74c3c; color: white; padding: 2px 6px; border-radius: 4px;">${patient.blood_type || "-"}</span></td>
                    <td>${patient.allergies || "لا توجد"}</td>
                    <td>${actionButton}</td>
                </tr>`;
            });
        } catch (error) {
            console.error("Error:", error);
        }
    }

    // ==========================================
    // 5. دالة إدخال المريض
    // ==========================================
    window.startConsultation = async function (appointmentId, patientName) {
        const isConfirmed = confirm(
            `هل أنت متأكد من إدخال المريض "${patientName}" للمعاينة؟`,
        );

        if (isConfirmed) {
            try {
                const { error } = await db
                    .from("appointments")
                    .update({ status: "in_progress" })
                    .eq("appointment_id", appointmentId);

                if (error) throw error;

                window.location.href = `consultation.html?app_id=${appointmentId}`;
            } catch (error) {
                console.error("Error updating status:", error);
                alert("❌ حدث خطأ، يرجى المحاولة مرة أخرى.");
            }
        }
    };

    // تشغيل جلب البيانات عند فتح الصفحة
    fetchQueue();

    // ==========================================
    // 6. نظام التحديث اللحظي (Real-time)
    // ==========================================
    const realtimeChannel = db
        .channel("appointments_channel")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "appointments",
                // يمكننا أيضاً فلترة التحديثات اللحظية هنا، ولكن جلب الدالة من جديد سيتكفل بالفلترة.
            },
            (payload) => {
                console.log("حدث تغيير في قاعدة البيانات! 🔄", payload);
                fetchQueue();
            },
        )
        .subscribe();
});
