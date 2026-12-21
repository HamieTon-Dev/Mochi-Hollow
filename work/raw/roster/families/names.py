import json,re,sys,pathlib,glob
G=pathlib.Path(__file__).resolve().parents[4]/'game/src/data'
t=' '.join(p.read_text(encoding='utf8') for p in G.glob('*') if p.suffix in('.ts','.json') and 'families' not in p.name)
used={x.lower() for x in re.findall(r"[\"'>]([A-Z][A-Za-z]+)[\"'<]",t)}|{x.lower() for x in re.findall(r"[A-Z][a-z]{3,}",t)}
s=json.load(open('sheets.json'));mine={}
for g,v in s.items():
    for n in v['names']: mine.setdefault(n.lower(),[]).append(g)
print('twice',{k:v for k,v in mine.items() if len(v)>1 or k in used})
print('clash',[n for n in sys.argv[1:] if n.lower() in used or n.lower() in mine])
