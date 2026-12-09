import { appendEfrisQrRaster } from "./efrisQrPng";
import { effectiveReceiptCols, padReceiptColumns } from "./formatters";
import type { ReceiptDocument, ReceiptDocumentNode } from "./types";

type EscPosTextStyle = {
  align?: "left" | "center" | "right";
  bold?: boolean;
  double?: boolean;
};

const PRINTER_CHAR_MAP: Record<string, string> = {
  "‐": "-",
  "‑": "-",
  "‒": "-",
  "–": "-",
  "—": "-",
  "―": "-",
  "−": "-",
  "‘": "'",
  "’": "'",
  "‚": "'",
  "′": "'",
  "“": '"',
  "”": '"',
  "„": '"',
  "″": '"',
  "…": "...",
  "•": "*",
  "·": ".",
  " ": " ",
  " ": " ",
  " ": " ",
  " ": " ",
  "×": "x",
  "€": "EUR",
  "£": "GBP",
};

/**
 * Thermal printers print one byte per character from their own code page.
 * UTF-8 bytes of a dash or accent come out as junk (a PT-210 printed "—" as
 * a black block and "ö") and push the line past the paper width, so keep
 * receipt text plain ASCII.
 */
export function toPrinterText(text: string): string {
  let out = "";
  let source = String(text);
  try {
    source = source.normalize("NFKD");
  } catch {
    // engine without Unicode normalization: accented letters become "?"
  }
  for (const char of source) {
    const code = char.charCodeAt(0);
    if (code === 0x0a || (code >= 0x20 && code < 0x7f)) {
      out += char;
    } else if (code >= 0x0300 && code <= 0x036f) {
      // combining accent left by NFKD: drop it, keep the base letter
    } else if (PRINTER_CHAR_MAP[char] != null) {
      out += PRINTER_CHAR_MAP[char];
    } else if (code < 0x20) {
      // other control characters would act as printer commands
    } else {
      out += "?";
    }
  }
  return out;
}

function encodeEscPosText(text: string): number[] {
  return Array.from(toPrinterText(text)).map((char) => char.charCodeAt(0) & 0x7f);
}

function appendEscPosInit(bytes: number[]): void {
  bytes.push(0x1b, 0x40);
}

function appendEscPosText(
  bytes: number[],
  text: string,
  style: EscPosTextStyle = {},
): void {
  if (style.align === "center") {
    bytes.push(0x1b, 0x61, 1);
  } else if (style.align === "right") {
    bytes.push(0x1b, 0x61, 2);
  } else {
    bytes.push(0x1b, 0x61, 0);
  }
  if (style.double) {
    bytes.push(0x1d, 0x21, 0x11);
  }
  if (style.bold) {
    bytes.push(0x1b, 0x45, 1);
  }
  bytes.push(...encodeEscPosText(String(text)), 0x0a);
  bytes.push(0x1b, 0x45, 0);
  bytes.push(0x1d, 0x21, 0x00);
  bytes.push(0x1b, 0x61, 0);
}

function appendNode(
  bytes: number[],
  node: ReceiptDocumentNode,
  cols: number,
  skipCut: boolean,
  skipBold: boolean,
): void {
  const style = node.style || {};
  const printStyle = skipBold
    ? { align: style.align, double: false, bold: false }
    : { ...style, bold: Boolean(style.bold) };
  switch (node.type) {
    case "text":
      appendEscPosText(bytes, node.text || "", printStyle);
      break;
    case "qr":
      appendEfrisQrRaster(bytes, node.text || "");
      break;
    case "row": {
      // Pad after converting, so the columns line up in printed characters.
      const line = padReceiptColumns(
        toPrinterText(node.left || ""),
        toPrinterText(node.right || ""),
        cols,
      );
      appendEscPosText(bytes, line, {
        bold: skipBold ? false : style.bold,
      });
      break;
    }
    case "rule":
      appendEscPosText(bytes, "-".repeat(Math.min(cols, 32)));
      break;
    case "feed":
      for (let i = 0; i < Math.min(1, node.lines || 1); i++) {
        bytes.push(0x0a);
      }
      break;
    case "cut":
      if (!skipCut) {
        bytes.push(0x1d, 0x56, 0x00);
        break;
      }
      // Two lines clear the tear bar without a blank tail after the footer.
      for (let i = 0; i < 2; i++) {
        bytes.push(0x0a);
      }
      break;
    default:
      break;
  }
}

/** ESC/POS bytes for Bluetooth raw print (logo printed separately). */
export function compileDocumentToEscPosBytes(
  document: ReceiptDocument,
  skipImage = true,
  skipInit = false,
): number[] {
  const widthMm = document.paperProfile?.widthMm ?? 58;
  const cols = effectiveReceiptCols(
    document.paperProfile?.charsPerLine ?? 32,
    widthMm,
  );
  const skipCut = widthMm <= 58;
  const skipBold = widthMm <= 58;
  const bytes: number[] = [];
  if (!skipInit) {
    appendEscPosInit(bytes);
  }
  for (const node of document.nodes) {
    if (skipImage && node.type === "image") {
      continue;
    }
    appendNode(bytes, node, cols, skipCut, skipBold);
  }
  return bytes.map((b) => b & 0xff);
}

/** Minimal ESC/POS slip to verify printer connectivity (saves paper). */
export function buildShortTestEscPosBytes(deviceName?: string): number[] {
  const bytes: number[] = [];
  appendEscPosInit(bytes);
  appendEscPosText(bytes, "ZENTRO APP - TEST", {
    align: "center",
    bold: true,
    double: true,
  });
  appendEscPosText(bytes, "Printer test OK", { align: "center", bold: true });
  appendEscPosText(bytes, `Date: ${new Date().toLocaleString()}`, {
    align: "center",
  });
  if (deviceName) {
    appendEscPosText(bytes, `Device: ${deviceName}`, { align: "center" });
  }
  appendEscPosText(bytes, "-".repeat(32), { align: "center" });
  bytes.push(0x1d, 0x56, 0x00);
  return bytes.map((b) => b & 0xff);
}
