const sharp=require('../../../shopping-cart-chaos/node_modules/sharp'),fs=require('fs')
const out='media/nakalite-tour/',work='output/naka-review/',root=out+'gallery/'
const course=i=>'output/playwright/objects-'+i+'.jpg'
const stages=[[0,'kyoto'],[3,'loy-krathong'],[7,'glacier'],[8,'barcelona'],[10,'nile'],[18,'fjord']]
const jpg={quality:94,chromaSubsampling:'4:4:4'}
const svg=(w,h,s)=>Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${s}</svg>`)
const rect=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const txt=(x,y,msg,size,c='#fff5d9',weight=800,anchor='middle')=>`<text x="${x}" y="${y}" font-family="Avenir Next,Arial,sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${c}">${msg}</text>`
const yellow='#ffca24',ink='#053c3c',body='#153f43',paper='#fff9e8',mint='#58f4d0'
const art=async(src,x,y,w,h,r)=>({left:x,top:y,input:await src.resize(w,h).composite([{input:svg(w,h,rect(0,0,w,h,r,'white')),blend:'dest-in'}]).png().toBuffer()})
const plane=s=>({input:svg(1600,900,s),left:0,top:0})
const guideData=[
 [2,'Water','A splash adds one stroke.','Try the shot again from the same spot.',560,350,395],
 [4,'Sand','Sand slows your ball down.','Add power or take the grass route.',571,343,460],
 [6,'Ice','Your ball rolls farther on ice.','Use a gentler putt to stay on target.',567,344,478],
 [8,'Bumpers','Mosaic bumpers give an extra kick.','Bank a shot off one to turn a corner.',467,366,410],
 [10,'Gates','Watch the gate rise and fall.','Time your putt to pass underneath.',563,346,313],
 [18,'Wind','Gusts push your ball sideways.','Stay behind the rocks for shelter.',582,327,496]]
const howData=[['Line up','Press and hold your ball.','Pull back to aim at the flag.'],['Let it roll','Pull farther for more power.','Release to putt.'],['Sink it','Get the ball in the cup.','Fewer strokes mean a better score.']]
async function make(){
const logo=await sharp('media/nakalite/putt-pocket-logo.png').trim().png().toBuffer()
const brand=async w=>sharp(logo).resize(w).png().toBuffer()
await sharp(logo).resize(800).png({compressionLevel:9}).toFile(out+'putt-tour-logo.png')
await sharp(work+'kyoto.png').jpeg(jpg).toFile(out+'putt-tour-cover.jpg')
await sharp(work+'thailand.png').composite([{input:await brand(735),left:144,top:72}]).jpeg(jpg).toFile(out+'putt-tour-portrait.jpg')
for(let [i,n] of stages)fs.copyFileSync(course(i),root+'putt-'+n+'.jpg')
for(let how of [true,false]){
let bg=`<defs><radialGradient id="g" r=".73"><stop stop-color="#078178"/><stop offset="1" stop-color="#032f37"/></radialGradient><pattern id="t" width="144" height="144" patternUnits="userSpaceOnUse" patternTransform="scale(1 .64) rotate(45)"><path fill="#fff" opacity=".036" d="M0 0h72v72H0z M72 72h72v72H72z"/></pattern></defs>`+rect(0,0,1600,900,0,'url(#g)')+rect(0,0,1600,900,0,'url(#t)')
const title=how?'HOW TO PLAY':'COURSE GUIDE'
bg+=txt(800,110,title,74,'#012328',900)+txt(800,104,title,74,paper,900)+txt(1450,74,how?'2–6 PLAYERS':'10 COUNTRIES',27,yellow,800)+txt(1450,112,how?'10 HOLES':'20 LAYOUTS',27,paper,800)
let layers=[{input:await brand(226),left:58,top:19}],fg=''
if(how){
for(let [i,[title,l1,l2]] of howData.entries()){
 const x=47+i*510
 bg+=rect(x,174,486,552,29,'#01282a')+rect(x,166,486,552,29,paper)
 layers.push(await art(sharp(work+'story.png').extract({left:9+724*i,top:20,width:706,height:594}),x+8,174,470,375,22))
 fg+=`<circle cx="${x+56}" cy="548" r="43" fill="${paper}"/><circle cx="${x+56}" cy="548" r="36" fill="${yellow}"/>`+txt(x+56,565,i+1,46,ink,900)+txt(x+243,606,title,43,ink,900)+txt(x+243,651,l1,26,body,600)+txt(x+243,686,l2,26,body,600)
}
fg+=[[50,100,'← →','Aim'],[280,92,'↑ ↓','Power'],[545,128,'Space','Putt'],[810,86,'Esc','Cancel']].map(([x,w,k,a])=>rect(x,753,w,55,12,mint)+txt(x+w/2,791,k,30,ink,800)+txt(x+w+16,792,a,30,paper,750,'start')).join('')+txt(1550,795,'Lowest total wins!',39,yellow,900,'end')+txt(50,854,'Finish each hole in 6 strokes or fewer. If you run out of strokes or time, you score 7 for that hole.',29,paper,600,'start')
}else{
for(let [i,[n,title,l1,l2,cx,cy,span]] of guideData.entries()){
 const x=48+(i%2)*768,y=166+Math.floor(i/2)*202
 bg+=rect(x,y+7,736,182,25,'#012c32')+rect(x,y,736,182,25,paper)
 const hh=Math.round(span*.751)
 layers.push(await art(sharp(course(n)).extract({left:cx-Math.floor(span/2),top:cy-Math.floor(hh/2),width:span,height:hh}),x+8,y+8,221,166,19))
 fg+=txt(x+250,y+57,title,38,ink,900,'start')+txt(x+250,y+105,l1,25,body,600,'start')+txt(x+250,y+140,l2,25,body,600,'start')
}
fg+=txt(800,831,'Each match picks one layout per country. Everyone plays the same 10 holes.',32,paper,700)
}
const dest=how?'putt-how-to-play-en.jpg':'putt-course-guide-en.jpg'
await sharp({create:{width:1600,height:900,channels:3,background:ink}}).composite([plane(bg),...layers,plane(fg)]).jpeg(jpg).toFile(root+dest)
}
const files=['putt-how-to-play-en.jpg','putt-course-guide-en.jpg',...stages.map(e=>'putt-'+e[1]+'.jpg')]
fs.writeFileSync(work+'order.txt',files.join('\n')+'\n')
let pieces=await Promise.all(files.slice(0,2).map(async(f,i)=>({top:i*547,left:0,input:await sharp(root+f).resize(960).png().toBuffer()})))
await sharp({create:{width:960,height:1087,channels:3,background:ink}}).composite(pieces).jpeg(jpg).toFile(work+'guides.jpg')
let demo=await Promise.all([['cover',0,0,1080],['portrait',1088,0,360]].map(async([s,left,top,w])=>({left,top,input:await sharp(out+'putt-tour-'+s+'.jpg').resize(w).png().toBuffer()})))
for(let [i,[n]] of stages.slice(0,3).entries())demo.push({left:i*362,top:368,input:await sharp(course(n)).resize(354,172).png().toBuffer()})
await sharp({create:{width:1448,height:540,channels:3,background:ink}}).composite(demo).jpeg(jpg).toFile(work+'catalog.jpg')
}
make()
