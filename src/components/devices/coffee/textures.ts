import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { type Drink, LEFT_DRINKS, RIGHT_DRINKS } from "./drinks";

/*
 * Printed and lit faces of the coffee machine, drawn on canvases: the
 * drinks panel, the LCD, the coffee-plant picture on top and the coffee
 * beans at the bottom. Sizes match the meshes of CoffeeMachine.tsx.
 */

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = width;
  element.height = height;
  const ctx = element.getContext("2d");
  return { element, ctx };
}

function texture(element: HTMLCanvasElement): CanvasTexture {
  const result = new CanvasTexture(element);
  result.colorSpace = SRGBColorSpace;
  result.anisotropy = 8;
  return result;
}

/** Seeded random, so the pictures are the same at every opening. */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Panel layout, shared with the 3D buttons (meters, machine frame). */
export const PANEL = {
  left: -0.25,
  right: 0.07,
  top: 1.4,
  bottom: 0.96,
  rows: 10,
  /** x of the two button columns */
  buttons: [-0.105, -0.055] as const,
};
export const ROW_H = (PANEL.top - PANEL.bottom) / PANEL.rows;
const PANEL_PX = 1600; // per meter

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  width: number,
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  return lines;
}

/** Back-lit drinks panel: a label per row, on each side of the buttons. */
export function panelTexture(): CanvasTexture {
  const w = Math.round((PANEL.right - PANEL.left) * PANEL_PX);
  const h = Math.round((PANEL.top - PANEL.bottom) * PANEL_PX);
  const { element, ctx } = canvas(w, h);
  if (ctx) {
    ctx.fillStyle = "#0c0d10";
    ctx.fillRect(0, 0, w, h);
    const toX = (x: number) => (x - PANEL.left) * PANEL_PX;
    const rowH = ROW_H * PANEL_PX;
    const label = (
      text: string,
      row: number,
      from: number,
      to: number,
      align: "left" | "right",
      sugar = false,
    ) => {
      const x0 = toX(from);
      const x1 = toX(to);
      const y = row * rowH;
      // Lit strip behind the label
      const glow = ctx.createLinearGradient(x0, 0, x1, 0);
      const strong = sugar ? "#1c2a3a" : "#2a2116";
      glow.addColorStop(align === "left" ? 0 : 1, strong);
      glow.addColorStop(align === "left" ? 1 : 0, "#121212");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.roundRect(x0, y + 5, x1 - x0, rowH - 10, 6);
      ctx.fill();
      ctx.fillStyle = sugar ? "#cfe6ff" : "#f4ead8";
      ctx.font = "600 21px system-ui, sans-serif";
      ctx.textBaseline = "middle";
      let lines = wrap(ctx, text, x1 - x0 - 26);
      let lineH = 23;
      if (lines.length > 2) {
        ctx.font = "600 17px system-ui, sans-serif";
        lines = wrap(ctx, text, x1 - x0 - 22);
        lineH = 18;
      }
      ctx.textAlign = align;
      const tx = align === "left" ? x0 + 12 : x1 - 12;
      lines.forEach((line, i) => {
        const offset = (i - (lines.length - 1) / 2) * lineH;
        ctx.fillText(line, tx, y + rowH / 2 + offset);
      });
    };
    const leftEnd = PANEL.buttons[0] - 0.02;
    const rightStart = PANEL.buttons[1] + 0.02;
    label("–  sucre", 0, PANEL.left + 0.004, leftEnd, "right", true);
    label("sucre  +", 0, rightStart, PANEL.right - 0.004, "left", true);
    const rows = (drinks: Drink[], side: "left" | "right") =>
      drinks.forEach((drink, i) => {
        if (side === "left")
          label(drink.name, i + 1, PANEL.left + 0.004, leftEnd, "right");
        else label(drink.name, i + 1, rightStart, PANEL.right - 0.004, "left");
      });
    rows(LEFT_DRINKS, "left");
    rows(RIGHT_DRINKS, "right");
  }
  return texture(element);
}

export type LcdState = { lines: [string, string]; sugar: number };

