"""Regression checks for the two German baselines. All fixtures are temporary."""
import importlib.util
import tempfile
from pathlib import Path
from zipfile import ZipFile

spec = importlib.util.spec_from_file_location('docs_diff', Path(__file__).with_name('docs-diff.py'))
diff = importlib.util.module_from_spec(spec)
spec.loader.exec_module(diff)


def doc(path, style, text, code):
    with ZipFile(path, 'w') as archive:
        archive.writestr('word/document.xml', f"""
        <w:document xmlns:w="{diff.NS['w']}"><w:body>
        <w:p><w:pPr><w:pStyle w:val="{style}"/></w:pPr><w:r><w:t>{text}</w:t></w:r></w:p>
        <w:p><w:pPr><w:pStyle w:val="CodeEnd"/></w:pPr><w:r><w:t>{code}</w:t></w:r></w:p>
        </w:body></w:document>""")


with tempfile.TemporaryDirectory() as work:
    root = Path(work)
    baseline, source = root / 'de-DE.docx', root / 'de-DE.src.docx'
    doc(baseline, 'Body', 'Beispiel', 'run()')
    doc(source, 'Heading2', 'Beispiel', 'build()')
    assert diff.digest(baseline) != diff.digest(source)
    assert diff.units(baseline) != diff.units(source)
    assert diff.translation_changes(baseline, source) == []
    doc(source, 'Heading2', 'Ein Beispiel', 'build()')
    changes = diff.translation_changes(baseline, source)
    assert changes == [{'operation': 'replace', 'baseline': [{'unit': 1, 'text': 'Beispiel'}],
                        'source': [{'unit': 1, 'text': 'Ein Beispiel'}]}]
    baseline, source = root / 'de-DE.md', root / 'de-DE.src.md'
    baseline.write_text('# Titel\n\nText mit [Link](a).\n\n```js\nrun()\n```', encoding='utf8')
    source.write_text('## Titel\n\nText mit\n[Link](b).\n\n```js\nbuild()\n```', encoding='utf8')
    assert diff.translation_changes(baseline, source) == []
    source.write_text(source.read_text(encoding='utf8') + '\n\nNeuer Absatz.', encoding='utf8')
    assert diff.translation_changes(baseline, source) == [
        {'operation': 'insert', 'baseline': [], 'source': [{'unit': 10, 'text': 'Neuer Absatz.'}]}]
    assert diff.translation_changes(source, baseline)[0]['operation'] == 'delete'
print('DOCX and Markdown source comparisons passed.')
