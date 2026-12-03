import { useEffect, useState } from "react";
import ListingCard from "./components/ListingCard";
import "./App.css";

function App() {
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/listings")
      .then((res) => {
        if (!res.ok) throw new Error("Erreur serveur");
        return res.json();
      })
      .then((data) => setListings(data))
      .catch(() => setError("Impossible de charger les annonces."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container">
      <h1>WasteMatch</h1>
      <h2>Annonces disponibles</h2>

      {loading && <p>Chargement...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !error && listings.length === 0 && (
        <p>Aucune annonce pour le moment.</p>
      )}

      <div className="grid">
        {listings.map((l) => (
          <ListingCard key={l.id} listing={l} />
        ))}
      </div>
    </div>
  );
}

export default App;