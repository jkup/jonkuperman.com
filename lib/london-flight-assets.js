import { build } from "esbuild"
import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"

const script = name => `scripts/london-${name}.js`

export function registerFlightAssets(config) {
  let entry
  config.addGlobalData("londonFlightEntry", () => entry)
  config.addWatchTarget("scripts/london-*.js", { resetConfig: true })
  config.on("eleventy.before", async ({ directories, outputMode }) => {
    const options = {
      bundle: true,
      format: "esm",
      platform: "browser",
      target: "es2020",
      minify: true,
      // The GLSL lives in template literals, so esbuild's JS minifier leaves
      // its comments in the download. Preserve newlines for shader diagnostics.
      plugins: [{
        name: "omit-shader-comments",
        setup(builder) {
          builder.onLoad({ filter: /\blondon-(atmosphere|renderer|surface)\.js$/ }, async ({ path }) => ({
            contents: (await readFile(path, "utf8")).replace(/^[ \t]*\/\/[^\r\n]*/gm, ""),
            loader: "js",
          }))
        },
      }],
      write: false,
      outdir: directories.output,
    }
    // The normal first paint needs just the controller and one self-contained worker.
    // Keep the compatibility renderer and 2D fallback behind their dynamic imports.
    const [client, worker] = await Promise.all([
      build({ ...options, entryPoints: ["flight", "renderer", "world", "fallback"].map(script), splitting: true }),
      build({ ...options, entryPoints: [script("render-worker")] }),
    ])
    const files = [...client.outputFiles, ...worker.outputFiles].sort((a, b) => a.path.localeCompare(b.path))
    const hash = createHash("sha256")
    for (const file of files) hash.update(path.basename(file.path)).update("\0").update(file.contents)
    const folder = `scripts/flight/${hash.digest("hex").slice(0, 16)}`
    entry = `/${folder}/london-flight.js`
    if (outputMode === "fs") {
      const dest = path.join(directories.output, folder)
      await mkdir(dest, { recursive: true })
      await Promise.all(files.map(file => writeFile(path.join(dest, path.basename(file.path)), file.contents)))
    }
  })
}
