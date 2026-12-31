import { execFileSync } from "node:child_process";
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DOCS = fileURLToPath(new URL("../docs/", import.meta.url));

export async function BuildManual() {
    const { releases: [release] } = JSON.parse(await readFile(new URL("../RELEASES.json", import.meta.url), "utf8"));
    const version = [release.main, release.minor, release.revision].join(".");
    const languages = JSON.parse(await readFile(new URL("./docs/languages.json", import.meta.url), "utf8"));
    const temp = await mkdtemp(join(tmpdir(), "microjs2xxl-manual-"));
    const office = process.env.SOFFICE_PATH || (process.platform === "win32"
        ? join(process.env.ProgramFiles, "LibreOffice", "program", "soffice.com") : "soffice");
    const python = process.env.UNO_PYTHON || (process.platform === "win32" ? join(dirname(office), "python.exe") : "python3");
    try {
        for (const locale of languages.active) {
            const language = languages.outputCodes[locale];
            const filename = locale === "de-DE" ? "de-DE.src.docx" : locale + ".docx";
            const source = new URL("./docs/handbook/" + filename, import.meta.url);
            await copyFile(source, join(temp, "microJS2XXL-" + language + ".docx"));
        }
        execFileSync(python, [fileURLToPath(new URL("export-manual.py", import.meta.url)), office, temp, version],
            { stdio: "inherit", windowsHide: true });
        for (const language of languages.active.map(locale => languages.outputCodes[locale])) {
            for (const extension of ["docx", "pdf"]) {
                const file = "microJS2XXL-" + language + "." + extension;
                await copyFile(join(temp, "export", file), join(DOCS, file));
            }
        }
    } finally {
        await rm(temp, { recursive: true, force: true });
    }
}


