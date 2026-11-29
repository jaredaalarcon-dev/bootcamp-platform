// scripts/preparar-cpanel.mjs  →  npm run build:cpanel
// Compila la API y arma la carpeta deploy-cpanel/ (y deploy-cpanel.zip) lista
// para subir a cPanel → Setup Node.js App.
//
//   deploy-cpanel/
//     app.js            ← archivo de inicio que se pone en cPanel
//     servidor/         ← dist/ + package.json + solo las librerías de producción
//     LEEME-CPANEL.txt
//
// Las librerías van dentro de servidor/ porque muchos cPanel (CloudLinux) no
// permiten una carpeta node_modules en la raíz de la aplicación. Así no hace
// falta "Run NPM Install" y se usan exactamente las versiones probadas.
// Las claves NO van en el paquete: se escriben en cPanel (Environment variables).
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const raiz = process.cwd();
const destino = join(raiz, "deploy-cpanel");
const servidor = join(destino, "servidor");
const zip = join(raiz, "deploy-cpanel.zip");
const correr = (cmd, args, cwd = raiz) => spawnSync(cmd, args, { cwd, stdio: "inherit", shell: true });

// 1. Compilar
console.log("\n▸ Compilando la API (npm run build)…\n");
if (correr("npm", ["run", "build"]).status !== 0) process.exit(1);
if (!existsSync(join(raiz, "dist", "main.js"))) {
  console.error("✖ No se generó dist/main.js. Revisa los errores de compilación de arriba.");
  process.exit(1);
}

// 2. Armar la carpeta
rmSync(destino, { recursive: true, force: true });
rmSync(zip, { force: true });
mkdirSync(servidor, { recursive: true });
cpSync(join(raiz, "dist"), join(servidor, "dist"), { recursive: true });
cpSync(join(raiz, "package.json"), join(servidor, "package.json"));
cpSync(join(raiz, "package-lock.json"), join(servidor, "package-lock.json"));

// 3. Solo librerías de producción (sin TypeScript, Jest ni herramientas de desarrollo)
console.log("\n▸ Instalando solo las librerías de producción…\n");
const r = correr("npm", ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], servidor);
if (r.status !== 0) {
  console.error("✖ No se pudieron instalar las librerías de producción.");
  process.exit(1);
}

writeFileSync(
  join(destino, "app.js"),
  `// Archivo de inicio para cPanel → Setup Node.js App → Application startup file: app.js
// La API compilada está en la carpeta servidor/ (con sus propias librerías).
process.env.NODE_ENV = process.env.NODE_ENV || "production";
require("./servidor/dist/main.js");
`,
);

writeFileSync(
  join(destino, "LEEME-CPANEL.txt"),
  [
    "API (backend) de SIJB Bootcamp lista para cPanel → Setup Node.js App",
    "",
    "1. En cPanel → Setup Node.js App → Create Application:",
    "     Node.js version ............ 20 o superior (la más alta que haya)",
    "     Application mode ........... Production",
    "     Application root ........... sijb-api",
    "     Application URL ............ api.tudominio.com",
    "     Application startup file ... app.js",
    "     Environment variables ...... las mismas que tienes en Render (ver docs/CPANEL.md)",
    "   → Create. Luego pulsa STOP APP.",
    "2. Administrador de archivos → carpeta sijb-api → sube deploy-cpanel.zip →",
    "   clic derecho → Extract. Debe quedar: sijb-api/app.js y sijb-api/servidor/",
    "3. Vuelve a Setup Node.js App → START APP (o Restart).",
    "4. Prueba https://api.tudominio.com/health → debe decir \"status\":\"ok\"",
    "",
    "NO pulses \"Run NPM Install\": las librerías ya van dentro de servidor/.",
    "Guía completa: docs/CPANEL.md",
  ].join("\n"),
);

// 4. Comprimir (cPanel sube un .zip y lo descomprime con "Extract")
const enWindows = process.platform === "win32";
const z = enWindows
  ? spawnSync("tar", ["-a", "-c", "-f", zip, "-C", destino, "."], { stdio: "inherit" })
  : spawnSync("zip", ["-qry", zip, "."], { cwd: destino, stdio: "inherit" });
if (z.status === 0 && existsSync(zip)) {
  console.log("\n✔ Listo: deploy-cpanel.zip (súbelo a cPanel y descomprímelo). Instrucciones en deploy-cpanel/LEEME-CPANEL.txt\n");
} else {
  console.log("\n✔ Listo: carpeta deploy-cpanel/. No se pudo crear el .zip: comprímela tú (el CONTENIDO de la carpeta). Ver LEEME-CPANEL.txt\n");
}
