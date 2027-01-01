import fitz, pathlib
from PIL import Image,ImageDraw
files={'camsan':'CamsanLaminateFlooring1.pdf','terra':'Terra.pdf','vario':'Vario.pdf','krono':'KRONO Turkey modera🇹🇷.pdf','classen':'ClassenLaminateFlooring.pdf'}
root=pathlib.Path('tmp/pdfs/new-flooring')
for brand,file in files.items():
 d=fitz.open('/Users/work/Downloads/'+file); out=root/brand;out.mkdir(exist_ok=True)
 print(brand,len(d),flush=True)
 for n,p in enumerate(d):
  pix=p.get_pixmap(matrix=fitz.Matrix(1200/p.rect.width,1200/p.rect.width));pix.save(str(out/f'{n+1:03}.png'))
 for start in range(0,len(d),16):
  sheet=Image.new('RGB',(1200,1800),'#ddd');draw=ImageDraw.Draw(sheet)
  for i in range(start,min(start+16,len(d))):
   im=Image.open(out/f'{i+1:03}.png');im.thumbnail((290,420));x=(i-start)%4*300;y=(i-start)//4*450;sheet.paste(im,(x,y+25));draw.text((x+5,y+5),str(i+1),fill='black')
  sheet.save(out/f'sheet-{start+1:03}.jpg')
