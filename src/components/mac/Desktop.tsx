"use client";

/*
 * The laptop's desktop, in plain HTML at a fixed logical size (SCREEN_W ×
 * SCREEN_H), laid onto the 3D display by MacWindow. Menu bar around the
 * notch, wallpaper, desktop icons, dock, and windows the player can move,
 * bring forward and close. Apps are given by the host: reusable for other
 * puzzles (an app = a name, an icon, a window size and its content).
 */
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AppleLogo,
  BatteryIcon,
  FolderIcon,
  NotesIcon,
  TextFileIcon,
  TrashIcon,
  WifiIcon,
} from "./icons";

export const SCREEN_W = 1280;
export const SCREEN_H = 832;
const MENU_H = 32;
const NOTCH_W = 190;

export type Note = { id: string; title: string; body: ReactNode };
export type DesktopApi = { openNote: (note: Note) => void };
export type DesktopApp = {
  id: string;
  name: string;
  Icon: (props: { size?: number }) => ReactNode;
  window: { width: number; height: number };
  render: (desktop: DesktopApi) => ReactNode;
};

type Win = { x: number; y: number; w: number; h: number };

export function Desktop({
  apps,
  scale,
}: {
  apps: DesktopApp[];
  /** Current CSS px per logical px, to convert pointer moves when dragging. */
  scale: RefObject<number>;
}) {
  const [notes, setNotes] = useState<Note[]>([]);
  // Window id: app id, or "note:<id>". Order = back to front.
  const [order, setOrder] = useState<string[]>([]);
  const [launched, setLaunched] = useState<string[]>([]);
  const [geometry, setGeometry] = useState<Record<string, Win>>({});

  const focus = useCallback((id: string) => {
    setOrder((o) => [...o.filter((w) => w !== id), id]);
  }, []);
  const close = useCallback((id: string) => {
    setOrder((o) => o.filter((w) => w !== id));
  }, []);

  const openApp = useCallback(
    (app: DesktopApp) => {
      setLaunched((l) => (l.includes(app.id) ? l : [...l, app.id]));
      setGeometry((g) =>
        g[app.id]
          ? g
          : {
              ...g,
              [app.id]: {
                w: app.window.width,
                h: app.window.height,
                x: Math.round((SCREEN_W - app.window.width) / 2),
                y: Math.round(
                  MENU_H + (SCREEN_H - MENU_H - 90 - app.window.height) / 2,
                ),
              },
            },
      );
      focus(app.id);
    },
    [focus],
  );

  const api = useRef<DesktopApi>({
    openNote: (note) => {
      setNotes((n) => [...n.filter((x) => x.id !== note.id), note]);
      const id = `note:${note.id}`;
      setGeometry((g) => ({
        ...g,
        [id]: g[id] ?? { w: 380, h: 250, x: SCREEN_W - 380 - 70, y: 400 },
      }));
      setOrder((o) => [...o.filter((w) => w !== id), id]);
    },
  });

  const move = useCallback((id: string, dx: number, dy: number) => {
    setGeometry((g) => {
      const win = g[id];
      if (!win) return g;
      return {
        ...g,
        [id]: {
          ...win,
          x: Math.min(SCREEN_W - 80, Math.max(80 - win.w, win.x + dx)),
          y: Math.min(SCREEN_H - 60, Math.max(MENU_H, win.y + dy)),
        },
      };
    });
  }, []);

  const front = order.at(-1);
  const frontApp = apps.find((a) => a.id === front);
  const activeName = frontApp?.name ?? (front ? "Notes" : "Finder");

  return (
    <div
      className="relative overflow-hidden select-none"
      style={{
        width: SCREEN_W,
        height: SCREEN_H,
        fontFamily:
          'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
        background: WALLPAPER,
        color: "#fff",
      }}
    >
      <MenuBar activeName={activeName} />

      {/* Desktop icons, top right. */}
      <div className="absolute top-12 right-5 flex flex-col items-center gap-5">
        {apps.map((app) => (
          <DesktopIcon
            key={app.id}
            label={app.name}
            onOpen={() => openApp(app)}
          >
            <app.Icon size={60} />
          </DesktopIcon>
        ))}
        {notes.map((note) => (
          <DesktopIcon
            key={note.id}
            label={note.title}
            onOpen={() => api.current.openNote(note)}
          >
            <TextFileIcon size={60} />
          </DesktopIcon>
        ))}
      </div>

      {/* Windows, back to front. All stay mounted: an app keeps its state. */}
      {apps
        .filter((app) => launched.includes(app.id))
        .map((app) => (
          <Window
            key={app.id}
            title={app.name}
            win={geometry[app.id]}
            open={order.includes(app.id)}
            z={order.indexOf(app.id)}
            focused={front === app.id}
            scale={scale}
            onFocus={() => focus(app.id)}
            onClose={() => close(app.id)}
            onMove={(dx, dy) => move(app.id, dx, dy)}
          >
            {app.render(api.current)}
          </Window>
        ))}
      {notes.map((note) => {
        const id = `note:${note.id}`;
        return (
          <Window
            key={id}
            title={note.title}
            win={geometry[id]}
            open={order.includes(id)}
            z={order.indexOf(id)}
            focused={front === id}
            scale={scale}
            light
            onFocus={() => focus(id)}
            onClose={() => close(id)}
            onMove={(dx, dy) => move(id, dx, dy)}
          >
            {note.body}
          </Window>
        );
      })}

      <Dock
        items={[
          { id: "finder", name: "Fichiers", Icon: FolderIcon },
          ...apps.map((app) => ({
            id: app.id,
            name: app.name,
            Icon: app.Icon,
            running: launched.includes(app.id),
            onClick: () => openApp(app),
          })),
          {
            id: "notes",
            name: "Notes",
            Icon: NotesIcon,
            running: notes.length > 0,
            onClick: () => {
              const last = notes.at(-1);
              if (last) api.current.openNote(last);
            },
          },
        ]}
        trailing={{ id: "trash", name: "Corbeille", Icon: TrashIcon }}
      />
    </div>
  );
}

