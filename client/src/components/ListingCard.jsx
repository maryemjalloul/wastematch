function ListingCard({ listing }) {
  return (
    <div className="card">
      <h3>{listing.material}</h3>
      <p className="seller">{listing.seller}</p>
      <p>
        {listing.quantity} {listing.unit} · {listing.city}
      </p>
      <p className="price">{Number(listing.asking_price).toFixed(2)} TND</p>
      <button disabled>Faire une offre</button>
    </div>
  );
}

export default ListingCard;