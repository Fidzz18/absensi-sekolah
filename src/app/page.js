"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { login, pathAfterLogin } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const { profile, roles } = await login(email, password);
      router.push(pathAfterLogin(profile, roles));
    } catch (err) {
      setErrorMsg(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="container" style={{ paddingTop: 80 }}>
      <div className="card">
        <h1>Sistem Absensi Sekolah</h1>
        <p className="sub">Masuk pakai akun kamu</p>

        <form onSubmit={handleSubmit}>
          <input
            type="email"
            className="input"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            className="input"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button type="submit" className="btn" disabled={loading}>
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>

        {errorMsg && <div className="status-msg error">{errorMsg}</div>}
      </div>
    </div>
  );
}
