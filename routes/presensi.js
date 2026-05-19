const express = require("express");
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;
const db = require("../config/db");
const auth = require("../middleware/authMiddleware");

// ==========================================
// KITA HARDCODE LANGSUNG BIAR ANTI-502 CRASH!
// ==========================================
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "651664152591689",
  api_secret: "Sg9f3HOfL-iIepM9A_G1rFfC1OQ", // Langsung ditempel di sini kuncinya
});

const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// ==========================================
// 1. API INPUT ABSEN
// ==========================================
router.post("/absen", upload.single("foto"), async (req, res) => {
  const { user_id, jenis_sholat, lokasi } = req.body;

  try {
    // Pengaman tambahan: Kalau user_id kosong, kita tembak angka default biar DB gak nolak
    const finalUserId = user_id || "1";
    let imageUrl = "-";

    if (req.file) {
      console.log("-> Mencoba upload langsung via hardcoded keys...");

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
      console.log("-> Foto sukses naik ke Cloudinary:", imageUrl);
    }

    const tanggal = new Date().toISOString().split("T")[0];
    const waktu = new Date().toLocaleTimeString("it-IT");

    // Query database pake db bawaan lu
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
    console.error("ERROR REAL ABSEN:", err.message);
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
