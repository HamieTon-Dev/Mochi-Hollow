# The guide pictures that pictures.mjs does not take (bag, gifts, Star eggs and cards, Mochi Cards, card display, concert, larger town, replays, the tip).
# Composes one runnable script per gg<N>.tail: the head of pictures.mjs (connection, helpers, play) + gg_pre.txt + the tail.
#   py tools/game_guide/look_bodies/runners.py . <folder for the scripts> <folder for the shots>     (from game/, both folders outside the repository)
#   node <folder for the scripts>/gg1.mjs <url of a development build> <debug port>                  ... to gg8.mjs
#   names.json (still to be written) will say which shot becomes which picture of the guide: copy those into docs/guide_pictures.
import sys, json, pathlib
game, out, shots = (pathlib.Path(x).resolve() for x in sys.argv[1:4])
pic = game / 'tools/game_guide/pictures.mjs'; src = pic.read_text(encoding='utf-8').splitlines()
a = next(i for i, l in enumerate(src) if l.startswith('import ')); b = next(i for i, l in enumerate(src) if l.startswith('const some = '))
head = '\n'.join(src[a:b + 1]); old = "const OUT = new URL('../../docs/guide_pictures/', import.meta.url)"
assert old in head and 'async function play(' in head
head = head.replace(old, f'const OUT = new URL({json.dumps(shots.as_uri() + "/")})').replace('import.meta.url', 'BASE').replace('async function play(', 'async function playOpts(')
pre = (game / 'tools/game_guide/look_bodies/gg_pre.txt').read_text(encoding='utf-8')
for n in range(1, 9):
    tail = (game / f'tools/game_guide/look_bodies/gg{n}.tail').read_text(encoding='utf-8')
    (out / f'gg{n}.mjs').write_text(f'const BASE = {json.dumps(pic.as_uri())};\n{head}\nconst play = (b, hour = 12) => playOpts(b, {{ hour }});\n{pre}\n{tail}\nws.close();\n', encoding='utf-8')
    print('wrote', out / f'gg{n}.mjs')