/* Night sky over leaves: original, in the game's colors. */
const WALLPAPER = [
  "radial-gradient(ellipse 60% 50% at 18% 88%, rgb(46 120 84 / 0.85), transparent 70%)",
  "radial-gradient(ellipse 55% 45% at 82% 18%, rgb(64 88 160 / 0.75), transparent 70%)",
  "radial-gradient(ellipse 40% 35% at 62% 70%, rgb(207 174 104 / 0.35), transparent 70%)",
  "radial-gradient(ellipse 50% 60% at 40% 30%, rgb(24 60 92 / 0.9), transparent 75%)",
  "linear-gradient(160deg, #0d1a2b 0%, #10283a 45%, #0c2a22 100%)",
].join(", ");

function MenuBar({ activeName }: { activeName: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(id);
  }, []);
  const date = now.toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const time = now.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div
      className="absolute inset-x-0 top-0 flex items-center justify-between px-5 text-[14px]"
      style={{
        height: MENU_H,
        background: "rgb(16 22 34 / 0.42)",
        backdropFilter: "blur(24px) saturate(1.4)",
      }}
    >
      <div className="flex items-center gap-5">
        <AppleLogo size={15} />
        <b className="font-semibold">{activeName}</b>
        {["Fichier", "Édition", "Présentation", "Fenêtre", "Aide"].map((m) => (
          <span key={m} className="opacity-90">
            {m}
          </span>
        ))}
      </div>
      {/* The camera notch, in the middle of the menu bar. */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 rounded-b-[12px] bg-black"
        style={{ width: NOTCH_W, height: MENU_H }}
      />
      <div className="flex items-center gap-4">
        <WifiIcon />
        <BatteryIcon />
        <span>{date}</span>
        <span>{time}</span>
      </div>
    </div>
  );
}

