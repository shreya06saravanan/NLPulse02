// Bundles the TypeScript app with esbuild and compiles Tailwind for the classes used in src/.
import * as esbuild from "esbuild";
import { createHash } from "node:crypto";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { compile } from "tailwindcss";

const require = createRequire(import.meta.url);
await rm("dist", { recursive: true, force: true });
await mkdir("dist/assets", { recursive: true });
await cp("public", "dist", { recursive: true });

await esbuild.build({
  entryPoints: ["src/main.tsx"], bundle: true, minify: true, format: "esm", target: "es2022",
  jsx: "automatic", outfile: "dist/assets/app.js", define: { "process.env.NODE_ENV": '"production"' },
});

const files = (await readdir("src", { recursive: true })).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"));
const candidates = new Set();
for (const file of files) {
  const text = await readFile(path.join("src", file), "utf8");
  for (const token of text.split(/[\s"'`{}<>;=]+/)) if (token) candidates.add(token);
}
const compiler = await compile(await readFile("src/styles.css", "utf8"), {
  loadStylesheet: async (id, base) => {
    const file = require.resolve(id === "tailwindcss" ? "tailwindcss/index.css" : id);
    return { path: file, base: path.dirname(file), content: await readFile(file, "utf8") };
  },
});
await writeFile("dist/assets/app.css", compiler.build([...candidates]));

// Version the service worker so a new build replaces cached files.
const hash = createHash("sha256").update(await readFile("dist/assets/app.js"))
  .update(await readFile("dist/assets/app.css")).digest("hex").slice(0, 10);
await writeFile("dist/sw.js", (await readFile("dist/sw.js", "utf8")).replace("__BUILD__", hash));
console.log("Built dist/", hash);
