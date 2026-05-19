const express = require("express");
const router = express.Router();
const cloudinary = require("cloudinary").v2;
const db = require("../config/db");
const auth = require("../middleware/authMiddleware");

// SANGAT PENTING: Set limit gede di level router biar teks gambar Base64 gak ditolak Express
router.use(express.json({ limit: "50mb" }));
router.use(express.urlencoded({ limit: "50mb", extended: true }));

// Konfigurasi Cloudinary tetep hardcoded aman
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "651664152591689",
  api_secret: "Sg9f3HOfL-iIepM9A_G1rFfC1OQ",
});

// ==========================================
// 1. API INPUT ABSEN (MURNI JSON BASE64, TANPA MULTER)
// ==========================================
router.post("/absen", async (req, res) => {
  // Kita terima teks foto (Base64) langsung dari body JSON biasa
  const { user_id, jenis_sholat, lokasi, foto } = req.body;

  try {
    const finalUserId = user_id || "1";
    let imageUrl = "-";

    // Jika ada string foto Base64 yang dikirim dari Flutter
    if (foto && foto !== "-") {
      console.log("-> Menerima string Base64, mencoba upload ke Cloudinary...");

      // Upload langsung pake string data Base64 bawaan Cloudinary SDK
      const uploadRes = await cloudinary.uploader.upload(
        `data:image/jpeg;base64,${foto}`,
        { folder: "sholatku_presensi" },
      );

      imageUrl = uploadRes.secure_url;
      console.log("-> Upload sukses! URL Cloudinary:", imageUrl);
    }

    const tanggal = new Date().toISOString().split("T")[0];
    const waktu = new Date().toLocaleTimeString("it-IT");

    // Masukin data ke MySQL pake db bawaan lu yang udah berbentuk .promise()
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

    res.status(201).json({ message: "Absen sukses pake trik Base64!" });
  } catch (err) {
    console.error("-> ERROR PADA ROUTE ABSEN BASE64:", err.message);
    res.status(500).json({ error: err.message });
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
