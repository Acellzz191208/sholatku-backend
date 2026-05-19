const express = require("express");
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const db = require("../config/db"); // Menggunakan db.js bawaan lu
const auth = require("../middleware/authMiddleware"); // Tetep dipasang buat /riwayat

// ==========================================
// KONFIGURASI CLOUDINARY (HARDCODED)
// ==========================================
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "651664152591689",
  api_secret: "Sg9f3HOfL-iIepM9A_G1rFfC1OQ",
});

// Pake memoryStorage biar file foto disimpen di RAM sementara (Anti-Error 502)
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// ==========================================
// 1. API INPUT ABSEN
// ==========================================
router.post("/absen", upload.single("foto"), async (req, res) => {
  const { user_id, jenis_sholat, lokasi } = req.body;

  try {
    // Jalur pengaman: Kalau user_id dari Flutter kosong, kasih nilai default "1" biar DB gak nolak
    const finalUserId = user_id || "1";
    let imageUrl = "-";

    // Proses upload ke Cloudinary jika ada file foto dari HP
    if (req.file) {
      console.log("-> Memulai upload foto dari RAM ke Cloudinary...");

      const uploadFromBuffer = () => {
        return new Promise((resolve, reject) => {
          let cld_upload_stream = cloudinary.uploader.upload_stream(
            { folder: "sholatku_presensi" },
            (error, result) => {
              if (result) resolve(result);
              else reject(error);
            },
          );
          cld_upload_stream.end(req.file.buffer);
        });
      };

      const uploadRes = await uploadFromBuffer();
      imageUrl = uploadRes.secure_url;
      console.log("-> Upload sukses! URL Gambar:", imageUrl);
    }

    const tanggal = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const waktu = new Date().toLocaleTimeString("it-IT"); // HH:mm:ss

    // KARENA db.js LU UDAH .promise(), DI SINI LANGSUNG db.query(...) AJA BIAR GAK CRASH!
    await db.query(
      "INSERT INTO presensi (user_id, jenis_sholat, tanggal, waktu, lokasi, foto) VALUES (?, ?, ?, ?, ?, ?)",
      [
        finalUserId,
        jenis_sholat || "Wajib",
        tanggal,
        waktu,
        lokasi || "-",
        imageUrl,
      ],
    );

    res
      .status(201)
      .json({ message: "Absen berhasil tersimpan di Cloudinary & DB!" });
  } catch (err) {
    console.error("-> ERROR PADA ROUTE ABSEN:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 2. API AMBIL RIWAYAT
// ==========================================
router.get("/riwayat", auth, async (req, res) => {
  const userId = req.user.id;
  try {
    // Langsung db.query tanpa .promise() ganda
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
