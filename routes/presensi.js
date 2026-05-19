const express = require("express");
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const db = require("../config/db");
const auth = require("../middleware/authMiddleware"); // Tetep pake satpam bawaan lu

// ==========================================
// KONFIGURASI CLOUDINARY (Upload Gambar)
// ==========================================
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME || "ddoyolkdi",
  api_key: process.env.CLOUDINARY_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
});

// Pake memoryStorage biar file foto disimpen di RAM sementara (Anti-Error 502 Railway)
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// ==========================================
// 1. API INPUT ABSEN + UPLOAD CLOUDINARY
// ==========================================
router.post("/absen", upload.single("foto"), async (req, res) => {
  const { user_id, jenis_sholat, lokasi } = req.body;

  try {
    let imageUrl = "-";

    // Jika ada file foto yang dikirim dari Flutter via Multipart
    if (req.file) {
      console.log("-> Sedang mengupload foto dari RAM ke Cloudinary...");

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
      console.log("-> Foto berhasil ke Cloudinary:", imageUrl);
    }

    // Format Tanggal dan Waktu otomatis dari Server Node.js
    const tanggal = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const waktu = new Date().toLocaleTimeString("it-IT"); // HH:mm:ss

    // Pake kueri asli bawaan db lu (Tanpa dipaksa .promise() biar gak crash!)
    await db.query(
      "INSERT INTO presensi (user_id, jenis_sholat, tanggal, waktu, lokasi, foto) VALUES (?, ?, ?, ?, ?, ?)",
      [user_id, jenis_sholat, tanggal, waktu, lokasi, imageUrl],
    );

    res
      .status(201)
      .json({ message: "Absen berhasil tersimpan di Cloudinary & DB!" });
  } catch (err) {
    console.error("ERROR ABSEN CRASHED:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 2. API AMBIL RIWAYAT (Tetep Pake Proteksi Token)
// ==========================================
router.get("/riwayat", auth, async (req, res) => {
  const userId = req.user.id; // Diambil otomatis dari Token JWT bawaan middleware lu

  try {
    // Balikin ke kueri asli bawaan lu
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
