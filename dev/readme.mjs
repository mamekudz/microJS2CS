import { readFile, writeFile } from "node:fs/promises";

const sections = [];
for (const filename of ["en-US.md", "de-DE.src.md"]) {
    const url = new URL("./docs/readme/" + filename, import.meta.url);
    sections.push((await readFile(url, "utf8")).trim());
}
const { releases } = JSON.parse(await readFile(new URL("../RELEASES.json", import.meta.url), "utf8"));
const history = releases.map(release => {
    const version = [release.main, release.minor, release.revision].join(".");
    const notes = release.info.map(info => "- " + info.replace(/<context="release info"\/>$/, "")).join("\n");
    return "### " + version + (release.beta ? " (beta)" : "") + "\n\n" + release.date + " UTC\n\n" + notes;
});
sections.push("## Release history\n\nEnglish release notes generated from [RELEASES.json](RELEASES.json).\n\n" + history.join("\n\n"));
await writeFile(new URL("../README.md", import.meta.url), sections.join("\n\n---\n\n") + "\n");

