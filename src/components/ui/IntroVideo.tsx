"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { photoUrl, videoUrls } from "@/game/assets";

/**
 * Opening cinematic of a new run (the player wakes up in the amphitheatre),
 * full screen, before the game: no controls, it cannot be skipped. The
 * amphitheatre loads behind it. Browsers refuse to start a video with sound
 * without a click on this page: then a "Commencer" button asks for one.
 * If the video cannot play at all, the game starts anyway.
 */
export function IntroVideo({ onDone }: { onDone: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [urls] = useState(() => videoUrls("intro"));
  const [blocked, setBlocked] = useState(false);
  const [ending, setEnding] = useState(false);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    setEnding(true);
    // Fade to the amphitheatre.
    setTimeout(onDone, 900);
  };

  useEffect(() => {
    video.current?.play().catch(() => setBlocked(true));
  }, []);

  const start = () => {
    setBlocked(false);
    video.current?.play().catch(finish);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cinématique d'introduction"
      className={`fixed inset-0 z-[60] bg-night/85 backdrop-blur-md transition-opacity duration-[900ms] ${
        ending ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* biome-ignore lint/a11y/useMediaCaption: no subtitles provided for the cinematic yet */}
      <video
        ref={video}
        src={urls.src}
        poster={urls.poster}
        playsInline
        preload="auto"
        disablePictureInPicture
        controls={false}
        onEnded={finish}
        onError={finish}
        className="size-full object-contain"
      />
      {blocked && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-8 bg-night/80 backdrop-blur-sm">
          <Image
            src={photoUrl("logo")}
            alt="LAOBIE"
            width={220}
            height={220}
            unoptimized
            className="animate-pop-in"
          />
          <button
            type="button"
            onClick={start}
            className="cursor-pointer rounded-2xl bg-gold px-8 py-4 font-display text-xl font-bold tracking-[0.08em] text-night hover:bg-cream"
          >
            COMMENCER
          </button>
        </div>
      )}
    </div>
  );
}
