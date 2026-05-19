const express = require("express");
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const db = require("../config/db");
const auth = require("../middleware/authMiddleware");

// Konfigurasi Cloudinary (Hardcoded)
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "651664152591689",
  api_secret: "Sg9f3HOfL-iIepM9A_G1rFfC1OQ",
});

// Gunakan memoryStorage biar ga ganggu disk Railway
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// ==========================================
// API INPUT ABSEN (ANTI CRASH & ANTI TIMEOUT)
// ==========================================
router.post("/absen", upload.single("foto"), async (req, res) => {
  console.log("=== [START] MENERIMA REQUEST ABSEN DARI FLUTTER ===");
  console.log("Body Data:", req.body);

  const { user_id, jenis_sholat, jenis, lokasi } = req.body;

  try {
    const finalUserId = user_id || "1";
    const sholatDipilih = jenis || jenis_sholat || "Wajib";
    let imageUrl = "-";

    // 1. Proses Upload ke Cloudinary
    if (req.file) {
      console.log(
        "-> File foto terdeteksi di RAM backend, ukuran:",
        req.file.size,
        "bytes",
      );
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
            stream.end(req.file.buffer);
          });
        };

        const uploadRes = await uploadFromBuffer();
        imageUrl = uploadRes.secure_url;
        console.log("-> [SUKSES] Cloudinary Upload! URL:", imageUrl);
      } catch (cloudErr) {
        console.error("-> [GAGAL] Cloudinary Upload:", cloudErr.message);
        // Tetap lanjut meskipun cloudinary gagal biar ga 502, url diset default "-"
      }
    } else {
      console.log(
        "-> [WARNING] Tidak ada file foto yang diterima oleh backend!",
      );
    }

    // 2. Format Tanggal & Waktu Lokal Indonesia (WIB) secara manual dan aman
    const sekarang = new Date();
    // Konversi manual ke UTC+7 biar aman di semua OS server cloud
    const utc = sekarang.getTime() + sekarang.getTimezoneOffset() * 60000;
    const wibDate = new Date(utc + 3600000 * 7);

    const tahun = wibDate.getFullYear();
    const bulan = String(wibDate.getMonth() + 1).padStart(2, "0");
    const tgl = String(wibDate.getDate()).padStart(2, "0");
    const jam = String(wibDate.getHours()).padStart(2, "0");
    const menit = String(wibDate.getMinutes()).padStart(2, "0");
    const detik = String(wibDate.getSeconds()).padStart(2, "0");

    const tanggalFix = `${tahun}-${bulan}-${tgl}`; // YYYY-MM-DD
    const waktuFix = `${jam}:${menit}:${detik}`; // HH:mm:ss

    console.log(
      `-> Mempersiapkan Query SQL. Tanggal: ${tanggalFix}, Waktu: ${waktuFix}`,
    );

    // 3. Eksekusi Query ke Database dengan Proteksi Error
    try {
      console.log("-> Mencoba menusuk data ke MySQL...");

      await db.query(
        "INSERT INTO presensi (user_id, jenis_sholat, tanggal, waktu, lokasi, foto) VALUES (?, ?, ?, ?, ?, ?)",
        [
          finalUserId,
          sholatDipilih,
          tanggalFix,
          waktuFix,
          lokasi || "-",
          imageUrl,
        ],
      );

      console.log("-> [SUKSES] Data berhasil masuk ke Database MySQL!");
    } catch (sqlErr) {
      console.error("-> [GAGAL] MySQL Query Error:", sqlErr.message);
      // Kalau database lu bermasalah, kita balikin respon error 500 terstruktur, BIAR GAK CRASH JADI 502!
      return res.status(500).json({
        status: "error",
        message: "Database MySQL bermasalah jir!",
        error: sqlErr.message,
      });
    }

    console.log("=== [END] REQUEST ABSEN SELESAI DENGAN SUKSES ===");
    return res.status(201).json({
      status: "success",
      message: "Absen berhasil tersimpan nyata!",
      url: imageUrl,
    });
  } catch (err) {
    console.error("-> [CRITICAL ERROR] Global Catch Route Absen:", err.message);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

// ==========================================
// 2. API AMBIL RIWAYAT
// ==========================================
router.get("/riwayat", auth, async (req, res) => {
  const userId = req.user.id;
  try {
    const [rows] = await db.query(
      "SELECT * FROM presensi WHERE user_id = ? ORDER BY id DESC",
      [userId],
    );
    res.status(200).json(rows);
  } catch (err) {
    console.error("Error Riwayat:", err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
