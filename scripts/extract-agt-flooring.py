import pymupdf as fitz
from PIL import Image
from pathlib import Path
out=Path('public/catalog/agt');out.mkdir(parents=True,exist_ok=True)
doc=fitz.open('/Users/work/Downloads/AGTLaminateFlooringCollection.pdf')
def crop(n,box,file,width=1400):
 p=doc[n-1];r=p.rect; clip=fitz.Rect(box[0]*r.width,box[1]*r.height,box[2]*r.width,box[3]*r.height);pix=p.get_pixmap(matrix=fitz.Matrix(width/clip.width,width/clip.width),clip=clip);im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples);im.save(out/file,'WEBP',quality=90)
for n in range(1,98):
 crop(n,(0,0,1,1),f'page-{n:02}.webp',1600)
products=list(range(5,12))+list(range(15,23))+list(range(28,42))+list(range(46,51))+list(range(54,60))+list(range(63,71))+list(range(74,84))+list(range(87,91))+list(range(95,98))
for n in products:
 crop(n,(.029,.137,.972,.510),f'room-{n:02}.webp')
 crop(n,(.435,.631,.944,.842),f'finish-{n:02}.webp',900)
 crop(n,(.026,.605,.395,.944),f'skirting-{n:02}.webp',750)
crop(3,(.055,.17,.94,.475),'layers.webp',1400)
crop(3,(.324,.029,.68,.106),'logo.webp',600)
print(len(products))
