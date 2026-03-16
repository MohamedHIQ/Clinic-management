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

    const form = document.getElementById("search-form");
    const resultArea = document.getElementById("result-area");
    const searchBtn = document.getElementById("search-btn");

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fullName = document.getElementById("fullName").value.trim();
        const gender = document.getElementById("gender").value;
        searchBtn.innerText = "جارٍ البحث في السجلات... ⏳";
        searchBtn.disabled = true;
        resultArea.innerHTML = "";

        try {
            // 2. البحث عن تطابق الاسم والجنس
            const { data: patients, error } = await db
                .from("patients")
                .select("patient_id, full_name, birth_date, phone")
                .eq("full_name", fullName)
                .eq("gender", gender);

            if (error) throw error;

            if (patients.length === 0 || patients.length == 0) {
                // 3. إذا لم يوجد مريض بهذا الاسم
                resultArea.innerHTML = `
                    <div class="not-found-container">
                        <p style="color:#e74c3c; font-weight:bold;">⚠️ لم يتم العثور على مريض بهذا الاسم والجنس في النظام.</p>
                        <a href="sec-add-patient.html?name=${encodeURIComponent(fullName)}&gender=${gender}" class="add-new-btn">
                            + فتح ملف جديد لهذا المريض
                        </a>
                    </div>
                `;
                return;
            }

            // 4. إذا تم العثور على مريض واحد أو أكثر (تشابه أسماء)
            let html = `<p style="text-align:right; font-size:13px; color:#555;">نتائج البحث المتطابقة (${patients.length}):</p>`;

            patients.forEach((p) => {
                const birthDate = p.birth_date
                    ? new Date(p.birth_date).toLocaleDateString("ar-EG")
                    : "غير مسجل";
                html += `
                    <div class="patient-card">
                        <div class="patient-info">
                            <strong>${p.full_name}</strong>
                            <small>📅 تاريخ الميلاد: ${birthDate}</small> | 
                            <small>📞 الهاتف: ${p.phone || "غير مسجل"}</small>
                        </div>
                        <button class="book-now-btn" onclick="confirmBooking('${p.patient_id}', '${p.full_name}')">حجز موعد</button>
                    </div>
                `;
            });

            // إضافة خيار للتسجيل الجديد حتى لو وجدنا أسماء مشابهة
            html += `
                <div style="margin-top:20px; border-top:1px dashed #ccc; padding-top:10px;">
                    <small>المريض غير موجود ضمن هذه النتائج؟</small><br>
                    <a href="sec-add-patient.html?name=${encodeURIComponent(fullName)}&gender=${gender}" style="color:#3498db; font-size:13px;">فتح ملف جديد باسم مختلف</a>
                </div>
            `;
            resultArea.innerHTML = html;
        } catch (err) {
            console.error("Search error:", err);
            resultArea.innerHTML =
                "<p style='color:red;'>❌ حدث خطأ تقني أثناء البحث.</p>";
        } finally {
            searchBtn.innerText = "بدء البحث في السجلات";
            searchBtn.disabled = false;
        }
    });

    // 5. دالة تنفيذ حجز الموعد (محدثة لدعم تصفير الدور يومياً)
    window.confirmBooking = async (patientId, patientName) => {
        const isConfirmed = confirm(`هل تريد حجز موعد للمريض: ${patientName}؟`);
        if (!isConfirmed) return;

        // جلب معرف الطبيب المرتبط بهذا السكرتير من الذاكرة
        const doctorId = localStorage.getItem("doctor_id");

        // حماية هندسية: التحقق من وجود ربط مع طبيب
        if (!doctorId) {
            alert(
                "❌ حسابك كسكرتير غير مرتبط بأي طبيب! يرجى مراجعة مدير النظام.",
            );
            return;
        }

        try {
            // 🎯 السحر الهندسي: حساب رقم الدور لهذا اليوم فقط
            const startOfToday = new Date();
            startOfToday.setHours(0, 0, 0, 0);
            const startIso = startOfToday.toISOString();

            const { data: todayAppointments, error: seqError } = await db
                .from("appointments")
                .select("sequence")
                .eq("doctor_id", doctorId)
                .gte("created_at", startIso)
                .order("sequence", { ascending: false })
                .limit(1);

            if (seqError) throw seqError;

            let newSequence = 1; // نفترض أنه المريض الأول لليوم
            if (todayAppointments && todayAppointments.length > 0) {
                newSequence = (todayAppointments[0].sequence || 0) + 1; // زيادة الرقم السابق بـ 1
            }

            // إدراج الموعد في قاعدة البيانات مع رقم الدور الجديد
            const { error } = await db.from("appointments").insert([
                {
                    patient_id: patientId,
                    doctor_id: doctorId,
                    status: "pending",
                    sequence: newSequence, // 👈 إرسال رقم الدور المحسوب
                },
            ]);

            if (error) throw error;

            alert(`✅ تم الحجز بنجاح! رقم دور المريض هو: ${newSequence}`);
            // توجيه السكرتير لشاشة الانتظار ليرى المريض في القائمة فوراً
            window.location.href = "sec-waiting.html";
        } catch (err) {
            console.error("Booking error:", err);
            alert("❌ فشل الحجز، يرجى المحاولة مرة أخرى.");
        }
    };
});
