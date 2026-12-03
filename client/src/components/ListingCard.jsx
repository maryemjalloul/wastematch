import { useState } from "react";
import OfferList from "./OfferList";
import { api } from "../api";

function ListingCard({ listing, onChange }) {
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");

  async function submitOffer(e) {
    e.preventDefault();
    setMessage("");
    const { ok, data } = await api("/api/offers", {
      method: "POST",
      body: { listing_id: listing.id, amount: Number(amount) },
    });
    if (ok) {
      setMessage("Offre envoyée.");
      setAmount("");
    } else {
      setMessage(data?.message || "Erreur");
    }
  }

  return (
    <div className="card">
      <h3>{listing.material}</h3>
      <p className="seller">{listing.seller}</p>
      <p>
        {listing.quantity} {listing.unit} · {listing.city}
      </p>
      <p className="price">
        Prix demandé : {Number(listing.asking_price).toFixed(2)} TND
      </p>

      {listing.is_mine ? (
        <OfferList listingId={listing.id} onChange={onChange} />
      ) : (
        <form onSubmit={submitOffer} className="offer-form">
          <input
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Votre offre (TND)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <button type="submit">Faire une offre</button>
          {message && <p className="muted">{message}</p>}
        </form>
      )}
    </div>
  );
}

export default ListingCard;