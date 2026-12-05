// Copies the ZXing reader wasm into public/vendor so the scanner never loads code from a CDN.
import fs from "node:fs";
import path from "node:path";

const src = path.join("node_modules", "zxing-wasm", "dist", "reader", "zxing_reader.wasm");
const dest = path.join("public", "vendor", "zxing_reader.wasm");
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.copyFileSync(src, dest);
console.log(`copied ${src} -> ${dest}`);
