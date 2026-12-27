"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { LogIn, UserPlus } from "lucide-react";

const AVATARS = ["🦁", "🦊", "🐉", "🦄", "👑", "⚽", "🚀", "♟️"];

export function AuthForm() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatar, setAvatar] = useState("🦁");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);

    if (mode === "login") {
      const res = await signIn(email.trim(), password);
      if (res.error) setError(res.error);
    } else {
      if (!displayName.trim()) {
        setError("Escribí tu nombre o apodo.");
        setBusy(false);
        return;
      }
      const res = await signUp(email.trim(), password, displayName.trim(), avatar);
      if (res.error) {
        setError(res.error);
      } else {
        setInfo("¡Cuenta creada! Si Supabase pide confirmar email, revisá tu correo (o desactivá Confirm Email en Supabase Auth).");
      }
    }
    setBusy(false);
  };

  return (
    <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 space-y-4">
      <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-950">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            mode === "login"
              ? "bg-emerald-600 text-white"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <LogIn className="w-4 h-4" /> Iniciar sesión
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError(null);
          }}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            mode === "register"
              ? "bg-emerald-600 text-white"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <UserPlus className="w-4 h-4" /> Crear cuenta
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {mode === "register" && (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Tu nombre o apodo
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ej: Papá, Santi, Mateo..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Elegí tu avatar
              </label>
              <div className="grid grid-cols-8 gap-1.5">
                {AVATARS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setAvatar(em)}
                    className={`aspect-square rounded-xl text-xl flex items-center justify-center border transition ${
                      avatar === em
                        ? "bg-emerald-500/20 border-emerald-400 scale-105"
                        : "bg-slate-950 border-slate-800"
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@email.com"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">Contraseña</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        {error && (
          <p className="text-xs font-semibold text-rose-300 bg-rose-950/70 border border-rose-500/40 rounded-xl px-3 py-2">
            {error}
          </p>
        )}
        {info && (
          <p className="text-xs font-semibold text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 rounded-xl px-3 py-2">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm transition"
        >
          {busy
            ? "Procesando..."
            : mode === "login"
            ? "Entrar a jugar"
            : "Crear mi cuenta familiar"}
        </button>
      </form>
    </div>
  );
}
