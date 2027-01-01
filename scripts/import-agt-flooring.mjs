import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
const sourcePdf='/Users/work/Downloads/AGTLaminateFlooringCollection.pdf';
const sourceSha256=createHash('sha256').update(await readFile(sourcePdf)).digest('hex');
const local=(en,ar)=>({en,ar});
const rows=[
 ['bella-neo','Bella Neo','بيلا نيو',3,[4],5,[103,105,107,108,109,102,111],8,'AC3 / 31','Viva Wood',false,10,'2.292','16.50',48,'110.016',15],
 ['corvina','Corvina','كورفينا',13,[14],15,[809,805,808,801,803,802,804,807],7.5,'AC3 / 31','Oiled Oak',false,10,'2.292','14.038',52,'119.184',15],
 ['effect','Effect','إيفكت',24,[25,26,27],28,[901,905,906,908,912,907,911,913,910,914,909,902,903,904],8,'AC4 / 32','Register Emboss',true,8,'1.8336','13.20',60,'110.016','20–25'],
 ['marco-polo','Marco Polo','ماركو بولو',43,[44,45],46,[919,918,921,922,915],8,'AC4 / 32','Register Emboss',true,8,'1.8336','13.20',60,'110.016','20–25'],
 ['natura-line','Natura Line','ناتورا لاين',52,[53],54,[501,509,508,504,201,231],8,'AC4 / 32','Natura',true,8,'1.8336','13.20',60,'110.016',20],
 ['natura-select','Natura Select','ناتورا سيليكت',61,[62],63,[200,204,206,214,228,230,229,208],8,'AC4 / 32','Natura',false,8,'1.8336','13.20',60,'110.016',20],
 ['pera','Pera','بيرا',72,[73],74,[1209,1212,1206,1210,1205,1204,1203,1201,1202,1211],10,'AC4 / 32','Register Emboss',true,6,'1.5923','14.35',60,'95.535',25],
 ['pruva','Pruva XLarge','بروفا إكس لارج',85,[86],87,[223,1018,1014,1013],8,'AC4 / 32','Natura',false,6,'2.3544','16.8',54,'127.1379',20],
 ['yoga','Yoga','يوغا',92,[93,94],95,[928,927,926],8,'AC4 / 32','Register Emboss',true,8,'1.8336','13.20',60,'110.016','20–25'],
];
const surfaceAr={'Viva Wood':'فيفا وود','Oiled Oak':'بلوط زيتي','Register Emboss':'ملمس متزامن مع عروق الخشب','Natura':'ناتورا'};
const collections=[];const added=[];
for(const [key,en,ar,overview,sheets,start,codes,thickness,rating,surface,jointed,pack,area,weight,pallet,palletArea,warranty] of rows){
 const slug=`agt-${key}`;
 const width=key==='pera'?193:key==='pruva'?327:191;const length=key==='pera'?1375:1200;
 collections.push({slug,name:local(en,ar),overview,sheets,thickness,rating,surface:local(surface,surfaceAr[surface]),jointed,width,length,pack,area,weight,pallet,palletArea,warranty,pattern:local(key==='pruva'?'Chevron design':'Wood',key==='pruva'?'تصميم شيفرون':'خشبي')});
 for(const [i,code] of codes.entries()){
  const page=start+i;const premium=key==='effect'&&[908,912].includes(code);
  const name=premium?'Effect Premium':en;const arName=premium?'إيفكت بريميوم':ar;
  const image=`/catalog/agt/room-${String(page).padStart(2,'0')}.webp`;const metadata=await sharp(`public${image}`).metadata();
  const description=key==='pruva' ? local('Laminate flooring with a chevron pattern.','أرضيات لامينيت بنقشة شيفرون.') : local('Laminate flooring with a natural wood-look finish.','أرضيات لامينيت بمظهر خشبي طبيعي.');
  added.push({id:`agt-${key}-${code}`,slug:`agt-${key}-${code}`,family:'flooring',category:'agt',categoryName:local('AGT','AGT'),name:local(`${name} ${code}`,`${arName} ${code}`),code:String(code),description,image,imageWidth:metadata.width,imageHeight:metadata.height,originalImage:`public${image}`,sourceUrl:`customer-upload://AGTLaminateFlooringCollection.pdf#page=${page}`,sourceImageUrl:`customer-upload://AGTLaminateFlooringCollection.pdf#page=${page}`,sourceSha256:createHash("sha256").update(await readFile(`public${image}`)).digest("hex"),agt:{collection:slug,page,premium},additionalImages:[{image:`/catalog/agt/finish-${String(page).padStart(2,'0')}.webp`,label:local('Finish sample','عينة التشطيب')} ]});
 }
}
const catalog=JSON.parse(await readFile('data/catalog.json','utf8'));
await writeFile('data/agt-flooring.json',JSON.stringify({sourcePdf,sourceSha256,collections},null,2)+'\n');
const categories=[{family:'flooring',slug:'agt',source:'customer-upload://AGTLaminateFlooringCollection.pdf',en:'AGT',ar:'AGT'}];
await writeFile('data/catalog.json',JSON.stringify({...catalog,categories:[...catalog.categories.filter(c=>c.slug!=='agt'),...categories],products:[...catalog.products.filter(p=>p.category!=='agt'),...added]},null,2)+'\n');
console.log({collections:collections.length,products:added.length});
