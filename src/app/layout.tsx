import type { Metadata } from "next";
import { Cormorant_Garamond, Lora } from "next/font/google";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LAOBIE",
  description:
    "LAOBIE, un escape game jouable dans le navigateur, en 360° et en 3D.",
  // The preview of a shared link (image: app/opengraph-image.jpg).
  openGraph: {
    title: "LAOBIE",
    description:
      "Un escape game à 360° dans l'IUT de Lens : fouillez les salles, trouvez les six chiffres du coffre et sortez.",
    siteName: "LAOBIE",
    locale: "fr_FR",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${cormorant.variable} ${lora.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
