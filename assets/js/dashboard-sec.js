// // @ts-nocheck
// document.addEventListener("DOMContentLoaded", async () => {
//     /** @type {import('@supabase/supabase-js').SupabaseClient} */
//     const db = window.db;

//     // 1. حماية الصفحة
//     const {
//         data: { session },
//     } = await db.auth.getSession();
//     if (!session) {
//         window.location.href = "login.html";
//         return;
//     }
//     // 2. عرض اسم السكرتير
//     const userName = localStorage.getItem("clinic_user_name");
//     if (userName) {
//         document.getElementById("welcome-text").innerText =
//             "أهلاً بك، " + userName;
//     }
//     // 3. برمجة زر تسجيل الخروج
//     const logutBtn = document.getElementById("logout-btn");
//     if (logutBtn) {
//         logutBtn.addEventListener("click", async () => {
//             await db.auth.signOut();
//             localStorage.removeItem("clinic_user_name");
//             window.location.href = "login.html";
//         });
//     }
//     // 4. برمجة إضافة المريض والموعد
//     const form = document.getElementById("add-patient-form");
//     const submitBtn = document.getElementById("submit-btn");

//     if (form) {
//         form.addEventListener("submit", async (e) => {
//             e.preventDefault();
//             const fullName = document.getElementById("fullName").value;
//             const phone = document.getElementById("phone").value;
//             const gender = document.getElementById("gender").value;
//             const bloodType = document.getElementById("bloodType").value;
//             const allergies = document.getElementById("allergies").value;
//             submitBtn.innerText = "جارٍ الحفظ والحجز... ⏳";
//             submitBtn.disabled = true;
//             try {
//                 // إدخال المريض الجديد
//                 const { data: newPatient, error: newPatientError } = await db
//                     .from("patients")
//                     .insert([
//                         {
//                             full_name: fullName,
//                             phone: phone,
//                             gender: gender,
//                             blood_type: bloodType,
//                             allergies: allergies,
//                         },
//                     ])
//                     .select()
//                     .single();
//                 if (patientError) throw patientError;
//                 // حجز موعد للمريض
//                 const { error: appointmentError } = await db
//                     .form("appointments")
//                     .insert([
//                         {
//                             patient_id: newPatient.patient_id,
//                             status: "pending",
//                         },
//                     ]);
//                 if (appointmentError) throw appointmentError;
//                 alert(
//                     `✅ تم تسجيل المريض "${fullName}" بنجاح وإضافته لقائمة الانتظار!`,
//                 );
//                 form.reset();
//             } catch (error) {
//                 console.error("Error adding patient/appointment:", error);
//                 alert("❌ حدث خطأ أثناء الحفظ، يرجى المحاولة مرة أخرى.");
//             } finally {
//                 submitBtn.innerText = "حفظ بيانات المريض وحجز الموعد الآن";
//                 submitBtn.disabled = false;
//             }
//         });
//     }
// });
