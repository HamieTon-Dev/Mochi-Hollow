"""The iPhone and iPad app icon: one PNG of 1024 x 1024, no transparency, square corners (Apple rounds them itself), marked as sRGB.
Run in game/:  py tools/ios_icon.py            marks the icon that is in the iPhone project (the pixels stay as they are)
               py tools/ios_icon.py PICTURE    puts another square picture of at least 1024 px in its place
The Android icons (android/app/src/main/res) are made by tools/store_art/phone_icon.py and are not touched here.
Check the result with: node tools/check_ios_icon.ts"""
import os, struct, sys
from PIL import Image, PngImagePlugin
SET = 'ios/App/App/Assets.xcassets/AppIcon.appiconset'; OUT = f'{SET}/AppIcon-512@2x.png'
src = sys.argv[1] if len(sys.argv) > 1 else OUT
im = Image.open(src); im.load()
if im.width != im.height or im.width < 1024: sys.exit(f'{src} is {im.width} x {im.height}: the icon needs a square picture of at least 1024 x 1024')
if im.mode in ('RGBA', 'LA', 'PA') or 'transparency' in im.info:
    if im.convert('RGBA').getchannel('A').getextrema()[0] < 255: sys.exit(f'{src} has see-through parts: the icon needs a picture that fills the whole square')
im = im.convert('RGB')
if im.width != 1024: im = im.resize((1024, 1024), Image.LANCZOS)
# "This picture is sRGB", the PNG way: the sRGB chunk, with the gamma and the primaries of sRGB for programs that do not know that chunk
tag = PngImagePlugin.PngInfo()
tag.add(b'sRGB', b'\x00'); tag.add(b'gAMA', struct.pack('>I', 45455)); tag.add(b'cHRM', struct.pack('>8I', 31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000))
im.save(OUT, pnginfo=tag, optimize=True)
print(OUT, im.size, im.mode, os.path.getsize(OUT), 'bytes')
