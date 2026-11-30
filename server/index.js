import "dotenv/config";
import express from "express";
import pg from "pg";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const app = express();
const PORT = 3000;

app.get("/", (req, res) => {
  res.send("Hello WasteMatch");
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/db-check", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS now");
    res.json({ db: "connectée", now: result.rows[0].now });
  } catch (err) {
    console.error(err);
    res.status(500).json({ db: "erreur", message: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`);
});