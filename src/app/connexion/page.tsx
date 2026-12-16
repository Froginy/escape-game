import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AuthForm } from "@/components/account/AuthForm";

export const metadata: Metadata = {
  title: "Connexion · LAOBIE",
};

export default function SignInPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-greenhouse px-4 py-16">
      <h1 className="animate-rise-in text-center font-display text-4xl font-bold tracking-[0.04em] text-gold sm:text-5xl">
        Avant d'entrer à l'IUT…
      </h1>
      <AuthForm />
      <p className="max-w-md text-center text-[14px] text-cream/70">
        Votre e-mail n'est jamais affiché : seul le nom d'équipe apparaît au
        classement.{" "}
        <Link
          href="/mentions-legales"
          className="underline underline-offset-2 hover:text-gold"
        >
          Vos données
        </Link>
      </p>
      <Link
        href="/"
        aria-label="Retour à l'accueil"
        className="flex size-[60px] shrink-0 items-center justify-center rounded-full border-2 border-gold bg-panel hover:bg-moss"
      >
        <Image src="/ui/home.svg" alt="" width={26} height={26} />
      </Link>
    </main>
  );
}
