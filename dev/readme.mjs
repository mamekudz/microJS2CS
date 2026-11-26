import { readFile, writeFile } from "node:fs/promises";

const sections = [];
for (const filename of ["en-US.md", "de-DE.src.md"]) {
    const url = new URL("./docs/readme/" + filename, import.meta.url);
    sections.push((await readFile(url, "utf8")).trim());
}
await writeFile(new URL("../README.md", import.meta.url), sections.join("\n\n---\n\n") + "\n");

