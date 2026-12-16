import Image from "next/image";
import { photoUrl } from "@/game/assets";

/**
 * The LAOBIE logo on a cream medallion with a gold rim: its dark green
 * letters would vanish on the game's dark green screens otherwise.
 */
export function GameLogo({
  size,
  priority = false,
  className = "",
}: {
  size: number;
  priority?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`block shrink-0 rounded-full border-2 border-gold bg-cream shadow-[0_0_48px_rgb(207_174_104/0.45)] ${className}`}
      style={{ width: size, height: size, padding: size * 0.05 }}
    >
      <Image
        src={photoUrl("logo")}
        alt="LAOBIE"
        width={size}
        height={size}
        priority={priority}
        unoptimized
        className="size-full"
      />
    </span>
  );
}
