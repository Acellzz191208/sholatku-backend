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

// FIXED: Pakai memoryStorage biar file langsung dibaca sebagai buffer di RAM.
// Tidak akan crash gara-gara masalah nulis file ke folder Railway!
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// ==========================================
// 1. API INPUT ABSEN (MULTIPART BUFFER RAM)
// ==========================================
router.post("/absen", upload.single("foto"), async (req, res) => {
  // FIX: Kita tangkap req.body.jenis karena dari Flutter dikirimnya pakai nama field 'jenis'
  const { user_id, jenis_sholat, jenis, lokasi } = req.body;

  try {
    const finalUserId = user_id || "1";
    const sholatDipilih = jenis || jenis_sholat || "Wajib";
    let imageUrl = "-";

    // Proses upload ke Cloudinary menggunakan upload_stream untuk data dari RAM buffer
    if (req.file) {
      console.log("-> Memproses upload buffer RAM ke Cloudinary...");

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
      console.log("-> Upload Cloudinary Sukses Nyata! URL:", imageUrl);
    }

    // Atur timezone lokal Indonesia barat (WIB) biar jamnya sinkron di server cloud
    const d = new Date();
    const runtimeWIB = new Date(
      d.toLocaleString("en-US", { timeZone: "Asia/Jakarta" }),
    );

    const tanggal = runtimeWIB.toISOString().split("T")[0]; // YYYY-MM-DD
    const waktu = runtimeWIB.toTimeString().split(" ")[0]; // HH:mm:ss

    console.log(
      `-> Menyimpan ke DB: Sholat=${sholatDipilih}, Lokasi=${lokasi}`,
    );

    // Eksekusi Query ke Database MySQL Railway
    await db.query(
      "INSERT INTO presensi (user_id, jenis_sholat, tanggal, waktu, lokasi, foto) VALUES (?, ?, ?, ?, ?, ?)",
      [finalUserId, sholatDipilih, tanggal, waktu, lokasi || "-", imageUrl],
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
