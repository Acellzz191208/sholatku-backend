const express = require("express");
const app = express();
require("dotenv").config();

// Middleware wajib untuk membaca JSON teks biasa (Penting buat Base64!)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// =========================================================================
// 1. DATABASE CONNECTION SETUP (Sesuai gambar lu: berada di folder config)
// =========================================================================
const db = require("./config/db");

// Daftarkan ke global.db sebagai objek tiruan agar .promise() di auth.js dan presensi.js tidak crash
global.db = {
  promise: () => db,
};

console.log("-> Mencoba menguji koneksi database MySQL...");
db.query("SELECT 1")
  .then(() => {
    console.log("✅ DATABASE MYSQL BERHASIL TERKONEKSI NYATA!");
  })
  .catch((err) => {
    console.error("❌ GAGAL KONEK MYSQL JIR:", err.message);
  });

// =========================================================================
// 2. REGISTRASI ROUTER API (Sesuai gambar lu: berada di folder routes)
// =========================================================================
const authRouter = require("./routes/auth");
const presensiRouter = require("./routes/presensi");

app.use("/api/auth", authRouter);
app.use("/api/presensi", presensiRouter);

// Test Endpoint Utama
app.get("/", (req, res) => {
  res.send("🚀 Server SholatKu Running Normal!");
});

// =========================================================================
// 3. START SERVER (WAJIB DINAMIS PORT RAILWAY)
// =========================================================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 SERVER NYALA ABADI DI PORT: ${PORT}`);
});
