const express = require("express");
const router = express.Router();
const cloudinary = require("cloudinary").v2;

// =========================================================================
// 1. KONFIGURASI CLOUDINARY
// =========================================================================
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "766791443354739",
  api_secret: "yrU4VtadcDGQJu7411f9JhQplMY",
});

// =========================================================================
// 2. ROUTE PRESENSI ABSEN (FIX WAKTU REAL WIB / JAKARTA)
// =========================================================================
router.post("/absen", async (req, res) => {
  console.log("=== [START] REQUEST ABSEN BASE64 MASUK DARI FLUTTER ===");

  const { user_id, jenis_sholat, jenis, lokasi, foto_base64 } = req.body;
  const finalUserId = parseInt(user_id) || 1;
  const sholatDipilih = jenis || jenis_sholat || "Wajib";

  try {
    let imageUrl = "-";

    if (foto_base64) {
      console.log(`-> Mencoba upload foto ke Cloudinary...`);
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
    }

    // === RACIKAN WAKTU SAKTI (PAKSA KE ASIA/JAKARTA) ===
    const optionsDate = {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    };
    const optionsTime = {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    };

    // Hasil format: "YYYY-MM-DD"
    const jktDateRaw = new Date()
      .toLocaleDateString("zh-Hans-CN", optionsDate)
      .replace(/\//g, "-");
    // Hasil format: "HH:MM:SS"
    const jktTime = new Date().toLocaleTimeString("en-US", optionsTime);

    console.log(
      `-> Waktu Lokal Jakarta Terdeteksi -> Tanggal: ${jktDateRaw}, Jam: ${jktTime}`,
    );
    console.log(
      `-> Menyimpan data absen ke DB untuk User ID: ${finalUserId}...`,
    );

    const sql =
      "INSERT INTO presensi (user_id, jenis_sholat, lokasi, foto, tanggal, waktu) VALUES (?, ?, ?, ?, ?, ?)";

    const runQuery = global.db
      .promise()
      .query(sql, [
        finalUserId,
        sholatDipilih,
        lokasi || "-",
        imageUrl,
        jktDateRaw,
        jktTime,
      ]);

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
      message: "Presensi berhasil disimpan dengan Waktu Indonesia Barat!",
      url: imageUrl,
    });
  } catch (err) {
    console.error("=== [ERROR ROUTE ABSEN BACKEND] ==:", err.message);
    return res.status(500).json({
      status: "error",
      message: "Backend gagal memproses data absen!",
      error: err.message,
    });
  }
});

// =========================================================================
// 3. ROUTE AMBIL RIWAYAT PRIVAT
// =========================================================================
router.get("/riwayat/:user_id", async (req, res) => {
  const finalUserId = parseInt(req.params.user_id) || 1;
  console.log(
    `=== [GET] TARIK DATA RIWAYAT PRIVAT KHUSUS USER ID: ${finalUserId} ===`,
  );

  try {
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

// =========================================================================
// 4. ROUTE AMBIL ABSEN HARI INI (UNTUK BERANDA)
// =========================================================================
router.get("/hari-ini/:user_id", async (req, res) => {
  const finalUserId = parseInt(req.params.user_id) || 1;
  console.log(
    `=== [GET] TARIK DATA ABSEN HARI INI USER ID: ${finalUserId} ===`,
  );

  try {
    const optionsDate = {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    };
    const todayJkt = new Date()
      .toLocaleDateString("zh-Hans-CN", optionsDate)
      .replace(/\//g, "-");

    const sql =
      "SELECT * FROM presensi WHERE user_id = ? AND tanggal = ? ORDER BY waktu DESC";
    const [rows] = await global.db
      .promise()
      .query(sql, [finalUserId, todayJkt]);

    return res.status(200).json({
      status: "success",
      data: rows,
    });
  } catch (err) {
    console.error("=== [ERROR GET HARI INI] ==:", err.message);
    return res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
