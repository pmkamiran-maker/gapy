import sharp from "sharp";
import { mkdir, readdir } from "node:fs/promises";
const src = new URL("../src/assets/", import.meta.url),
  dest = new URL("../public/images/", import.meta.url);
await mkdir(dest, { recursive: true });
for (const name of (await readdir(src)).filter((x) => x.endsWith(".jpg"))) {
  await sharp(new URL(name, src).pathname)
    .resize({
      width: 1440,
      height: 1080,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 83 })
    .toFile(new URL(name.replace(".jpg", ".webp"), dest).pathname);
}
