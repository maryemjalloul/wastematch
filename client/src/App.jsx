import { useCallback, useEffect, useState } from "react";
import ListingCard from "./components/ListingCard";
import "./App.css";

function App() {
  const [companies, setCompanies] = useState([]);
  const [currentId, setCurrentId] = useState(null);
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadListings = useCallback(() => {
    return fetch("/api/listings")
      .then((res) => {
        if (!res.ok) throw new Error("Erreur serveur");
        return res.json();
      })
      .then((data) => {
        setListings(data);
        setError("");
      })
      .catch(() => setError("Impossible de charger les annonces."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch("/api/companies")
      .then((res) => res.json())
      .then((data) => {
        setCompanies(data);
        if (data.length > 0) setCurrentId(data[0].id);
      });
    loadListings();
  }, [loadListings]);

  return (
    <div className="container">
      <h1>WasteMatch</h1>

      <div className="switcher">
        <label>
          Simuler la connexion (temporaire) :{" "}
          <select
            value={currentId ?? ""}
            onChange={(e) => setCurrentId(Number(e.target.value))}
          >
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.public_alias}
              </option>
            ))}
          </select>
        </label>
      </div>

      <h2>Annonces disponibles</h2>

      {loading && <p>Chargement...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !error && listings.length === 0 && (
        <p>Aucune annonce pour le moment.</p>
      )}

      <div className="grid">
        {listings.map((l) => (
          <ListingCard
            key={l.id}
            listing={l}
            currentId={currentId}
            onChange={loadListings}
          />
        ))}
      </div>
    </div>
  );
}

export default App;