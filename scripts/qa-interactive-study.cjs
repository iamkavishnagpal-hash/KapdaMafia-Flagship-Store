/* eslint-disable @typescript-eslint/no-require-imports -- Local browser QA. */
const {spawn}=require('node:child_process');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin='http://127.0.0.1:3197';
const server=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','-p','3197','-H','127.0.0.1'],{
  env:{...process.env,VERCEL_ENV:'preview'},stdio:'ignore'
});
async function main(){
  let browser;
  try {
    for(let i=0;i<100;i++){
      try {if((await fetch(origin+'/?study=1')).ok) break;} catch {}
      if(i===99) throw Error('Server unavailable');
      await new Promise(r=>setTimeout(r,300));
    }
    const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
    browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined});
    for(const width of [320,390,430,768,1440,1920]){
      const context=await browser.newContext({viewport:{width,height:900}});
      const page=await context.newPage();
      await page.goto(origin+'/?study=1');
      await page.getByRole('link',{name:/KAPDA MAFIA.*Enter clothing/i}).click();
      await page.getByRole('heading',{name:'Streetwear edit.'}).waitFor();
      assert.equal(await page.getByRole('heading',{name:'FOOTWEAR DROPS'}).count(),0);
      const evidence='artifacts/visual-qa/interactive-study';
      if(process.env.KM_STUDY_SCREENSHOTS==='1'){
        fs.mkdirSync(evidence,{recursive:true});
        await page.screenshot({path:evidence+'/home-'+width+'.png'});
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      await page.getByRole('button',{name:'Show campaign 2'}).click();
      await page.getByRole('heading',{name:'The menswear floor'}).waitFor();
      await page.goto(origin+'/store/shoes?study=1');
      await page.getByRole('heading',{name:'The on-foot edit.'}).waitFor();
      await page.goto(origin+'/store/clothing?study=1');
      if(width>=1101) {
        await page.getByRole('link',{name:'TOPS',exact:true}).hover();
        await page.getByRole('link',{name:'Oversized tees'}).first().waitFor();
      } else {
        await page.getByRole('button',{name:'Open menu'}).click();
        await page.getByRole('button',{name:'TOPS'}).click();
        await page.getByRole('link',{name:'Oversized tees'}).click();
        await page.waitForURL('**/collections/tees');
      }
      await page.goto(origin+'/collections/tees');
      const fit=page.getByRole('button',{name:'Toggle fit view for Obsidian Oversized Tee'}).first();
      await fit.click();
      assert.equal(await fit.getAttribute('aria-pressed'),'true');
      if(process.env.KM_STUDY_SCREENSHOTS==='1') await page.screenshot({path:evidence+'/collection-'+width+'.png'});
      await page.getByRole('link',{name:'Obsidian Oversized Tee'}).first().click();
      await page.waitForURL('**/products/obsidian-oversized-tee');
      if(process.env.KM_STUDY_SCREENSHOTS==='1') await page.screenshot({path:evidence+'/product-'+width+'.png'});
      await page.locator('#study-sizes').getByRole('button',{name:'M',exact:true}).click();
      await page.getByRole('button',{name:'ADD TO CART',exact:true}).first().click();
      await page.getByRole('button',{name:'Checkout',exact:true}).click();
      await page.getByLabel('Mobile number').fill('9999999999');
      await page.getByRole('button',{name:'Continue',exact:true}).click();
      await page.getByLabel(/Demo OTP/).fill('1234');
      await page.getByRole('button',{name:'Verify'}).click();
      await page.getByLabel('Full name').fill('Test Customer');
      await page.getByLabel('Pincode').fill('400001');
      assert.equal(await page.getByLabel('City').inputValue(),'Mumbai');
      await page.getByLabel('Street address').fill('Test address');
      await page.getByRole('button',{name:'Continue to payment'}).click();
      if(process.env.KM_STUDY_SCREENSHOTS==='1') await page.screenshot({path:evidence+'/payment-'+width+'.png'});
      await page.getByLabel('Coupon code').fill('MAFIA10');
      await page.getByRole('button',{name:'Apply'}).click();
      await page.getByText('Coupon applied').waitFor();
      await page.getByRole('button',{name:'Review details'}).click();
      await page.getByRole('heading',{name:'Review order'}).waitFor();
      await page.getByRole('button',{name:'Complete demo order'}).click();
      await page.getByRole('heading',{name:'Demo order confirmed'}).waitFor();
      await page.getByRole('dialog',{name:'checkout'}).getByRole('link',{name:'Track demo order'}).click();
      await page.getByRole('heading',{name:'Order recorded'}).waitFor();
      assert.equal(await page.getByText('MAFIA10',{exact:true}).count(),1);
      await page.goto(origin+'/products/obsidian-oversized-tee');
      await page.locator('#study-sizes').getByRole('button',{name:'M',exact:true}).click();
      await page.getByRole('button',{name:'BUY IT NOW'}).click();
      await page.getByRole('heading',{name:'Contact details'}).waitFor();
      await page.getByRole('button',{name:'Close'}).click();
      await page.getByRole('button',{name:'Bag',exact:true}).click();
      await page.getByText('Your bag is empty.').waitFor();
      await context.close();
      console.log('PASS study journey',width);
    }
  } finally {if(browser) await browser.close();server.kill();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});


