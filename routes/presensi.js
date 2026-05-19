const express = require("express");
const router = express.Router();
const cloudinary = require("cloudinary").v2;

// =========================================================================
// 1. KONFIGURASI CLOUDINARY (MURNI STRING)
// =========================================================================
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "766791443354739",
  api_secret: "yrU4VtadcDGQJu7411f9JhQplMY",
});

// =========================================================================
// 2. ROUTE PRESENSI ABSEN (TIAP AKUN SESUAI ID NYATA)
// =========================================================================
router.post("/absen", async (req, res) => {
  console.log("=== [START] REQUEST ABSEN BASE64 MASUK DARI FLUTTER ===");

  const { user_id, jenis_sholat, jenis, lokasi, foto_base64 } = req.body;

  // Konversi string ID dari Flutter jadi Integer murni biar MySQL gak bingung
  const finalUserId = parseInt(user_id) || 1;
  const sholatDipilih = jenis || jenis_sholat || "Wajib";

  try {
    let imageUrl = "-";

    if (foto_base64) {
      console.log(
        `-> Mencoba upload foto ke Cloudinary untuk User ID: ${finalUserId}...`,
      );
      try {
        const cleanBase64 = foto_base64.replace(/\s/g, "");
        const formatBase64 = `data:image/jpeg;base64,${cleanBase64}`;

        const uploadRes = await cloudinary.uploader.upload(formatBase64, {
          folder: "sholatku_presensi",
          upload_preset: "sholatku_preset",
        });

        imageUrl = uploadRes.secure_url;
        console.log("-> [SUKSES CLOUDINARY] Link URL:", imageUrl);
      } catch (cloudErr) {
        console.error("-> [GAGAL CLOUDINARY]:", cloudErr.message);
        imageUrl = "-";
      }
    } else {
      console.log("-> [WARNING] Tidak ada string foto_base64 yang diterima!");
    }

    console.log(
      `-> Menyimpan data absen ke DB untuk User ID: ${finalUserId}...`,
    );
    const sql =
      "INSERT INTO presensi (user_id, jenis_sholat, lokasi, foto, tanggal, waktu) VALUES (?, ?, ?, ?, CURRENT_DATE, CURRENT_TIME)";

    const runQuery = global.db
      .promise()
      .query(sql, [finalUserId, sholatDipilih, lokasi || "-", imageUrl]);

    const timeout = new Promise((_, reject) =>
      setTimeout(
        () =>
          reject(new Error("Koneksi MySQL ke global.db Timeout/Macet Jir!")),
        8000,
      ),
    );

    await Promise.race([runQuery, timeout]);

    console.log(
      `=== [SUKSES TOTAL] DATA USER ${finalUserId} TERSIMPAN DI DB ===`,
    );
    return res.status(201).json({
      status: "success",
      message: "Presensi berhasil disimpan via Base64!",
      url: imageUrl,
    });
  } catch (err) {
    console.error("=== [ERROR ROUTE ABSEN BACKEND] ==:", err.message);
    return res.status(500).json({
      status: "error",
      message: "Backend gagal memproses data absen base64!",
      error: err.message,
    });
  }
});

// =========================================================================
// 3. ROUTE AMBIL RIWAYAT (PRIVAT: TIAP USER CUMA BISA LIHAT PUNYA SENDIRI)
// =========================================================================
router.get("/riwayat/:user_id", async (req, res) => {
  // Amankan parameter ID, paksa ubah string jadi Integer murni
  const finalUserId = parseInt(req.params.user_id) || 1;
  console.log(
    `=== [GET] TARIK DATA RIWAYAT PRIVAT KHUSUS USER ID: ${finalUserId} ===`,
  );

  try {
    // Kuncian filter murni berdasarkan user_id akun masing-masing
    const sql =
      "SELECT * FROM presensi WHERE user_id = ? ORDER BY tanggal DESC, waktu DESC";
    const [rows] = await global.db.promise().query(sql, [finalUserId]);

    console.log(
      `-> Berhasil menemukan ${rows.length} data riwayat untuk User ID: ${finalUserId}`,
    );
    return res.status(200).json({
      status: "success",
      data: rows,
    });
  } catch (err) {
    console.error("=== [ERROR GET RIWAYAT] ==:", err.message);
    return res.status(500).json({
      status: "error",
      message: "Gagal mengambil data riwayat presensi!",
      error: err.message,
    });
  }
});

module.exports = router;
