import { build } from "esbuild";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".html": "text/html",
  ".txt": "text/plain",
};
const assets = {};
function file(url, path) {
  const type = types[extname(path)];
  if (type) assets[url] = [type, readFileSync(path).toString("base64")];
}
for (const [dir, prefix] of [
  ["public", "/"],
  [".next/static", "/_next/static/"],
]) {
  for (const name of readdirSync(dir, { recursive: true }))
    file(prefix + name, dir + "/" + name);
}
file("/", ".next/server/app/index.html");
file("/404", ".next/server/app/_not-found.html");
file("/icon.svg", "app/icon.svg");
assets["/opengraph-image"] = [
  "image/png",
  readFileSync(".next/server/app/opengraph-image.body").toString("base64"),
];
const result = await build({
  stdin: {
    contents: `
import {GET,POST} from './app/api/generate/route.ts'
const assets=${JSON.stringify(assets)}

export default {async fetch(req,env){
 const path=new URL(req.url).pathname
 if(path==='/api/generate'){
  for(const key of ['GEMINI_API_KEY','GEMINI_MODEL','GEMINI_FALLBACK_MODEL','FRAME_REQUESTS_PER_MINUTE'])settings[key]=env[key]
  if(req.method==='POST')return POST(req)
  if(req.method==='GET')return GET()
  return new Response(null,{status:405})
 }
 const found=Object.hasOwn(assets,path)
 const [type,data]=assets[found?path:'/404']
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
 return new Response(req.method==='HEAD'?null:bytes,{status:found?200:404,headers:{'Content-Type':type,'Cache-Control':path.startsWith('/_next/static/')?'public, max-age=31536000, immutable':'no-cache'}})
}}
`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "browser",
  format: "esm",
  minify: true,
  write: false,
  banner: { js: "const settings={};" },
  define: { "process.env": "settings" },
});
mkdirSync("dist/server", { recursive: true });
writeFileSync("dist/server/index.js", result.outputFiles[0].contents);
