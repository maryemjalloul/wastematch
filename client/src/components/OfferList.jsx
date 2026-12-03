import { useCallback, useEffect, useState } from "react";

function OfferList({ listingId, onChange }) {
  const [offers, setOffers] = useState([]);
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    fetch(`/api/listings/${listingId}/offers`)
      .then((res) => res.json())
      .then(setOffers)
      .catch(() => setMessage("Erreur de chargement des offres"));
  }, [listingId]);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(offerId, decision) {
    setMessage("");
    const res = await fetch(`/api/offers/${offerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.message || "Erreur");
      return;
    }
    if (decision === "accepted") {
      alert(
        `Vente conclue : ${data.transaction.amount} TND. ` +
          `Commission WasteMatch (5 %) : ${data.transaction.commission_amount} TND`
      );
      onChange();
    } else {
      load();
    }
  }

  if (offers.length === 0) return <p className="muted">Aucune offre reçue.</p>;

  return (
    <div className="offers">
      <h4>Offres reçues</h4>
      {message && <p className="error">{message}</p>}
      {offers.map((o) => (
        <div key={o.id} className="offer-row">
          <span>
            {o.buyer} : <strong>{Number(o.amount).toFixed(2)} TND</strong> (
            {o.status})
          </span>
          {o.status === "pending" && (
            <span>
              <button onClick={() => decide(o.id, "accepted")}>Accepter</button>
              <button onClick={() => decide(o.id, "rejected")}>Refuser</button>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export default OfferList;