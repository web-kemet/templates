"""Build web-ready derivatives from user-supplied originals (Pillow required)."""
from pathlib import Path
from PIL import Image, ImageOps
source=Path('assets/bubbles-media');target=Path('apps/storefront/public/bubbles');target.mkdir(parents=True,exist_ok=True)
names={'bubbles-honey-hexagon-mockup-Photoroom.png':'hero-honey','bubbles-soap-skywash-mockup-Photoroom.png':'skywash','bubbles-4variants-lineup-mockup-Photoroom.png':'lineup','bubbles-coffe-Photoroom.png':'coffee','bubbles-black-Photoroom.png':'musk-charcoal','bubbles-honey-Photoroom.png':'honey','bubbles-lavander-Photoroom.png':'lavender','bubbles-strawberry-Photoroom.png':'strawberry','bubbles-aloevera-Photoroom.png':'aloe-vera','bubbles-basket-towels-mockup.png':'basket'}
for filename,name in names.items():
 image=Image.open(source/filename)
 if image.mode=='RGBA':
  bounds=image.getchannel('A').getbbox();image=image.crop(bounds);pad=round(max(image.size)*.035);image=ImageOps.expand(image,border=pad,fill=(0,0,0,0))
 image.thumbnail((1280,1280));image.save(target/f'{name}.webp',quality=88,method=6)
word=Image.open(source/'bubbles-wordmark-reversed-dark-Photoroom.png');word=word.crop(word.getchannel('A').getbbox());word.thumbnail((640,140));word.save(target/'wordmark.webp',lossless=True)
# Same approved wordmark silhouette recolored to exact palette ink, for light surfaces.
ink=Image.new('RGBA',word.size,(18,60,66,255));ink.putalpha(word.getchannel('A'));ink.save(target/'wordmark-ink.webp',lossless=True)
icon=Image.open(source/'c1-256.png');icon.save(target/'icon.png',optimize=True)
for name in ['wordmark.webp','wordmark-ink.webp','icon.png']:
 Path('apps/dashboard/public/bubbles',name).write_bytes((target/name).read_bytes())
