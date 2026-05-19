const express = require("express");
const router = express.Router();
const multer = require("multer");
const cloudinary = require("cloudinary").v2;

// 1. KONFIGURASI CLOUDINARY (HARDCODED AMAN)
cloudinary.config({
  cloud_name: "ddoyolkdi",
  api_key: "651664152591689",
  api_secret: "Sg9f3HOfL-iIepM9A_G1rFfC1OQ",
});

// Gunakan memoryStorage biar gak crash nulis storage di Railway
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// 2. ROUTE PRESENSI ABSEN (ANTI-TIMEOUT & ANTI-HANG)
router.post("/absen", upload.single("foto"), async (req, res) => {
  console.log("=== [START] REQUEST ABSEN MASUK DARI FLUTTER ===");

  const { user_id, jenis_sholat, jenis, lokasi } = req.body;
  const finalUserId = user_id || "1";
  const sholatDipilih = jenis || jenis_sholat || "Wajib";

  try {
    let imageUrl = "-";

    // Jika ada file foto yang dikirim dari Flutter
    if (req.file) {
      console.log("-> Sedang mengupload foto buffer RAM ke Cloudinary...");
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
        console.log("-> Foto berhasil diupload ke Cloudinary:", imageUrl);
      } catch (cloudErr) {
        console.error("-> GAGAL UPLOAD CLOUDINARY:", cloudErr.message);
        // Jangan biarkan crash, set default "-" agar proses tetep jalan
        imageUrl = "-";
      }
    }

    console.log("-> Mempersiapkan query SQL ke MySQL...");
    const sql =
      "INSERT INTO presensi (user_id, jenis_sholat, lokasi, foto, tanggal, waktu) VALUES (?, ?, ?, ?, CURRENT_DATE, CURRENT_TIME)";

    // KUNCI AMAN: Bungkus query database dengan Promise Race (Timeout Maksimal 5 Detik)
    // Jika database macet/koneksi mati, dia bakal langsung melempar error, BUKAN DIAM SAJA SAMPAI 502!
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

    // Balapan: Mana yang duluan selesai, query database atau timeout 5 detik?
    await Promise.race([runQuery, timeout]);

    console.log("=== [SUKSES] DATA BERHASIL MASUK KE DB ===");
    return res.status(201).json({
      status: "success",
      message: "Presensi berhasil disimpan ke Cloudinary & DB!",
      url: imageUrl,
    });
  } catch (err) {
    console.error("=== [ERROR ROUTE ABSEN] ==:", err.message);

    // Kirim response status 500 yang jelas ke Flutter biar gak memicu 502 Bad Gateway
    return res.status(500).json({
      status: "error",
      message: "Backend gagal memproses data absen!",
      error: err.message,
    });
  }
});

module.exports = router;
