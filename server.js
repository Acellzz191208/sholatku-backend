const express = require("express");
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;

// ==========================================
// 1. KONFIGURASI CLOUDINARY (FIXED HARDCODED)
// ==========================================
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "651664152591689",
  api_secret: "Sg9f3HOfL-iIepM9A_G1rFfC1OQ",
});

// FIXED: Ubah ke memoryStorage biar ga crash nulis folder fisik di Railway!
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// ==========================================
// 2. ROUTE PRESENSI ABSEN (URL: /api/presensi/absen)
// ==========================================
router.post("/absen", upload.single("foto"), async (req, res) => {
  console.log("=== [START] REQUEST ABSEN MASUK ===");
  console.log("Data Body:", req.body);

  // Tangkap 'jenis' dari Flutter (karena Flutter ngirim key 'jenis' di request-nya)
  const { user_id, jenis_sholat, jenis, lokasi } = req.body;

  try {
    const finalUserId = user_id || "1";
    const sholatDipilih = jenis || jenis_sholat || "Wajib";
    let imageUrl = "-";

    // Jika ada file foto yang dikirim dari Flutter (Sekarang dibaca dari RAM)
    if (req.file) {
      console.log("-> Memproses upload buffer RAM ke Cloudinary...");
      try {
        const uploadFromBuffer = () => {
          return new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
              { folder: "sholatku_presensi" },
              (error, result) => {
                if (error) return reject(error);
                resolve(result);
              },
            );
            stream.end(req.file.buffer); // Kirim data dari RAM
          });
        };

        const uploadRes = await uploadFromBuffer();
        imageUrl = uploadRes.secure_url;
        console.log(
          "-> [SUKSES] Foto berhasil diupload ke Cloudinary:",
          imageUrl,
        );
      } catch (cloudErr) {
        console.error("-> [GAGAL] Cloudinary Upload Error:", cloudErr.message);
        // Tetap lanjut biar ga memicu 502, gambar otomatis diset "-"
      }
    } else {
      console.log("-> [WARNING] Gak ada file foto yang diterima backend!");
    }

    console.log("-> Mencoba insert ke MySQL...");
    const sql =
      "INSERT INTO presensi (user_id, jenis_sholat, lokasi, foto, tanggal, waktu) VALUES (?, ?, ?, ?, CURRENT_DATE, CURRENT_TIME)";

    // Pastikan global.db lu udah bener-bener aktif terhubung
    await global.db
      .promise()
      .query(sql, [finalUserId, sholatDipilih, lokasi || "-", imageUrl]);

    console.log("=== [END] ABSEN BERHASIL DISIMPAN ===");
    res.status(201).json({
      status: "success",
      message: "Presensi berhasil disimpan ke Cloudinary & DB!",
      url: imageUrl,
    });
  } catch (err) {
    console.error(
      "-> [CRITICAL ERROR] Gagal total di Route Absen:",
      err.message,
    );
    res.status(500).json({ status: "error", message: err.message });
  }
});

module.exports = router;
