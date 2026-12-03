import "dotenv/config";
import express from "express";
import pg from "pg";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const app = express();
app.use(express.json());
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
app.get("/api/listings", async (req, res) => {
  try {
    const result = await pool.query(`
     SELECT l.id, l.material, l.category, l.quantity, l.unit,
       l.city, l.asking_price, l.company_id AS seller_id,
       c.public_alias AS seller
      FROM waste_listings l
      JOIN companies c ON c.id = l.company_id
      WHERE l.status = 'active'
      ORDER BY l.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});
// Faire une offre
app.post("/api/offers", async (req, res) => {
  const { listing_id, buyer_id, amount } = req.body;
  if (!listing_id || !buyer_id || !(Number(amount) > 0)) {
    return res
      .status(400)
      .json({ message: "listing_id, buyer_id et amount (> 0) sont requis" });
  }
  try {
    const listing = await pool.query(
      "SELECT company_id, status FROM waste_listings WHERE id = $1",
      [listing_id]
    );
    if (listing.rows.length === 0)
      return res.status(404).json({ message: "Annonce introuvable" });
    if (listing.rows[0].status !== "active")
      return res.status(409).json({ message: "Annonce non disponible" });
    if (listing.rows[0].company_id === Number(buyer_id))
      return res
        .status(400)
        .json({ message: "Impossible de faire une offre sur votre annonce" });

    const result = await pool.query(
      `INSERT INTO offers (listing_id, buyer_id, amount)
       VALUES ($1, $2, $3)
       RETURNING id, listing_id, amount, status, created_at`,
      [listing_id, buyer_id, amount]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505")
      return res
        .status(409)
        .json({ message: "Vous avez déjà une offre en attente ici" });
    if (err.code === "23503")
      return res.status(400).json({ message: "Entreprise introuvable" });
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// Voir les offres d'une annonce (acheteurs anonymes)
app.get("/api/listings/:id/offers", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT o.id, o.amount, o.status, o.created_at,
              c.public_alias AS buyer
       FROM offers o
       JOIN companies c ON c.id = o.buyer_id
       WHERE o.listing_id = $1
       ORDER BY o.created_at DESC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// Accepter ou refuser une offre
app.patch("/api/offers/:id", async (req, res) => {
  const { decision } = req.body;
  if (!["accepted", "rejected"].includes(decision)) {
    return res
      .status(400)
      .json({ message: "decision doit être 'accepted' ou 'rejected'" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query(
      "SELECT * FROM offers WHERE id = $1 FOR UPDATE",
      [req.params.id]
    );
    if (found.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Offre introuvable" });
    }
    const offer = found.rows[0];
    if (offer.status !== "pending") {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Offre déjà traitée" });
    }

    await client.query(
      "UPDATE offers SET status = $1, responded_at = NOW() WHERE id = $2",
      [decision, offer.id]
    );

    let transaction = null;
    if (decision === "accepted") {
      const t = await client.query(
        `INSERT INTO transactions (offer_id, amount)
         VALUES ($1, $2)
         RETURNING id, amount, commission_rate, commission_amount, status`,
        [offer.id, offer.amount]
      );
      transaction = t.rows[0];
      await client.query(
        "UPDATE waste_listings SET status = 'sold' WHERE id = $1",
        [offer.listing_id]
      );
      await client.query(
        `UPDATE offers SET status = 'rejected', responded_at = NOW()
         WHERE listing_id = $1 AND status = 'pending' AND id <> $2`,
        [offer.listing_id, offer.id]
      );
    }

    await client.query("COMMIT");
    res.json({ offer_id: offer.id, decision, transaction });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error(err);
    res.status(500).json({ message: err.message });
  } finally {
    client.release();
  }
});
// Temporaire : liste des entreprises pour simuler la connexion
app.get("/api/companies", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, public_alias FROM companies ORDER BY id"
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});
app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`);
});