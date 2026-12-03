import { useState } from "react";
import { api } from "../api";

const CATEGORIES = [
  "Textile",
  "Plastique",
  "Métal",
  "Papier et carton",
  "Bois",
  "Verre",
  "Organique",
  "Autre",
];
const UNITS = ["kg", "tonne", "litre", "m3", "unité"];

const EMPTY = {
  material: "",
  category: "Textile",
  quantity: "",
  unit: "kg",
  city: "",
  description: "",
  asking_price: "",
};

function ListingForm({ onCreated, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSending(true);
    const { ok, data } = await api("/api/listings", {
      method: "POST",
      body: {
        ...form,
        quantity: Number(form.quantity),
        asking_price: Number(form.asking_price),
      },
    });
    setSending(false);
    if (!ok) {
      setError(data?.message || "Erreur");
      return;
    }
    setForm(EMPTY);
    onCreated();
  }

  return (
    <form onSubmit={submit} className="listing-form">
      <h3>Nouvelle annonce</h3>

      <input
        name="material"
        placeholder="Matière (ex. Chutes de coton)"
        value={form.material}
        onChange={update}
        required
      />

      <select name="category" value={form.category} onChange={update}>
        {CATEGORIES.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>

      <div className="row">
        <input
          name="quantity"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Quantité"
          value={form.quantity}
          onChange={update}
          required
        />
        <select name="unit" value={form.unit} onChange={update}>
          {UNITS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </div>

      <input
        name="city"
        placeholder="Ville"
        value={form.city}
        onChange={update}
      />

      <textarea
        name="description"
        placeholder="Description (état, pureté, conditionnement...)"
        rows="3"
        value={form.description}
        onChange={update}
      />

      <input
        name="asking_price"
        type="number"
        min="0"
        step="0.01"
        placeholder="Prix demandé (TND)"
        value={form.asking_price}
        onChange={update}
        required
      />

      {error && <p className="error">{error}</p>}

      <div className="row">
        <button type="submit" disabled={sending}>
          {sending ? "Publication..." : "Publier l'annonce"}
        </button>
        <button type="button" onClick={onCancel}>
          Annuler
        </button>
      </div>
    </form>
  );
}

export default ListingForm;