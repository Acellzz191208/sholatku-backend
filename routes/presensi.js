const express = require("express");
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const db = require("../config/db");
const auth = require("../middleware/authMiddleware");

// ==========================================
// KONFIGURASI CLOUDINARY (HARDCODED)
// ==========================================
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "651664152591689",
  api_secret: "Sg9f3HOfL-iIepM9A_G1rFfC1OQ",
});

// Pake diskStorage ke folder /tmp biar RAM Railway lu gak meledak!
const storage = multer.diskStorage({
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({ storage: storage });

// ==========================================
// 1. API INPUT ABSEN (MULTIPART FOTO ASLI)
// ==========================================
router.post("/absen", upload.single("foto"), async (req, res) => {
  const { user_id, jenis_sholat, lokasi } = req.body;

  try {
    const finalUserId = user_id || "1";
    let imageUrl = "-";

    // Proses upload ke Cloudinary dari file fisik lokal server
    if (req.file) {
      console.log("-> Memproses upload file fisik ke Cloudinary...");
      const uploadRes = await cloudinary.uploader.upload(req.file.path, {
        folder: "sholatku_presensi",
      });
      imageUrl = uploadRes.secure_url;
      console.log("-> Upload sukses! URL Gambar:", imageUrl);
    }

    const tanggal = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const waktu = new Date().toLocaleTimeString("it-IT"); // HH:mm:ss

    // Menggunakan pool.promise() bawaan db.js lu langsung tanpa .promise() ganda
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

    res.status(201).json({
      status: "success",
      message: "Absen berhasil tersimpan di Cloudinary & DB!",
      url: imageUrl,
    });
  } catch (err) {
    console.error("-> ERROR PADA ROUTE ABSEN:", err.message);
    res.status(500).json({ status: "error", error: err.message });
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
