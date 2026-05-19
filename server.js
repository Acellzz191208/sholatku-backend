const express = require("express");
const app = express();
const mysql = require("mysql2");
require("dotenv").config();

// Middleware wajib untuk membaca JSON teks biasa (Penting buat Base64!)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// ==========================================
// 1. DATABASE CONNECTION POOL SETUP
// ==========================================
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Daftarkan ke global.db supaya dibaca oleh auth.js dan presensi.js
global.db = pool;

console.log("-> Mencoba menguji koneksi database MySQL...");
pool.query("SELECT 1", (err) => {
  if (err) {
    console.error("❌ GAGAL KONEK MYSQL JIR:", err.message);
  } else {
    console.log("✅ DATABASE MYSQL BERHASIL TERKONEKSI NYATA!");
  }
});

// ==========================================
// 2. REGISTRASI ROUTER API
// ==========================================
const authRouter = require("./auth"); // sesuaikan path jika ada di folder routes
const presensiRouter = require("./presensi"); // memanggil presensi.js versi Base64

app.use("/api/auth", authRouter);
app.use("/api/presensi", presensiRouter);

// Test Endpoint Utama
app.get("/", (req, res) => {
  res.send("🚀 Server SholatKu Running Normal!");
});

// ==========================================
// 3. START SERVER (WAJIB DINAMIS PORT RAILWAY)
// ==========================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`🚀 SERVER NYALA ABADI DI PORT: ${PORT}`);
});
