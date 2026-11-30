import { useEffect, useState } from "react";

function App() {
  const [status, setStatus] = useState("Chargement...");

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => setStatus(data.status))
      .catch(() => setStatus("Erreur : serveur injoignable"));
  }, []);

  return (
    <div>
      <h1>WasteMatch</h1>
      <p>État du serveur : {status}</p>
    </div>
  );
}

export default App;