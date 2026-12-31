"""Check eight-language documentation structure without changing baselines."""
from pathlib import Path
import json,re,zipfile,hashlib,xml.etree.ElementTree as E
ROOT=Path(__file__).resolve().parent.parent
N={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
def doc(name):
 with zipfile.ZipFile(ROOT/name) as z:
  x=E.fromstring(z.read('word/document.xml'));media={n:hashlib.sha256(z.read(n)).hexdigest() for n in z.namelist() if n.startswith('word/media/')}
 rows=[]
 for i,p in enumerate(x.findall('.//w:p',N)):
  t=''.join(n.text or '' for n in p.findall('.//w:t',N));s=p.find('w:pPr/w:pStyle',N);s=s.get('{'+N['w']+'}val') if s is not None else '';rows.append((i,s,t))
 return rows,media
cfg=json.loads((ROOT/'dev/docs/languages.json').read_text(encoding='utf-8'));source=(ROOT/'dev/docs/readme/de-DE.src.md').read_text(encoding='utf-8');blocks=re.findall(r'```[^\n]*\n(.*?)```',source,re.S)
base,media=doc('dev/docs/handbook/de-DE.src.docx');codes=[(i,t) for i,s,t in base if s in ['Code','CodeEnd']];results=[]
for loc in cfg['active']:
 md=(ROOT/('dev/docs/readme/'+('de-DE.src' if loc=='de-DE' else loc)+'.md')).read_text(encoding='utf-8');assert re.findall(r'```[^\n]*\n(.*?)```',md,re.S)==blocks,loc+' README code'
 assert re.search(r'\bMIT\b',md),loc+' license'
 assert 'docs/microJS2XXL-'+cfg['outputCodes'][loc]+'.pdf' in md,loc+' PDF link'
 assert not re.search(r'ZX[QV]\d',md)
 rows,m=doc('dev/docs/handbook/'+('de-DE.src' if loc=='de-DE' else loc)+'.docx');assert m==media,loc+' media';assert len(rows)==len(base),loc+' paragraphs'
 targetcodes=[(i,t) for i,s,t in rows if s in ['Code','CodeEnd']];assert len(targetcodes)==len(codes)
 differences=[i for (i,t),(j,u) in zip(codes,targetcodes) if i!=j or t!=u]
 assert not differences,(loc,differences)
 for (i,s,t),(j,u,v) in zip(base,rows):
  if s.startswith('Heading'):
   a=re.match(r'^\d+(?:\.\d+)*',t);b=re.match(r'^\d+(?:\.\d+)*',v)
   assert (a.group() if a else None)==(b.group() if b else None),(loc,i,'heading number')
  for command in set(re.findall(r'verify:[a-z-]+',t)):
   assert command in v,(loc,i,command)
  for identifier in set(re.findall(r'gulp-mu-js2xxl/[a-z]+|MUXXLPKG',t)):
   assert identifier in v,(loc,i,identifier)
 assert all(not re.search(r'0\.\d+\.\d+',t) for i,s,t in rows if s.startswith('Heading')),loc+' version headings'
 assert not any('0.1.0' in t or 'ZXV' in t or 'ZXQ' in t for i,s,t in rows),loc+' stale content'
 results.append({'locale':loc,'paragraphs':len(rows),'codeParagraphs':len(codes),'codeDifferences':differences})
readme=(ROOT/'README.md').read_text(encoding='utf-8');assert re.findall(r'^## (.+)$',readme,re.M)==[cfg['labels'][loc] for loc in ['en-US']+[x for x in cfg['active'] if x!='en-US']]
output=ROOT/'build/documentation-locales.json';output.parent.mkdir(exist_ok=True);output.write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(results))
