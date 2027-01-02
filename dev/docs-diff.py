"""Report German-source translation deltas; accept only after an explicit review."""
import argparse
import difflib
import hashlib
import json
from pathlib import Path
import re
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


def prose(path):
    """Translation units with original line/paragraph numbers, independent of presentation."""
    if not path.exists():
        return []
    result = []
    if path.suffix == ".md":
        fence = None
        paragraph = []
        first = 0

        def flush():
            if paragraph:
                result.append((first, " ".join(paragraph)))
                paragraph.clear()

        for number, line in enumerate(units(path), 1):
            marker = re.match(r"^\s*(`{3,}|~{3,})", line)
            if fence:
                if marker and marker[1][0] == fence[0] and len(marker[1]) >= len(fence) and not line[marker.end():].strip():
                    fence = None
                continue
            if marker:
                flush()
                fence = marker[1]
                continue
            if not line.strip() or re.fullmatch(r"[\s|:*-]+", line):
                flush()
                continue
            # Keep list/table items separate, but ignore soft wrapping of prose.
            separate = re.match(r"^\s*(?:#{1,6}\s|[-*+]\s|\d+\.\s|\|)", line)
            if separate:
                flush()
            text = re.sub(r"^\s*(?:#{1,6}|[-*+]|\d+\.)\s+", "", line)
            text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
            text = " ".join(text.replace("**", "").strip().split())
            if not paragraph:
                first = number
            if text:
                paragraph.append(text)
            if separate:
                flush()
        flush()
    else:
        for index, row in enumerate(units(path), 1):
            style, _, text = row.partition(" | ")
            text = " ".join(text.split())
            if text and style not in ("Code", "CodeEnd") and not style.lower().startswith("toc"):
                result.append((index, text))
    return result


def translation_changes(baseline, source):
    before, after = prose(baseline), prose(source)
    matcher = difflib.SequenceMatcher(None, [s for _, s in before], [s for _, s in after], autojunk=False)
    return [{"operation": operation,
             "baseline": [{"unit": n, "text": t} for n, t in before[i:j]],
             "source": [{"unit": n, "text": t} for n, t in after[k:l]]}
            for operation, i, j, k, l in matcher.get_opcodes() if operation != "equal"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--document", action="append", help="Limit review to a named document, repeatable")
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
    if args.document:
        unknown = set(args.document) - {item[0] for item in specifications}
        if unknown:
            parser.error("Unknown document(s) " + ", ".join(sorted(unknown)))
        specifications = [item for item in specifications if item[0] in args.document]
    for name, folder, prefix, extension, active in specifications:
        source = folder / (prefix + "de-DE.src." + extension)
        baseline = folder / (prefix + "de-DE." + extension)
        source_units, base_units = units(source), units(baseline)
        if not source.exists():
            raise FileNotFoundError(source)
        accepted_path = folder / (prefix + "accepted.json")
        accepted = json.loads(accepted_path.read_text(encoding="utf-8")) if accepted_path.exists() else {}
        changes = translation_changes(baseline, source)
        source_hash = digest(source)
        base_hash = digest(baseline) if baseline.exists() else None
        translations = {}
        for locale in config["planned"]:
            target = source if locale == config["source"] else folder / (prefix + locale + "." + extension)
            translations[locale] = {
                "active": locale in active,
                "translationRequired": locale != config["source"] and (not target.exists() or bool(changes)),
                "status": "present" if target.exists() else "initial-full-translation-required",
                "sha256": digest(target) if target.exists() else None,
                "sourceChangedSinceReview": accepted.get("sourceSHA256") != source_hash,
                "targetChangedSinceReview": target.exists() and accepted.get("translations", {}).get(locale) != digest(target),
            }
        records.append({"document": name, "source": str(source.relative_to(ROOT)),
                        "baseline": str(baseline.relative_to(ROOT)),
                        "acceptedFile": str(accepted_path.relative_to(ROOT)), "activeLocales": active, "sourceSHA256": source_hash,
                        "baselineSHA256": base_hash,
                        "textChanged": bool(changes),
                        "translationChanges": changes,
                        "unitKind": "line" if extension == "md" else "paragraph",
                        "nonTextChangeOnly": not changes and source_hash != base_hash,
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
                      "translationChanges": [r["document"] for r in records if r["textChanged"]],
                      "changed": [r["document"] for r in records if r["sourceSHA256"] != r["baselineSHA256"]]}))


if __name__ == "__main__":
    main()
