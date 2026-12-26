import { readFile, writeFile, unlink, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const source = new URL("../index.html", import.meta.url);
const script = new URL("../dist/game.js", import.meta.url);
const style = new URL("../dist/game.css", import.meta.url);
const license = new URL("../src/assets/barlow-license.txt", import.meta.url);
const [html, javascript, css, fontLicense] = await Promise.all(
  [source, script, style, license].map((file) => readFile(file, "utf8")),
);
const entry = '<script type="module" src="/src/main.js"></script>';
if (!html.includes(entry) || !html.includes("</head>")) {
  throw new Error(
    "The HTML template is missing its application entry or head.",
  );
}

const licenseText = fontLicense
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;");
const inlineStyle = css.replace(/<\/style/gi, "<\\/style");
const inlineScript = javascript.replace(/<\/script/gi, "<\\/script");
const output = html
  .replace(
    "</head>",
    () =>
      `<style>${inlineStyle}</style>\n<template id="font-license"><pre>${licenseText}</pre></template>\n</head>`,
  )
  .replace(entry, () => `<script>${inlineScript}</script>`);

await copyFile(
  new URL("../.github/social-preview.png", import.meta.url),
  new URL("../dist/social-preview.png", import.meta.url),
);
await writeFile(new URL("../dist/index.html", import.meta.url), output, "utf8");
const worker = await readFile(
  new URL("../dist/sw.js", import.meta.url),
  "utf8",
);
const hash = createHash("sha256").update(output).update(worker);
for (const asset of [
  "manifest.webmanifest",
  "icon.svg",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "social-preview.png",
]) {
  hash
    .update(asset)
    .update(await readFile(new URL(`../dist/${asset}`, import.meta.url)));
}
if (!worker.includes("__BUILD_VERSION__")) {
  throw new Error("The service worker is missing its build version marker.");
}
await writeFile(
  new URL("../dist/sw.js", import.meta.url),
  worker.replaceAll("__BUILD_VERSION__", hash.digest("hex").slice(0, 16)),
  "utf8",
);
await Promise.all([unlink(script), unlink(style)]);
console.log("Standalone game written to dist/index.html.");
