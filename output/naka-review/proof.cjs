const sharp=require('../../../shopping-cart-chaos/node_modules/sharp');
(async()=>{
let f=['cover-v2.jpg','portrait-v2.jpg','logo.png','cover.jpg','portrait.jpg'].map(n=>'media/nakalite/putt-pocket-'+n)
async function sheet(files,w,h,cols,name){let img=await Promise.all(files.map(async(file,i)=>({left:i%cols*w,top:Math.floor(i/cols)*h,input:await sharp(file).resize(w-4,h-4,{fit:'contain',background:'#123048'}).png().toBuffer()})));await sharp({create:{width:w*cols,height:h*Math.ceil(files.length/cols),channels:3,background:'#123048'}}).composite(img).jpeg({quality:92}).toFile('output/naka-review/'+name+'.jpg')}
await sheet(f,375,245,3,'brand');await sheet(Array.from({length:20},(_,i)=>'output/playwright/objects-'+i+'.jpg'),320,200,4,'courses')
})()
