import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Mentions légales · LAOBIE",
};

/*
 * Legal notice (publisher, host, rights) and personal data notice. Keep the
 * data section in line with what the game really stores: Better Auth tables
 * (user, session, account, rateLimit) and game_run (src/server/runs.ts).
 */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="font-display text-2xl font-semibold text-gold">{title}</h2>
      {children}
    </section>
  );
}

export default function LegalPage() {
  return (
    <main className="flex flex-1 flex-col items-center gap-8 bg-greenhouse px-4 py-16">
      <h1 className="text-center font-display text-4xl font-bold tracking-[0.04em] text-gold sm:text-5xl">
        Mentions légales
      </h1>

      <article className="panel flex w-full max-w-3xl flex-col gap-8 px-7 py-8 text-[16.5px] leading-relaxed text-cream sm:px-10">
        <Section title="Éditeur">
          <p>
            LAOBIE est un projet étudiant, non commercial, réalisé à l'IUT de
            Lens et publié à titre non professionnel.
          </p>
          <p>
            Responsables de la publication : Laly Poteau et Liam Blancquart.
            <br />
            Contact : par le dépôt du projet,{" "}
            <a
              href="https://github.com/Froginy/escape-game"
              className="text-gold underline underline-offset-2 hover:text-cream"
            >
              github.com/Froginy/escape-game
            </a>
            .
          </p>
        </Section>

        <Section title="Hébergement">
          <p>
            Site : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723,
            États-Unis (vercel.com).
            <br />
            Base de données des comptes et des parties : Neon (neon.tech),
            serveurs situés à Francfort, dans l'Union européenne.
          </p>
        </Section>

        <Section title="Propriété intellectuelle">
          <p>
            Les photos à 360°, les photos de détail, la vidéo d'introduction, le
            logo et le code du jeu ont été réalisés par l'équipe LAOBIE. © 2026
            L'équipe LAOBIE, tous droits réservés.
          </p>
          <p>
            Les photos ont été prises à l'IUT de Lens. Les affiches, logos et
            marques visibles dans les lieux photographiés appartiennent à leurs
            auteurs.
          </p>
          <p>
            Réalisé avec Next.js, React, three.js et Photo Sphere Viewer
            (licence MIT) ; polices Cormorant Garamond et Lora (licence SIL Open
            Font). Les sons sont générés par le jeu lui-même.
          </p>
        </Section>

        <Section title="Données personnelles">
          <p>Un compte est nécessaire pour jouer. Le jeu conserve :</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-6">
            <li>
              votre adresse e-mail et votre nom d'équipe ; seul le nom d'équipe
              est affiché, au classement ;
            </li>
            <li>
              votre mot de passe, jamais en clair : seule une empreinte chiffrée
              est gardée ;
            </li>
            <li>
              pour chaque connexion, l'adresse IP et le navigateur utilisés,
              pour la sécurité du compte ; la connexion expire au bout de 30
              jours ;
            </li>
            <li>
              vos parties : heure de début et de fin, temps réalisé, indices
              demandés ;
            </li>
            <li>
              un compteur d'essais par adresse IP, pour limiter les tentatives
              de connexion.
            </li>
          </ul>
          <p>
            Ces données servent uniquement à faire fonctionner le jeu :
            chronométrer les parties, établir le classement, protéger les
            comptes. Elles ne sont ni vendues ni utilisées pour de la publicité,
            et le site ne fait aucune mesure d'audience. Elles sont gardées tant
            que le compte existe.
          </p>
          <p>
            Cookies : uniquement ceux nécessaires au jeu (votre connexion et la
            progression de la partie en cours). Aucun cookie publicitaire ni de
            suivi.
          </p>
          <p>
            Vous pouvez demander l'accès à vos données, leur correction ou la
            suppression de votre compte (et de vos parties avec lui) par le
            contact ci-dessus. Vous pouvez aussi adresser une réclamation à la
            CNIL (cnil.fr).
          </p>
        </Section>
      </article>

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