/** The LCD of the payment strip: two lines, the sugar level under them. */
export function createLcd() {
  const { element, ctx } = canvas(360, 150);
  const result = texture(element);
  const draw = ({ lines, sugar }: LcdState) => {
    if (!ctx) return;
    const gradient = ctx.createLinearGradient(0, 0, 0, 150);
    gradient.addColorStop(0, "#7fc2e6");
    gradient.addColorStop(1, "#5aa6d4");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 360, 150);
    ctx.fillStyle = "#0d2233";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 30px ui-monospace, monospace";
    ctx.fillText(lines[0], 180, 34);
    ctx.font = "700 26px ui-monospace, monospace";
    ctx.fillText(lines[1], 180, 74);
    ctx.font = "600 22px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText("Sucre -", 34, 118);
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(150 + i * 30, 118, 9, 0, Math.PI * 2);
      if (i < sugar) ctx.fill();
      else {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#0d2233";
        ctx.stroke();
      }
    }
    ctx.fillText("+", 300, 118);
    result.needsUpdate = true;
  };
  return { texture: result, draw };
}

/** Lit picture on top: coffee leaves and ripe cherries. */
export function plantTexture(): CanvasTexture {
  const { element, ctx } = canvas(600, 480);
  if (ctx) {
    const rand = random(7);
    const back = ctx.createLinearGradient(0, 0, 0, 480);
    back.addColorStop(0, "#0f3a1c");
    back.addColorStop(1, "#1d5a27");
    ctx.fillStyle = back;
    ctx.fillRect(0, 0, 600, 480);
    for (let i = 0; i < 70; i++) {
      const x = rand() * 600;
      const y = rand() * 480;
      const angle = rand() * Math.PI * 2;
      const length = 50 + rand() * 70;
      const shade = 90 + Math.round(rand() * 90);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = `rgb(${Math.round(shade * 0.35)}, ${shade}, ${Math.round(shade * 0.3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, length, length * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(10, 40, 12, 0.6)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-length, 0);
      ctx.lineTo(length, 0);
      ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < 12; i++) {
      const cx = 60 + rand() * 480;
      const cy = 60 + rand() * 360;
      for (let j = 0; j < 5; j++) {
        const r = 9 + rand() * 4;
        ctx.fillStyle = rand() > 0.3 ? "#c8202c" : "#e8752a";
        ctx.beginPath();
        ctx.arc(cx + (rand() - 0.5) * 36, cy + (rand() - 0.5) * 24, r, 0, 7);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
        ctx.beginPath();
        ctx.arc(cx + (rand() - 0.5) * 36, cy + (rand() - 0.5) * 24, 3, 0, 7);
        ctx.fill();
      }
    }
    ctx.fillStyle = "rgba(255, 248, 230, 0.92)";
    ctx.font = "italic 700 46px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("Pause café", 300, 440);
  }
  return texture(element);
}

/** Lit picture at the bottom: roasted beans. */
export function beansTexture(): CanvasTexture {
  const { element, ctx } = canvas(600, 420);
  if (ctx) {
    const rand = random(11);
    ctx.fillStyle = "#24140b";
    ctx.fillRect(0, 0, 600, 420);
    for (let i = 0; i < 260; i++) {
      const x = rand() * 600;
      const y = rand() * 420;
      const tone = 60 + Math.round(rand() * 60);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = `rgb(${tone}, ${Math.round(tone * 0.55)}, ${Math.round(tone * 0.3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(20, 8, 2, 0.8)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.quadraticCurveTo(0, 6, 18, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  return texture(element);
}

/* ---- Materials of the machine and the cup ---------------------------- */

const shared = new Map<string, CanvasTexture>();
function cached(key: string, make: () => CanvasTexture): CanvasTexture {
  let result = shared.get(key);
  if (!result) {
    result = make();
    shared.set(key, result);
  }
  return result;
}

/** Disposes the textures shared by the machine (when it is closed). */
export function disposeSharedTextures() {
  for (const t of shared.values()) t.dispose();
  shared.clear();
}

/** Grain of a powder-coated panel: fine grey noise (bump and roughness). */
export function powderTexture(): CanvasTexture {
  return cached("powder", () => {
    const { element, ctx } = canvas(256, 256);
    if (ctx) {
      const image = ctx.createImageData(256, 256);
      const rand = random(3);
      for (let i = 0; i < image.data.length; i += 4) {
        const v = 110 + rand() * 60;
        image.data[i] = v;
        image.data[i + 1] = v;
        image.data[i + 2] = v;
        image.data[i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
    }
    const result = new CanvasTexture(element);
    result.wrapS = result.wrapT = RepeatWrapping;
    result.repeat.set(6, 6);
    return result;
  });
}

/** Brushed metal: thin horizontal streaks (color and roughness). */
export function brushedTexture(): CanvasTexture {
  return cached("brushed", () => {
    const { element, ctx } = canvas(512, 512);
    if (ctx) {
      const rand = random(5);
      ctx.fillStyle = "#b4b7bd";
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 1400; i++) {
        const y = rand() * 512;
        const shade = 150 + Math.round(rand() * 80);
        ctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade + 6}, ${0.25 + rand() * 0.35})`;
        ctx.lineWidth = 0.6 + rand();
        const x = rand() * 512;
        ctx.beginPath();
        ctx.moveTo(x - 80 - rand() * 200, y);
        ctx.lineTo(x + 80 + rand() * 200, y);
        ctx.stroke();
      }
    }
    const result = texture(element);
    result.wrapS = result.wrapT = RepeatWrapping;
    return result;
  });
}

/**
 * Paper cup: cream paper, a printed brown band with beans and the name of
 * the break, a thin rim line. Mapped by the lathe: u around, v up.
 */
export function cupTexture(): CanvasTexture {
  return cached("cup", () => {
    const { element, ctx } = canvas(1024, 256);
    if (ctx) {
      const rand = random(9);
      ctx.fillStyle = "#efe8db";
      ctx.fillRect(0, 0, 1024, 256);
      // Paper fibres
      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = `rgba(150, 130, 100, ${rand() * 0.08})`;
        ctx.fillRect(rand() * 1024, rand() * 256, 1 + rand() * 3, 1);
      }
      ctx.fillStyle = "#6b3f22";
      ctx.fillRect(0, 96, 1024, 64);
      ctx.fillStyle = "#c9a46a";
      ctx.fillRect(0, 92, 1024, 4);
      ctx.fillRect(0, 160, 1024, 4);
      ctx.font = "italic 700 34px Georgia, serif";
      ctx.textBaseline = "middle";
      for (let k = 0; k < 3; k++) {
        const x = 40 + k * 341;
        ctx.fillStyle = "#f3e7cf";
        ctx.fillText("Pause café", x, 129);
        ctx.fillStyle = "#3a2112";
        ctx.beginPath();
        ctx.ellipse(x + 230, 129, 14, 10, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#c9a46a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 220, 135);
        ctx.quadraticCurveTo(x + 230, 128, x + 240, 123);
        ctx.stroke();
      }
      // Rolled rim, at the top (v = 1 is the canvas's first row).
      ctx.fillStyle = "#d8cfbf";
      ctx.fillRect(0, 0, 1024, 8);
    }
    return texture(element);
  });
}

/**
 * Surface of a drink seen from above: crema or milk foam with bubbles and a
 * swirl, or a plain liquid (tea, soup, cocoa) with a soft sheen.
 */
export function drinkTexture(drink: Drink): CanvasTexture {
  return cached(`drink:${drink.id}`, () => {
    const { element, ctx } = canvas(256, 256);
    if (ctx) {
      const rand = random(drink.id.length * 97 + 13);
      const top = drink.foam ?? drink.color;
      const edge = drink.color;
      const radial = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
      radial.addColorStop(0, top);
      radial.addColorStop(drink.foam ? 0.72 : 0.4, top);
      radial.addColorStop(1, edge);
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, 256, 256);
      if (drink.foam) {
        // Swirl of the pour, then bubbles
        ctx.strokeStyle = `${drink.color}38`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 5; a += 0.1) {
          const r = 8 + a * 6;
          const x = 128 + Math.cos(a) * r;
          const y = 128 + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        for (let i = 0; i < 160; i++) {
          const angle = rand() * Math.PI * 2;
          const r = Math.sqrt(rand()) * 118;
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.15 + rand() * 0.3})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(
            128 + Math.cos(angle) * r,
            128 + Math.sin(angle) * r,
            1 + rand() * 3.5,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }
      } else {
        // Sheen of a plain liquid
        const sheen = ctx.createRadialGradient(95, 90, 4, 95, 90, 70);
        sheen.addColorStop(0, "rgba(255, 255, 255, 0.22)");
        sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 25; i++) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
          const angle = rand() * Math.PI * 2;
          const r = 100 + rand() * 22;
          ctx.beginPath();
          ctx.arc(
            128 + Math.cos(angle) * r,
            128 + Math.sin(angle) * r,
            1.5 + rand() * 2,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    }
    return texture(element);
  });
}
