import Link from "next/link";
import { signOut } from "@/app/actions/account";
import { currentPlayer } from "@/server/auth";

/** Who is playing, top right of the title screen. Reads the session. */
export async function AccountBar() {
  const player = await currentPlayer();
  return (
    <div className="animate-rise-in absolute right-4 top-4 flex items-center gap-3 rounded-2xl border border-gold/40 bg-glass px-4 py-2 text-cream/90 backdrop-blur-sm sm:right-8 sm:top-8">
      {player ? (
        <>
          <span className="max-w-[40vw] truncate">
            Équipe{" "}
            <strong className="font-display text-lg text-gold">
              {player.name}
            </strong>
          </span>
          <form action={signOut}>
            <button
              type="submit"
              className="cursor-pointer text-sm text-sage underline-offset-4 hover:text-cream hover:underline"
            >
              Se déconnecter
            </button>
          </form>
        </>
      ) : (
        <Link
          href="/connexion"
          className="font-display text-lg font-semibold text-gold hover:text-cream"
        >
          Se connecter pour jouer
        </Link>
      )}
    </div>
  );
}
