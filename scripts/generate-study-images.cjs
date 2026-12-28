const sharp=require('sharp'),fs=require('fs'),path=require('path');
const catalog=require('../data/catalog.json');
const xs=[0,350,701,1051,1402],ys=[0,235,461,685,909,1122];
fs.mkdirSync('public/media/study',{recursive:true});
(async()=>{
for(let i=0;i<catalog.length;i++){
 const col=i%4,row=Math.floor(i/4),mid=Math.round((xs[col]+xs[col+1])/2);
 for(const view of ['front','back']){
  const left=view==='front'?xs[col]:mid,right=view==='front'?mid:xs[col+1];
  await sharp('public/media/study-catalog-sheet.webp').extract({left,top:ys[row],width:right-left,height:ys[row+1]-ys[row]})
    .resize(400,500,{fit:'contain',background:'#c8c2bd'}).webp({quality:85}).toFile(path.join('public/media/study',catalog[i].id+'-'+view+'.webp'));
 }
}
})().catch(e=>{console.error(e);process.exitCode=1});
