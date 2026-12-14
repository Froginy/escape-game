import type { Metadata } from "next";
import Game from "@/components/Game";

export const metadata: Metadata = {
  title: "Jouer · Escape Game",
};

export default function PlayPage() {
  return <Game />;
}
