from pathlib import Path
import json
root=Path(__file__).resolve().parent.parent
d=root/'public/assets/mochi_expansion/data'
out={name:json.loads((d/(name+'.json')).read_text()) for name in ['assets','maps','pets','eggs']}
(root/'previews'/'preview_data.js').write_text('window.MOCHI_PREVIEW='+json.dumps(out,separators=(',',':'))+';\n')