function DesktopIcon({
  label,
  onOpen,
  children,
}: {
  label: string;
  onOpen: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      // A click opens it too: a double click is not obvious to everyone.
      onClick={onOpen}
      className="flex w-24 cursor-default flex-col items-center gap-1 rounded-lg p-1.5 hover:bg-white/10 focus-visible:bg-white/15 focus-visible:outline-none"
    >
      <span className="drop-shadow-[0_3px_6px_rgb(0_0_0/0.45)]">
        {children}
      </span>
      <span
        className="rounded px-1 text-[13px] leading-tight"
        style={{ textShadow: "0 1px 3px rgb(0 0 0 / 0.8)" }}
      >
        {label}
      </span>
    </button>
  );
}

function Window({
  title,
  win,
  open,
  z,
  focused,
  scale,
  light = false,
  onFocus,
  onClose,
  onMove,
  children,
}: {
  title: string;
  win: Win | undefined;
  open: boolean;
  z: number;
  focused: boolean;
  scale: RefObject<number>;
  light?: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMove: (dx: number, dy: number) => void;
  children: ReactNode;
}) {
  const drag = useRef<{ x: number; y: number } | null>(null);
  if (!win) return null;
  return (
    <section
      aria-label={title}
      hidden={!open}
      onPointerDownCapture={onFocus}
      className="mac-window absolute flex flex-col overflow-hidden rounded-[12px]"
      style={{
        left: win.x,
        top: win.y,
        width: win.w,
        height: win.h,
        zIndex: 10 + z,
        background: light ? "#fbfaf6" : "#0b1d16",
        color: light ? "#1d1d1f" : undefined,
        boxShadow: focused
          ? "0 28px 70px rgb(0 0 0 / 0.55), 0 0 0 1px rgb(255 255 255 / 0.12)"
          : "0 14px 40px rgb(0 0 0 / 0.4), 0 0 0 1px rgb(255 255 255 / 0.08)",
      }}
    >
      <div
        className="relative flex h-9 shrink-0 items-center px-3.5"
        style={{
          background: light ? "#ecebe6" : "#1a2a24",
          touchAction: "none",
        }}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const k = scale.current || 1;
          onMove(
            (e.clientX - drag.current.x) / k,
            (e.clientY - drag.current.y) / k,
          );
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <div className="flex gap-2" style={{ opacity: focused ? 1 : 0.45 }}>
          <button
            type="button"
            aria-label="Fermer la fenêtre"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            className="size-3 rounded-full bg-[#ff5f57] ring-1 ring-black/20"
          />
          <span className="size-3 rounded-full bg-[#febc2e] ring-1 ring-black/20" />
          <span className="size-3 rounded-full bg-[#28c840] ring-1 ring-black/20" />
        </div>
        <span
          className="pointer-events-none absolute inset-x-0 text-center text-[13px] font-semibold"
          style={{ opacity: focused ? 0.9 : 0.5 }}
        >
          {title}
        </span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </section>
  );
}

type DockItem = {
  id: string;
  name: string;
  Icon: (props: { size?: number }) => ReactNode;
  running?: boolean;
  onClick?: () => void;
};

function Dock({ items, trailing }: { items: DockItem[]; trailing: DockItem }) {
  const button = (item: DockItem) => (
    <button
      key={item.id}
      type="button"
      title={item.name}
      aria-label={item.name}
      onClick={item.onClick}
      className="group relative flex cursor-default flex-col items-center px-1 pb-1.5"
    >
      <span className="block transition-transform duration-150 ease-out group-hover:-translate-y-2 group-hover:scale-[1.18] group-active:brightness-75">
        <item.Icon size={54} />
      </span>
      <span
        className="absolute bottom-0 size-1 rounded-full bg-white/80"
        style={{ opacity: item.running ? 1 : 0 }}
      />
    </button>
  );
  return (
    <div
      className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-end gap-1 rounded-[22px] px-2.5 pt-2"
      style={{
        background: "rgb(255 255 255 / 0.16)",
        backdropFilter: "blur(30px) saturate(1.6)",
        boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.22)",
        zIndex: 1000,
      }}
    >
      {items.map(button)}
      <span className="mx-1.5 mb-3 h-11 w-px self-center bg-white/30" />
      {button(trailing)}
    </div>
  );
}
