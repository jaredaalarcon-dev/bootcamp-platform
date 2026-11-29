// scripts/preparar-cpanel.mjs  →  npm run build:cpanel
// Compila la web en modo "standalone" y arma la carpeta deploy-cpanel/ (y el
// archivo deploy-cpanel.zip) lista para subir a cPanel → Setup Node.js App.
//
//   deploy-cpanel/
//     app.js            ← archivo de inicio que se pone en cPanel
//     servidor/         ← la web compilada con sus propias librerías
//     LEEME-CPANEL.txt
//
// ¿Por qué "servidor/"? Muchos cPanel (CloudLinux) no permiten una carpeta
// node_modules en la raíz de la aplicación: ahí ponen la suya. Así las dos no
// chocan y funciona en cualquier cPanel. No hace falta "Run NPM Install".
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const raiz = process.cwd();
const standalone = join(raiz, ".next", "standalone");
const destino = join(raiz, "deploy-cpanel");
const zip = join(raiz, "deploy-cpanel.zip");

// Las direcciones quedan grabadas al compilar: se revisan antes de empezar.
function leerEnv(archivo) {
  const ruta = join(raiz, archivo);
  if (!existsSync(ruta)) return {};
  const vars = {};
  for (const linea of readFileSync(ruta, "utf8").split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) vars[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return vars;
}
const env = { ...leerEnv(".env"), ...leerEnv(".env.local"), ...leerEnv(".env.production"), ...leerEnv(".env.production.local"), ...process.env };
const api = env.NEXT_PUBLIC_API_URL || "";
const sitio = env.NEXT_PUBLIC_SITE_URL || "";
const malas = [];
if (!/^https:\/\//.test(api) || /localhost|127\.0\.0\.1/.test(api)) malas.push(`NEXT_PUBLIC_API_URL = "${api || "(vacía)"}"  → debe ser https://api.tudominio.com/v1`);
else if (!/\/v1\/?$/.test(api)) malas.push(`NEXT_PUBLIC_API_URL = "${api}"  → debe terminar en /v1`);
if (!/^https:\/\//.test(sitio) || /localhost|127\.0\.0\.1/.test(sitio)) malas.push(`NEXT_PUBLIC_SITE_URL = "${sitio || "(vacía)"}"  → debe ser https://bootcamp.tudominio.com`);
if (malas.length && !process.argv.includes("--sin-revisar")) {
  console.error("\n✖ Antes de compilar para cPanel, revisa el archivo .env.production.local:\n");
  for (const m of malas) console.error("   • " + m);
  console.error("\n  (Créalo en bootcamp-frontend/ con esas dos líneas. Guía: docs/CPANEL.md)\n");
  process.exit(1);
}
console.log(`\n▸ Backend: ${api}\n▸ Sitio:   ${sitio}\n`);

// 1. Compilar en modo standalone (funciona igual en Windows, Mac y Linux)
if (process.argv.includes("--compilar")) {
  rmSync(standalone, { recursive: true, force: true });
  const r = spawnSync("npx", ["next", "build"], {
    stdio: "inherit",
    shell: true,
    env: { ...process.env, BUILD_STANDALONE: "1", NEXT_TELEMETRY_DISABLED: "1" },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

if (!existsSync(join(standalone, "server.js"))) {
  console.error("✖ No se generó .next/standalone/server.js. Revisa los errores de compilación de arriba.");
  process.exit(1);
}

// 2. Armar la carpeta
rmSync(destino, { recursive: true, force: true });
rmSync(zip, { force: true });
const servidor = join(destino, "servidor");
cpSync(standalone, servidor, { recursive: true });
cpSync(join(raiz, ".next", "static"), join(servidor, ".next", "static"), { recursive: true });
if (existsSync(join(raiz, "public"))) cpSync(join(raiz, "public"), join(servidor, "public"), { recursive: true });
// "sharp" (optimizador de imágenes) no se usa y es nativo: compilado en Windows
// no funcionaría en el Linux de cPanel. Se quita (son ~45 MB menos).
for (const m of ["sharp", "@img", "@emnapi"]) rmSync(join(servidor, "node_modules", m), { recursive: true, force: true });
// Nunca subir claves: el standalone puede copiar archivos .env
for (const f of [".env", ".env.local", ".env.production", ".env.production.local", ".env.development.local"]) {
  rmSync(join(servidor, f), { force: true });
}

writeFileSync(
  join(destino, "app.js"),
  `// Archivo de inicio para cPanel → Setup Node.js App → Application startup file: app.js
// La web compilada está en la carpeta servidor/ (con sus propias librerías).
process.env.NODE_ENV = "production";
process.env.NEXT_TELEMETRY_DISABLED = "1";
// En cPanel la variable HOSTNAME trae el nombre del servidor: Next.js debe escuchar en todas.
process.env.HOSTNAME = "0.0.0.0";
require("./servidor/server.js");
`,
);

writeFileSync(
  join(destino, "LEEME-CPANEL.txt"),
  [
    "WEB (frontend) de SIJB Bootcamp lista para cPanel → Setup Node.js App",
    "",
    `Compilada para:  backend ${api}`,
    `                 sitio   ${sitio}`,
    "",
    "1. En cPanel → Setup Node.js App → Create Application:",
    "     Node.js version ............ 20 o superior (la más alta que haya)",
    "     Application mode ........... Production",
    "     Application root ........... sijb-web",
    "     Application URL ............ bootcamp.tudominio.com",
    "     Application startup file ... app.js",
    "   → Create. Luego pulsa STOP APP.",
    "2. Administrador de archivos → carpeta sijb-web → sube deploy-cpanel.zip →",
    "   clic derecho → Extract. Debe quedar: sijb-web/app.js y sijb-web/servidor/",
    "3. Vuelve a Setup Node.js App → START APP (o Restart).",
    "",
    "NO pulses \"Run NPM Install\": las librerías ya van dentro de servidor/.",
    "Si cambian las direcciones, vuelve a ejecutar npm run build:cpanel en tu PC.",
    "Guía completa: docs/CPANEL.md",
  ].join("\n"),
);

// 3. Comprimir (cPanel sube un .zip y lo descomprime con "Extract")
const enWindows = process.platform === "win32";
const r = enWindows
  ? spawnSync("tar", ["-a", "-c", "-f", zip, "-C", destino, "."], { stdio: "inherit" })
  : spawnSync("zip", ["-qry", zip, "."], { cwd: destino, stdio: "inherit" });
if (r.status === 0 && existsSync(zip)) {
  console.log("\n✔ Listo: deploy-cpanel.zip (súbelo a cPanel y descomprímelo). Instrucciones en deploy-cpanel/LEEME-CPANEL.txt\n");
} else {
  console.log("\n✔ Listo: carpeta deploy-cpanel/. No se pudo crear el .zip: comprímela tú (el CONTENIDO de la carpeta). Ver LEEME-CPANEL.txt\n");
}
