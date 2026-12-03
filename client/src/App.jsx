import { useCallback, useEffect, useState } from "react";
import ListingCard from "./components/ListingCard";
import ListingForm from "./components/ListingForm";
import AuthForm from "./components/AuthForm";
import { api, getToken, setToken } from "./api";
import "./App.css";

function App() {
  const [company, setCompany] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [listings, setListings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      setAuthChecked(true);
      return;
    }
    api("/api/auth/me").then(({ ok, data }) => {
      if (ok) setCompany(data);
      else setToken(null);
      setAuthChecked(true);
    });
  }, []);

  const loadListings = useCallback(async () => {
    const { ok, data } = await api("/api/listings");
    if (ok) {
      setListings(data);
      setError("");
    } else {
      setError("Impossible de charger les annonces.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (company) loadListings();
  }, [company, loadListings]);

  function logout() {
    setToken(null);
    setCompany(null);
    setListings([]);
    setShowForm(false);
  }

  function handleCreated() {
    setShowForm(false);
    loadListings();
  }

  if (!authChecked) return <div className="container">Chargement...</div>;

  if (!company) {
    return (
      <div className="container">
        <h1>WasteMatch</h1>
        <AuthForm onAuth={setCompany} />
      </div>
    );
  }

  return (
    <div className="container">
      <div className="topbar">
        <h1>WasteMatch</h1>
        <div>
          <span className="muted">
            {company.name} ({company.public_alias})
          </span>{" "}
          <button onClick={logout}>Se déconnecter</button>
        </div>
      </div>

      <div className="section-header">
        <h2>Annonces disponibles</h2>
        {!showForm && (
          <button onClick={() => setShowForm(true)}>+ Publier une annonce</button>
        )}
      </div>

      {showForm && (
        <ListingForm
          onCreated={handleCreated}
          onCancel={() => setShowForm(false)}
        />
      )}

      {loading && <p>Chargement...</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !error && listings.length === 0 && (
        <p>Aucune annonce pour le moment.</p>
      )}

      <div className="grid">
        {listings.map((l) => (
          <ListingCard key={l.id} listing={l} onChange={loadListings} />
        ))}
      </div>
    </div>
  );
}

export default App;