import { useState } from "react";
import { api, setToken } from "../api";

function AuthForm({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    city: "",
    sector: "",
  });
  const [error, setError] = useState("");

  function update(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    const isLogin = mode === "login";
    const { ok, data } = await api(
      isLogin ? "/api/auth/login" : "/api/auth/register",
      {
        method: "POST",
        body: isLogin ? { email: form.email, password: form.password } : form,
      }
    );
    if (!ok) {
      setError(data?.message || "Erreur");
      return;
    }
    setToken(data.token);
    onAuth(data.company);
  }

  return (
    <form onSubmit={submit} className="auth-form">
      <h2>{mode === "login" ? "Connexion" : "Créer un compte entreprise"}</h2>

      {mode === "register" && (
        <>
          <input
            name="name"
            placeholder="Nom de l'entreprise"
            value={form.name}
            onChange={update}
            required
          />
          <input
            name="city"
            placeholder="Ville"
            value={form.city}
            onChange={update}
          />
          <input
            name="sector"
            placeholder="Secteur (ex. Textile)"
            value={form.sector}
            onChange={update}
          />
        </>
      )}

      <input
        name="email"
        type="email"
        placeholder="E-mail"
        value={form.email}
        onChange={update}
        required
      />
      <input
        name="password"
        type="password"
        placeholder="Mot de passe (8 caractères minimum)"
        value={form.password}
        onChange={update}
        required
      />

      {error && <p className="error">{error}</p>}

      <button type="submit">
        {mode === "login" ? "Se connecter" : "S'inscrire"}
      </button>
      <button
        type="button"
        className="link"
        onClick={() => setMode(mode === "login" ? "register" : "login")}
      >
        {mode === "login"
          ? "Pas de compte ? S'inscrire"
          : "Déjà un compte ? Se connecter"}
      </button>
    </form>
  );
}

export default AuthForm;