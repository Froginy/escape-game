"use client";

import { type FormEvent, useState } from "react";
import { authClient } from "./auth-client";

type Mode = "sign-in" | "sign-up";

// Must match MAX_NAME_LENGTH (src/server/auth-options.ts), checked again there.
const MAX_NAME_LENGTH = 24;

const ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "E-mail ou mot de passe incorrect.",
  USER_ALREADY_EXISTS: "Un compte existe déjà avec cet e-mail.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "Un compte existe déjà avec cet e-mail.",
  INVALID_EMAIL: "Cette adresse e-mail n'est pas valide.",
  PASSWORD_TOO_SHORT: "Mot de passe trop court : 8 caractères au moins.",
  PASSWORD_TOO_LONG: "Mot de passe trop long.",
};

function errorText(error: { code?: string; message?: string; status: number }) {
  if (error.status === 429) {
    return "Trop d'essais d'affilée. Patientez quelques secondes.";
  }
  if (error.code && ERRORS[error.code]) return ERRORS[error.code];
  // Our own checks (team name) answer in French already.
  if (error.status === 400 && error.message) return error.message;
  return "Le serveur ne répond pas comme prévu. Réessayez.";
}

const FIELD =
  "w-full rounded-xl border border-gold/50 bg-night/60 px-4 py-3 text-lg text-cream placeholder:text-sage/70 focus:border-gold focus:outline-none";

export function AuthForm() {
  const [mode, setMode] = useState<Mode>("sign-in");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setPending(true);
    setError(null);
    const { error } =
      mode === "sign-up"
        ? await authClient.signUp.email({
            email,
            password,
            name: String(form.get("name") ?? ""),
          })
        : await authClient.signIn.email({ email, password });
    if (error) {
      setError(errorText(error));
      setPending(false);
      return;
    }
    // Full load: the session cookie is now set, /play lets the player in.
    window.location.assign("/play");
  }

  const tab = (value: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => {
        setMode(value);
        setError(null);
      }}
      className={`flex-1 cursor-pointer rounded-xl px-4 py-2.5 font-display text-lg font-bold tracking-[0.06em] transition-colors ${
        mode === value ? "bg-gold text-night" : "text-cream/75 hover:text-cream"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="panel animate-rise-in flex w-full max-w-[460px] flex-col gap-6 px-6 py-8 sm:px-9">
      <div
        role="tablist"
        aria-label="Compte"
        className="flex gap-1 rounded-2xl border border-gold/40 p-1"
      >
        {tab("sign-in", "Se connecter")}
        {tab("sign-up", "Créer un compte")}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {mode === "sign-up" && (
          <label className="flex flex-col gap-1.5">
            <span className="font-display text-lg font-semibold">
              Nom d'équipe
            </span>
            <input
              name="name"
              required
              maxLength={MAX_NAME_LENGTH}
              autoComplete="nickname"
              placeholder="Les Évadés du 102"
              className={FIELD}
            />
            <span className="text-sm text-sage">Affiché au classement.</span>
          </label>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="font-display text-lg font-semibold">E-mail</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            className={FIELD}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-display text-lg font-semibold">
            Mot de passe
          </span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete={
              mode === "sign-up" ? "new-password" : "current-password"
            }
            className={FIELD}
          />
          {mode === "sign-up" && (
            <span className="text-sm text-sage">8 caractères au moins.</span>
          )}
        </label>
        {error && (
          <p role="alert" className="text-[#f0a08a]">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="mt-2 cursor-pointer rounded-2xl bg-gold px-6 py-3.5 font-display text-xl font-bold tracking-[0.08em] text-night shadow-[0_0_28px_rgb(207_174_104/0.45)] hover:bg-cream disabled:cursor-wait disabled:opacity-60"
        >
          {pending ? "…" : mode === "sign-up" ? "CRÉER ET JOUER" : "JOUER"}
        </button>
      </form>
      <p className="text-center text-sm text-cream/60">
        Votre e-mail n'est jamais affiché : seul le nom d'équipe apparaît au
        classement.
      </p>
    </div>
  );
}
