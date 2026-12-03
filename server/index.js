import "dotenv/config";
import { randomUUID } from "node:crypto";
import express from "express";
import pg from "pg";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error("JWT_SECRET manquant dans server/.env");
  process.exit(1);
}

const app = express();
app.use(express.json());
const PORT = 3000;

// ---------- Authentification ----------
function signToken(company) {
  return jwt.sign({ id: company.id }, JWT_SECRET, { expiresIn: "7d" });
}

function readToken(req) {
  const header = req.headers.authorization || "";
  const [type, token] = header.split(" ");
  if (type !== "Bearer" || !token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

function requireAuth(req, res, next) {
  const payload = readToken(req);
  if (!payload) return res.status(401).json({ message: "Connexion requise" });
  req.user = { id: payload.id };
  next();
}

function optionalAuth(req, res, next) {
  const payload = readToken(req);
  req.user = payload ? { id: payload.id } : null;
  next();
}

app.post("/api/auth/register", async (req, res) => {
  const { name, email, password, city, sector } = req.body;
  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ message: "Nom, e-mail et mot de passe sont requis" });
  }
  if (password.length < 8) {
    return res
      .status(400)
      .json({ message: "Le mot de passe doit contenir au moins 8 caractères" });
  }
  try {
    const cleanEmail = email.trim().toLowerCase();
    const hash = await bcrypt.hash(password, 10);
    const inserted = await pool.query(
      `INSERT INTO companies (name, email, password_hash, city, sector, public_alias)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [name.trim(), cleanEmail, hash, city || null, sector || null, `tmp-${randomUUID()}`]
    );
    const id = inserted.rows[0].id;
    const alias = `Entreprise #${100 + id}`;
    await pool.query("UPDATE companies SET public_alias = $1 WHERE id = $2", [
      alias,
      id,
    ]);
    const company = { id, name: name.trim(), email: cleanEmail, public_alias: alias };
    res.status(201).json({ token: signToken(company), company });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ message: "Cet e-mail est déjà utilisé" });
    }
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: "E-mail et mot de passe requis" });
  }
  try {
    const result = await pool.query(
      `SELECT id, name, email, password_hash, public_alias
       FROM companies WHERE email = $1`,
      [email.trim().toLowerCase()]
    );
    const row = result.rows[0];
    const ok = row ? await bcrypt.compare(password, row.password_hash) : false;
    if (!ok) {
      return res.status(401).json({ message: "E-mail ou mot de passe incorrect" });
    }
    const company = {
      id: row.id,
      name: row.name,
      email: row.email,
      public_alias: row.public_alias,
    };
    res.json({ token: signToken(company), company });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

app.get("/api/auth/me", requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, public_alias FROM companies WHERE id = $1",
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ message: "Compte introuvable" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

// ---------- Routes générales ----------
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

// ---------- Annonces ----------
app.get("/api/listings", optionalAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.id, l.material, l.category, l.quantity, l.unit,
              l.city, l.asking_price,
              c.public_alias AS seller,
              COALESCE(l.company_id = $1::int, false) AS is_mine
       FROM waste_listings l
       JOIN companies c ON c.id = l.company_id
       WHERE l.status = 'active'
       ORDER BY l.created_at DESC`,
      [req.user ? req.user.id : null]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
});
const UNITS = ["kg", "tonne", "litre", "m3", "unité"];

// Détecte des coordonnées de contact dans un texte libre
function containsContactInfo(text) {
  if (!text) return false;
  const hasEmail = /[^\s@]+@[^\s@]+\.[^\s@]+/.test(text);
  const hasUrl = /(https?:\/\/|www\.)/i.test(text);
  const hasPhone = /(\+?\d[\d\s.\-]{6,}\d)/.test(text);
  return hasEmail || hasUrl || hasPhone;
}

app.post("/api/listings", requireAuth, async (req, res) => {
  const { material, category, quantity, unit, city, description, asking_price } =
    req.body;

  if (!material || !material.trim()) {
    return res.status(400).json({ message: "La matière est requise" });
  }
  if (!(Number(quantity) > 0)) {
    return res.status(400).json({ message: "La quantité doit être supérieure à 0" });
  }
  if (!UNITS.includes(unit)) {
    return res.status(400).json({ message: "Unité invalide" });
  }
  if (asking_price === "" || asking_price == null || !(Number(asking_price) >= 0)) {
    return res.status(400).json({ message: "Le prix demandé est invalide" });
  }
  if (
    containsContactInfo(material) ||
    containsContactInfo(description) ||
    containsContactInfo(city)
  ) {
    return res.status(400).json({
      message:
        "Les e-mails, numéros de téléphone et liens ne sont pas autorisés : les échanges se font via WasteMatch",
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO waste_listings
         (company_id, material, category, quantity, unit, city, description, asking_price)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, material, category, quantity, unit, city, asking_price, status`,
      [
        req.user.id,
        material.trim(),
        category || null,
        quantity,
        unit,
        city ? city.trim() : null,
        description ? description.trim() : null,
        asking_price,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
});
// ---------- Offres ----------
app.post("/api/offers", requireAuth, async (req, res) => {
  const { listing_id, amount } = req.body;
  const buyerId = req.user.id;
  if (!listing_id || !(Number(amount) > 0)) {
    return res
      .status(400)
      .json({ message: "listing_id et amount (> 0) sont requis" });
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
    if (listing.rows[0].company_id === buyerId)
      return res
        .status(400)
        .json({ message: "Impossible de faire une offre sur votre annonce" });

    const result = await pool.query(
      `INSERT INTO offers (listing_id, buyer_id, amount)
       VALUES ($1, $2, $3)
       RETURNING id, listing_id, amount, status, created_at`,
      [listing_id, buyerId, amount]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505")
      return res
        .status(409)
        .json({ message: "Vous avez déjà une offre en attente ici" });
    console.error(err);
    res.status(500).json({ message: "Erreur serveur" });
  }
});

// Offres reçues : réservé au vendeur de l'annonce
app.get("/api/listings/:id/offers", requireAuth, async (req, res) => {
  try {
    const owner = await pool.query(
      "SELECT company_id FROM waste_listings WHERE id = $1",
      [req.params.id]
    );
    if (owner.rows.length === 0)
      return res.status(404).json({ message: "Annonce introuvable" });
    if (owner.rows[0].company_id !== req.user.id)
      return res.status(403).json({ message: "Accès refusé" });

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
    res.status(500).json({ message: "Erreur serveur" });
  }
});

// Accepter ou refuser : réservé au vendeur de l'annonce
app.patch("/api/offers/:id", requireAuth, async (req, res) => {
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

    const owner = await client.query(
      "SELECT company_id FROM waste_listings WHERE id = $1",
      [offer.listing_id]
    );
    if (owner.rows[0].company_id !== req.user.id) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "Accès refusé" });
    }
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
    res.status(500).json({ message: "Erreur serveur" });
  } finally {
    client.release();
  }
});

app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`);
});