const express = require("express");
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;

// 1. KONFIGURASI CLOUDINARY (Upload Gambar)
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME || "ddoyolkdi", // Udah pake cloud name lu
  api_key: process.env.CLOUDINARY_KEY,
  api_secret: process.env.CLOUDINARY_SECRET,
});

// Setting upload temporary folder di server Railway
const upload = multer({ dest: "/tmp/" });

// 2. ROUTE PRESENSI ABSEN (URL: /api/presensi/absen)
router.post("/absen", upload.single("foto"), async (req, res) => {
  const { user_id, jenis_sholat, lokasi } = req.body;
  try {
    let imageUrl = "-";

    // Jika ada file foto yang dikirim dari Flutter
    if (req.file) {
      console.log("-> Sedang mengupload foto ke Cloudinary...");
      const uploadRes = await cloudinary.uploader.upload(req.file.path, {
        folder: "sholatku_presensi",
      });
      imageUrl = uploadRes.secure_url; // Dapet link URL aktif Cloudinary
      console.log("-> Foto berhasil diupload:", imageUrl);
    }

    // Masukin data ke database (Tanggal & Waktu otomatis dari server MySQL)
    const sql =
      "INSERT INTO presensi (user_id, jenis_sholat, lokasi, foto, tanggal, waktu) VALUES (?, ?, ?, ?, CURRENT_DATE, CURRENT_TIME)";
    await global.db
      .promise()
      .query(sql, [user_id, jenis_sholat, lokasi, imageUrl]);

    res
      .status(200)
      .json({ message: "Presensi berhasil disimpan ke Cloudinary & DB!" });
  } catch (err) {
    console.error("ERROR PRESENSI:", err.message);
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
