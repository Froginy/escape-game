"use client";

/*
 * Dev-only authoring helper, enabled with /play?edit=1.
 * Click anywhere in the panorama to get { yaw, pitch } in degrees (the unit of
 * scenes.ts) plus ready-to-paste marker and link snippets.
 */
import type { events, Viewer } from "@photo-sphere-viewer/core";
import { MarkersPlugin } from "@photo-sphere-viewer/markers-plugin";
import { useEffect, useState } from "react";
import { useGameStore } from "@/game/store";

const PICK_MARKER_ID = "__edit-pick";

type Angle = { yaw: number; pitch: number };

/** Radians (PSV, yaw in [0, 2π)) → degrees rounded to 0.1, yaw in (-180, 180]. */
function toConfigAngle(yaw: number, pitch: number): Angle {
  let y = (yaw * 180) / Math.PI;
  if (y > 180) y -= 360;
  return {
    yaw: Math.round(y * 10) / 10,
    pitch: Math.round(((pitch * 180) / Math.PI) * 10) / 10,
  };
}

function angleSnippet({ yaw, pitch }: Angle) {
  return `{ yaw: ${yaw}, pitch: ${pitch} }`;
}

function markerSnippet({ yaw, pitch }: Angle) {
  return `{
  id: "nouveau-marqueur",
  yaw: ${yaw},
  pitch: ${pitch},
  label: "À compléter",
  icon: "inspect",
  action: { type: "message", text: "À compléter" },
},`;
}

function linkSnippet({ yaw, pitch }: Angle) {
  return `{ to: "scene-id", yaw: ${yaw}, pitch: ${pitch} },`;
}

export default function EditModeOverlay({ viewer }: { viewer: Viewer }) {
  const sceneId = useGameStore((s) => s.sceneId);
  const [picked, setPicked] = useState<Angle | null>(null);
  const [view, setView] = useState<Angle>(() => {
    const p = viewer.getPosition();
    return toConfigAngle(p.yaw, p.pitch);
  });
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    const markers = viewer.getPlugin<MarkersPlugin>(MarkersPlugin);

    const onClick = ({ data }: events.ClickEvent) => {
      if (data.rightclick) return;
      const angle = toConfigAngle(data.yaw, data.pitch);
      setPicked(angle);
      const config = {
        id: PICK_MARKER_ID,
        position: { yaw: data.yaw, pitch: data.pitch },
        // PSV rejects an empty html string as "missing marker content"
        html: "<span></span>",
        className: "edit-pick",
        size: { width: 18, height: 18 },
        anchor: "center center",
      };
      try {
        markers.updateMarker(config);
      } catch {
        markers.addMarker(config);
      }
      navigator.clipboard
        ?.writeText(angleSnippet(angle))
        .then(() => setCopied("angle"))
        .catch(() => setCopied(null));
    };
    const onMove = ({ position }: events.PositionUpdatedEvent) => {
      setView(toConfigAngle(position.yaw, position.pitch));
    };

    viewer.addEventListener("click", onClick);
    viewer.addEventListener("position-updated", onMove);
    return () => {
      viewer.removeEventListener("click", onClick);
      viewer.removeEventListener("position-updated", onMove);
      try {
        markers.removeMarker(PICK_MARKER_ID);
      } catch {
        // already cleared by a node change
      }
    };
  }, [viewer]);

  const copy = (key: string, text: string) => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => setCopied(key))
      .catch(() => setCopied(null));
  };

  return (
    <div className="pointer-events-auto absolute left-3 top-14 z-10 w-80 rounded-lg bg-black/80 p-3 font-mono text-xs text-white shadow-lg">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-bold text-amber-300">MODE ÉDITION</span>
        <span className="text-white/60">{sceneId}</span>
      </div>
      <p className="text-white/70">Vue actuelle : {angleSnippet(view)}</p>
      {picked ? (
        <div className="mt-2 space-y-2">
          <p>
            Clic :{" "}
            <span className="text-amber-300">{angleSnippet(picked)}</span>
            {copied === "angle" && (
              <span className="ml-1 text-emerald-400">copié</span>
            )}
          </p>
          <Snippet
            label="Marqueur"
            text={markerSnippet(picked)}
            copied={copied === "marker"}
            onCopy={() => copy("marker", markerSnippet(picked))}
          />
          <Snippet
            label="Lien"
            text={linkSnippet(picked)}
            copied={copied === "link"}
            onCopy={() => copy("link", linkSnippet(picked))}
          />
        </div>
      ) : (
        <p className="mt-2 text-white/60">
          Clique dans le panorama pour relever une position.
        </p>
      )}
    </div>
  );
}

function Snippet(props: {
  label: string;
  text: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-white/60">{props.label}</span>
        <button
          type="button"
          onClick={props.onCopy}
          className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20"
        >
          {props.copied ? "Copié ✓" : "Copier"}
        </button>
      </div>
      <pre className="overflow-x-auto rounded bg-white/5 p-2">{props.text}</pre>
    </div>
  );
}
