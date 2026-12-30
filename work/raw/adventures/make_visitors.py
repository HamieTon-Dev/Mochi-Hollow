# One-off: gives each of the 200 visitors a name and one Mochi of their own (40 per biome, spread over all rarities). ORDER IS SAVED: never reorder, only append.
import json
NAMES="""Pip Clementine Barnaby Juniper Tuppence Maribel Otis Winnie Poppet Fennel Hazel Bramble Dottie Percival Olive Truffle Mabel Rowan Biscuit Primrose
Alder Bonnie Crumpet Delphi Elwood Flora Gideon Hattie Iggy Jasper Kipper Lottie Milo Nettie Oswin Peaches Quincy Rosalie Sorrel Tansy
Umber Violet Wilbur Xanthe Yarrow Zinnia Amos Beatrix Chester Dahlia Ernest Fern Gus Henrietta Ivor Jolie Kester Linus Marigold Nutmeg
Opal Pascal Quill Rufus Sylvie Tobias Ursula Vernon Willa Yolanda Ziggy Anise Bertram Cosette Dudley Elsie Finch Greta Humphrey Isolde
Jemima Kit Lavinia Mortimer Nell Orson Petunia Ramona Sebastian Thistle Una Viola Walter Winifred Archie Bluebell Cedric Doris Emmett Fiona
Gilbert Heather Ignatius Josie Keats Lorna Montgomery Nora Ogden Pearl Reggie Saffron Theodora Ulysses Vesper Wesley Agatha Basil Cordelia Desmond
Eudora Felix Ginger Horace Imogen Jonquil Klaus Leopold Myrtle Newton Octavia Pippa Rosemary Stanley Tabitha Valentin Wendell Astrid Benedict Camellia
Digby Esme Ferdinand Gwendolyn Hugo Iris Jethro Lucinda Monty Nadine Ophelia Pomona Roscoe Simone Tilly Vivian Woodrow Arlo Bettina Cornelius
Daphne Eloise Fitz Goldie Harriet Ingrid Julius Kiki Lionel Mina Norbert Odette Prudence Remy Selma Tucker Verity Wallace Ada Bruno
Celeste Duncan Edith Franklin Gertie Hollis Inez Jocelyn Kendrick Lydia Maurice Nigel Orla Phoebe Rupert Stella Thaddeus Vincent Wren Zelda""".split()
assert len(NAMES)==200 and len(set(NAMES))==200,(len(NAMES),len(set(NAMES)))
D='src/data/species_'; load=lambda n: json.load(open(D+n+'.json',encoding='utf8')); out=[None]*200; seen=set()
B=[('sprout_meadow',['sprout_meadow','sprout_meadow_extra','sprout_meadow_more']),*[(b,[b,b+'_more']) for b in ('petal_creek','honey_orchard','tide_lagoon','starlight_grotto')]]
allnames=set()
for bi,(b,files) in enumerate(B):
    sp=[x for f in files for x in load(f)]; allnames|={x['name'] for x in sp}; base=[x for x in sp if not x.get('base') and x.get('front')]; base.sort(key=lambda x:(x['tier'],x['id']))
    for k in range(40):
        x=base[int((k+.5)*len(base)/40)]; assert x['id'] not in seen; seen.add(x['id']); out[(k*7%40)*5+bi]=x['id']
print('names that are also species:',[n for n in NAMES if n in allnames])
json.dump([{'name':n,'art':a} for n,a in zip(NAMES,out)],open('src/data/visitors.json','w',encoding='utf8'),separators=(',',':')); print(len(out),out[:8])
