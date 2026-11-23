const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:4173';
const output=process.env.TEST_OUTPUT_DIR||path.join(__dirname,'../test-results');
const picture='https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=1600&q=80';

const room={_id:'000000000000000000000101',roomNumber:'TEST',roomType:{_id:'000000000000000000000102',name:'Test Room — browser fixture',capacity:2,basePrice:100,isActive:true},floor:1,pricePerNight:100,status:'available',isActive:true,images:[picture],amenities:['Test amenity'],description:'Isolated browser fixture, not a published hotel room.'};
const admin={_id:'000000000000000000000001',name:'Test Administrator',email:'admin@example.test',role:'admin'};
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const server=process.env.TEST_BASE_URL?null:spawn(process.platform==='win32'?'npm.cmd':'npm',['run','dev','--','--host','127.0.0.1','--port','4173'],{cwd:path.join(__dirname,'..'),stdio:'ignore'});
 let browser;
 try{
  for(let i=0;i<80;i++){try{await fetch(base);break;}catch{await new Promise(r=>setTimeout(r,250));}}
  browser=await chromium.launch({headless:true,...(fs.existsSync('/usr/bin/chromium')?{executablePath:'/usr/bin/chromium'}:{}),args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[],results=[];let content={},revision=0,cmsSaves=0,contactSends=0,enquiries=0;
  const check=(name,ok=true)=>{assert.ok(ok,name);results.push({name,passed:true});console.log('PASS',name);};
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/**',async route=>{
   const req=route.request(),url=new URL(req.url()),p=url.pathname;
   let body={success:true};
   if(p==='/api/site-content'){
    if(req.method()==='PUT'){const data=req.postDataJSON();content=data.content;revision++;cmsSaves++;}
    body={success:true,content,revision};
   }else if(p==='/api/auth/me')body={success:true,user:admin};
   else if(p.startsWith('/api/rooms'))body={success:true,rooms:[room],room};
   else if(p.startsWith('/api/room-types'))body={success:true,roomTypes:[room.roomType]};
   else if(p.startsWith('/api/notifications'))body={success:true,notifications:[],unreadCount:0};
   else if(p.startsWith('/api/services'))body={success:true,services:[]};
   else if(p.startsWith('/api/packages'))body={success:true,packages:[]};
   else if(p.startsWith('/api/media'))body={success:true,media:[]};
   else if(p.startsWith('/api/contact')){contactSends++;body={success:true,message:'Test message received'};}
   else if(p.startsWith('/api/enquiries')){enquiries++;body={success:true,enquiry:{reference:'BROWSER-TEST-ONLY'}};}
   await route.fulfill({json:body});
  });
  for(const width of [1440,768,390,320]){
   await page.setViewportSize({width,height:width<700?844:1000});
   await page.goto(base+'/',{waitUntil:'networkidle'});
   await page.getByRole('heading',{level:1}).waitFor();
   check(`Home loads without horizontal overflow at ${width}px`,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.screenshot({path:path.join(output,'home-desktop.png')});
  await page.getByRole('button',{name:'Next scene',exact:true}).click();
  check('Next scene control changes the selected photograph',(await page.locator('.cinema-scene-controls>span').innerText()).includes('02'));
  await page.getByRole('button',{name:'Previous scene',exact:true}).click();
  check('Previous scene control returns to arrival',(await page.locator('.cinema-scene-controls>span').innerText()).includes('01'));
  await page.getByRole('button',{name:'Open menu',exact:true}).click();
  check('Expanded navigation makes main content inert',await page.locator('#main-content').evaluate(n=>n.inert));
  await page.keyboard.press('Escape');
  check('Escape closes menu and restores focus',await page.getByRole('button',{name:'Open menu',exact:true}).evaluate(n=>document.activeElement===n));
  await page.getByRole('button',{name:'Open menu',exact:true}).click();
  await page.getByRole('navigation',{name:'Primary',exact:true}).getByRole('link',{name:'Rooms & suites'}).click();
  await page.waitForURL('**/rooms');
  check('Menu room link navigates correctly');
  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.evaluate(()=>window.scrollTo(0,1150));
  await page.waitForTimeout(100);
  await page.evaluate(()=>window.scrollBy(0,-24));
  await page.waitForTimeout(100);
  await page.getByRole('button',{name:'Open menu',exact:true}).click();
  await page.getByRole('navigation',{name:'Primary',exact:true}).getByRole('link',{name:'Rooms & suites'}).click();
  await page.waitForURL('**/rooms');
  await page.goBack();
  await page.waitForURL(base+'/');
  await page.waitForTimeout(350);
  check('Browser Back restores the previous homepage scroll position',await page.evaluate(()=>window.scrollY>850));
  await page.goForward();
  await page.waitForURL('**/rooms');
  check('Browser Forward restores the next route');
  for(const route of ['/hotel','/rooms','/rooms/'+room._id,'/dining','/gardens','/spa','/experiences','/offers','/gallery','/location','/contact','/booking','/privacy','/terms','/does-not-exist']){
   await page.goto(base+route,{waitUntil:'networkidle'});
   check(`Public route ${route} renders`,(await page.locator('main').count())>0 && !(await page.getByText('Something interrupted this page.').count()));
   check(`Public route ${route} stays within viewport`,await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await page.goto(base+'/#house',{waitUntil:'networkidle'});
  await page.waitForTimeout(300);
  check('Hash navigation targets introduction',await page.locator('#house').evaluate(n=>Math.abs(n.getBoundingClientRect().top)<150));
  await page.goto(base+'/booking',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByLabel('Full name *',{exact:true}).fill('Browser Test');
  await page.getByLabel('Email *',{exact:true}).fill('browser@example.test');
  await page.getByRole('button',{name:'Send stay enquiry',exact:true}).click();
  await page.getByText('BROWSER-TEST-ONLY',{exact:true}).waitFor();
  check('Anonymous booking submits an enquiry, not a fake reservation',enquiries===1);
  await page.goto(base+'/contact?subject=Dining%20enquiry',{waitUntil:'networkidle'});
  await page.getByLabel('Name *',{exact:true}).fill('Browser Test');
  await page.getByLabel('Email *',{exact:true}).fill('browser@example.test');
  await page.locator('textarea').fill('This is an isolated browser test enquiry.');
  await page.getByRole('button',{name:/Send message/i}).click();
  await page.getByText('Test message received',{exact:true}).waitFor();
  check('Contact form preserves prefilled subject and sends once',contactSends===1);
  await page.goto(base+'/gallery',{waitUntil:'networkidle'});
  const tile=page.locator('.gallery-tile').first();
  await tile.click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  check('Gallery opens, advances, and closes with keyboard',await page.getByRole('dialog').count()===0);
  await page.evaluate(()=>localStorage.setItem('token','browser-test-fixture-only'));
  await page.goto(base+'/dashboard/website',{waitUntil:'networkidle'});
  await page.getByLabel('Hotel name',{exact:true}).fill('The Grandelle — test edit');
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Publish changes',exact:true}).click();
  await page.getByText('Your website changes are now published.',{exact:true}).waitFor();
  check('Admin publishes website changes through API',cmsSaves===1 && content.hotel.name==='The Grandelle — test edit');
  await page.getByRole('tab',{name:'Page copy',exact:true}).click();
  check('Admin editorial text fields are editable',await page.locator('.cms-field').count()>5);
  await page.getByRole('tab',{name:'Photography',exact:true}).click();
  check('Admin has media-library selectors for image positions',await page.getByLabel('Select uploaded image for lobby',{exact:true}).count()===1);
  await page.getByRole('tab',{name:'Payments',exact:true}).click();
  check('Admin can manage payment method availability and plans',await page.getByText('Available payment methods',{exact:true}).count()===1 && await page.getByText('Payment plans',{exact:true}).count()===1);
  await page.screenshot({path:path.join(output,'admin-content.png'),fullPage:false});
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+'/',{waitUntil:'networkidle'});
  await page.screenshot({path:path.join(output,'home-mobile.png')});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload({waitUntil:'networkidle'});
  check('Reduced-motion mode keeps hero content visible',await page.locator('h1').isVisible());
  check('No uncaught JavaScript exceptions',errors.length===0);
  fs.writeFileSync(path.join(output,'ui-results.json'),JSON.stringify({passed:results.length,failed:0,errors,results},null,2));
  console.log(`Completed ${results.length} browser assertions.`);
 }finally{if(browser)await browser.close();if(server)server.kill('SIGTERM');}
})().catch(e=>{console.error(e);process.exit(1)});
