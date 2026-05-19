const express = require("express");
const router = express.Router();
const cloudinary = require("cloudinary").v2;

// ==========================================
// 1. KONFIGURASI CLOUDINARY (ANTI-INVALID API KEY)
// ==========================================
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: String("651664152591689"), // Dipaksa jadi String murni biar gak dianggap number
  api_secret: String("Sg9f3HOfL-iIepM9A_G1rFfC1OQ"), // Dipaksa jadi String murni
});

// NOTE: Multer storage dihapus dari route ini karena kita kirim lewat req.body JSON teks biasa!

// ==========================================
// 2. ROUTE PRESENSI ABSEN (VERSI JSON BASE64)
// ==========================================
router.post("/absen", async (req, res) => {
  console.log("=== [START] REQUEST ABSEN BASE64 MASUK DARI FLUTTER ===");

  // Ambil data teks dan string foto_base64 langsung dari req.body
  const { user_id, jenis_sholat, jenis, lokasi, foto_base64 } = req.body;
  const finalUserId = user_id || "1";
  const sholatDipilih = jenis || jenis_sholat || "Wajib";

  try {
    let imageUrl = "-";

    // Jika ada data string base64 foto yang dikirim dari Flutter
    if (foto_base64) {
      console.log(
        "-> Mendeteksi string Base64, mencoba tembak ke Cloudinary...",
      );
      try {
        // Sterilisasi string base64 dari spasi tak terlihat
        const cleanBase64 = foto_base64.replace(/\s/g, "");
        const formatBase64 = `data:image/jpeg;base64,${cleanBase64}`;

        const uploadRes = await cloudinary.uploader.upload(formatBase64, {
          folder: "sholatku_presensi",
          upload_preset: "sholatku_preset", // Preset Unsigned lu
        });

        imageUrl = uploadRes.secure_url;
        console.log("-> [SUKSES CLOUDINARY] Link URL:", imageUrl);
      } catch (cloudErr) {
        console.error("-> [GAGAL CLOUDINARY]:", cloudErr.message);
        imageUrl = "-"; // Set default biar proses ke database tetep lanjut
      }
    } else {
      console.log("-> [WARNING] Tidak ada string foto_base64 yang diterima!");
    }

    console.log("-> Mempersiapkan query SQL ke MySQL...");
    const sql =
      "INSERT INTO presensi (user_id, jenis_sholat, lokasi, foto, tanggal, waktu) VALUES (?, ?, ?, ?, CURRENT_DATE, CURRENT_TIME)";

    // Proteksi balapan timeout biar backend ga nge-hang kalau database putus
    const runQuery = global.db
      .promise()
      .query(sql, [finalUserId, sholatDipilih, lokasi || "-", imageUrl]);

    const timeout = new Promise((_, reject) =>
      setTimeout(
        () =>
          reject(new Error("Koneksi MySQL ke global.db Timeout/Macet Jir!")),
        5000,
      ),
    );

    // Balapan antara query ke DB vs timeout 5 detik
    await Promise.race([runQuery, timeout]);

    console.log("=== [SUKSES TOTAL] DATA TERSIMPAN DI DB ===");
    return res.status(201).json({
      status: "success",
      message: "Presensi berhasil disimpan via Base64!",
      url: imageUrl,
    });
  } catch (err) {
    console.error("=== [ERROR ROUTE ABSEN BACKEND] ==:", err.message);

    // Kirim balikan 500 terstruktur biar ga memicu 502 di proxy Railway
    return res.status(500).json({
      status: "error",
      message: "Backend gagal memproses data absen base64!",
      error: err.message,
    });
  }
});

module.exports = router;
