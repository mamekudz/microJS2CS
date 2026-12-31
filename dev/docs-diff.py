"""Report German-source translation deltas; accept only after an explicit review."""
import argparse
import difflib
import hashlib
import json
from pathlib import Path
import shutil
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "dev/docs"
NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}


def digest(path):
    data = path.read_text(encoding="utf-8-sig").encode("utf-8") if path.suffix == ".md" else path.read_bytes()
    return hashlib.sha256(data).hexdigest()


def units(path):
    if not path.exists():
        return []
    if path.suffix == ".md":
        return path.read_text(encoding="utf-8-sig").splitlines()
    with zipfile.ZipFile(path) as archive:
        xml = ET.fromstring(archive.read("word/document.xml"))
    rows = []
    for paragraph in xml.findall(".//w:p", NS):
        text = "".join(node.text or "" for node in paragraph.findall(".//w:t", NS))
        style = paragraph.find("w:pPr/w:pStyle", NS)
        rows.append((style.get("{" + NS["w"] + "}val", "") if style is not None else "") + " | " + text)
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--accept", action="store_true")
    parser.add_argument("--review", help="Description of the completed translation and layout review")
    parser.add_argument("--output", default="build/documentation-diff.json")
    args = parser.parse_args()
    if args.accept and not args.review:
        parser.error("--accept requires --review after all active translations have been checked")
    config = json.loads((DOCS / "languages.json").read_text(encoding="utf-8"))
    records = []
    specifications = [(name, DOCS / name, "", extension, config.get("initActive", config["active"]) if name == "project-init" else config["active"])
                      for name, extension in [("readme", "md"), ("handbook", "docx"), ("project-init", "md")]]
    for source in sorted((DOCS / "planning").glob("*.de-DE.src.md")):
        topic = source.name.removesuffix(".de-DE.src.md")
        specifications.append(("planning/" + topic, source.parent, topic + ".", "md", config["planningActive"]))
    for name, folder, prefix, extension, active in specifications:
        source = folder / (prefix + "de-DE.src." + extension)
        baseline = folder / (prefix + "de-DE." + extension)
        source_units, base_units = units(source), units(baseline)
        if not source.exists():
            raise FileNotFoundError(source)
        accepted_path = folder / (prefix + "accepted.json")
        accepted = json.loads(accepted_path.read_text(encoding="utf-8")) if accepted_path.exists() else {}
        translations = {}
        for locale in config["planned"]:
            target = source if locale == config["source"] else folder / (prefix + locale + "." + extension)
            translations[locale] = {
                "active": locale in active,
                "status": "present" if target.exists() else "initial-full-translation-required",
                "sha256": digest(target) if target.exists() else None,
                "sourceChangedSinceReview": accepted.get("sourceSHA256") != digest(source),
                "targetChangedSinceReview": target.exists() and accepted.get("translations", {}).get(locale) != digest(target),
            }
        records.append({"document": name, "source": str(source.relative_to(ROOT)),
                        "baseline": str(baseline.relative_to(ROOT)),
                        "acceptedFile": str(accepted_path.relative_to(ROOT)), "activeLocales": active, "sourceSHA256": digest(source),
                        "baselineSHA256": digest(baseline) if baseline.exists() else None,
                        "textChanged": source_units != base_units,
                        "delta": list(difflib.unified_diff(base_units, source_units,
                                      fromfile=baseline.name, tofile=source.name, n=2)),
                        "translations": translations})
    # Validate every active target before touching any accepted baseline.
    if args.accept:
        for record in records:
            for locale in record["activeLocales"]:
                if record["translations"][locale]["status"] != "present":
                    raise ValueError("Missing active translation: " + record["document"] + "/" + locale)
        for record in records:
            shutil.copyfile(ROOT / record["source"], ROOT / record["baseline"])
            acceptance = {"sourceSHA256": record["sourceSHA256"], "review": args.review,
                          "activeLocales": record["activeLocales"],
                          "translations": {locale: record["translations"][locale]["sha256"] for locale in record["activeLocales"]}}
            (ROOT / record["acceptedFile"]).write_text(json.dumps(acceptance, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    output = ROOT / args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"accepted": args.accept, "documents": records}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"report": str(output), "accepted": args.accept,
                      "changed": [r["document"] for r in records if r["sourceSHA256"] != r["baselineSHA256"]]}))


if __name__ == "__main__":
    main()
