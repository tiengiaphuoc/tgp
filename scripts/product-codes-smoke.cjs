const {chromium}=require(process.env.MOC_PLAYWRIGHT_PATH||'playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.MOC_CHROME_PATH||undefined,args:['--no-sandbox']});try{const base=process.env.MOC_APP_URL||'http://localhost:3000/';const codes=new Map(),profiles=new Map(),grants=new Map();let signupCount=0;
 async function context(){const c=await browser.newContext({viewport:{width:390,height:844}});await c.route('**/src/cloud-config.js*',r=>r.fulfill({contentType:'text/javascript',body:"export const cloudConfig={enabled:true,url:'https://fixture.supabase.co',publishableKey:'sb_publishable_fixture',emailVerificationRequired:false};"}));await c.route('https://fixture.supabase.co/**',async r=>{const req=r.request(),url=new URL(req.url()),method=req.method(),input=req.postDataJSON?.(),token=req.headers().authorization||'',uid=token.replace('Bearer ','');let body=null,status=200;
 if(url.pathname.endsWith('/signup')){signupCount++;const id='customer-'+signupCount;body={access_token:id,refresh_token:'fixture',expires_in:3600,user:{id}};}
 else if(url.pathname.endsWith('/token'))body={access_token:'admin',refresh_token:'fixture',expires_in:3600,user:{id:'admin'}};
 else if(url.pathname.endsWith('/is_moc_admin'))body=uid==='admin';
 else if(url.pathname.endsWith('/customer_profiles')&&method==='POST'){profiles.set(input.id,input);status=204;}
 else if(url.pathname.endsWith('/customer_profiles'))body=[...profiles.values()];
 else if(url.pathname.endsWith('/import_product_codes_bottles')){let created=0;for(const code of input.codes){if(!codes.has(code)){codes.set(code,{code,bottle_ml:input.volume_ml,enabled:true,product_redemptions:[]});created++;}}body={created,skipped:input.codes.length-created};}
 else if(url.pathname.endsWith('/product_codes'))body=[...codes.values()].map(row=>({...row,product_redemptions:row.product_redemptions[0]||null}));
 else if(url.pathname.endsWith('/check_product_code')){const code=codes.get(input.input_code);body={status:!code?'not_found':code.product_redemptions.length?'used':'available',gift_days:code?.gift_days};}
 else if(url.pathname.endsWith('/redeem_product_code')){
  const code=codes.get(input.input_code), redemption=code?.product_redemptions[0];
  if(!code)body={status:'invalid'};
  else if(redemption)body=redemption.user_id===uid?{status:'already_owned',valid_until:grants.get(uid)}:{status:'used'};
  else{
   const until=grants.get(uid)||new Date(Date.now()+86400000).toISOString();
   const points=code.bottle_ml===20?1:3;
   grants.set(uid,until);
   body={status:'activated',valid_until:until,points_earned:points};
   code.product_redemptions=[{user_id:uid,granted_until:until,reward_points:points}];
  }
 }
 else if(url.pathname.endsWith('/microscopy_eligibility')){
  const points=[...codes.values()].flatMap(code=>code.product_redemptions).filter(row=>row.user_id===uid).reduce((total,row)=>total+row.reward_points,0);
  body={enabled:true,points,points_to_next:12-points%12,remaining:Math.floor(points/12)};
 }
 else if(url.pathname.endsWith('/microscopy_requests'))body=[];
 else if(url.pathname.endsWith('/product_entitlements'))body=grants.has(uid)?[{valid_until:grants.get(uid)}]:[];
 else if(url.pathname.endsWith('/customer_notes'))body=[];else status=404;
 return r.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:status===204?'':JSON.stringify(body)});});return c;}
 const admin=await context(),a=await admin.newPage();await a.goto(new URL('admin.html#live',base).href);await a.locator('#live-login [name="email"]').fill('admin@example.com');await a.locator('#live-login [name="password"]').fill('fixture');await a.locator('#live-login button').click();await a.waitForSelector('#live-codes');await a.locator('#live-codes').click();await a.locator('#code-import [name="codes"]').fill('MOC-PRINT-001\nMOC-PRINT-002');await a.locator('#code-import [name="volume"]').selectOption('100');await a.locator('#code-import .btn').click();await a.waitForFunction(()=>document.querySelector('#code-admin-status').textContent.includes('Đã thêm 2'));await a.locator('#code-check input').fill('moc-print-001');await a.locator('#code-check button').click();await a.waitForFunction(()=>document.querySelector('#code-admin-status').textContent.includes('Hợp lệ'));
 const customer=await context(),p=await customer.newPage();await p.goto(base,{waitUntil:'networkidle'});await p.locator('#welcome-form [name="name"]').fill('Thảo');await p.locator('[name="productCode"]').fill('moc-print-001');await p.locator('[name="cloudConsent"]').check();await p.locator('#welcome-form [name="email"]').fill('thao@example.com');await p.locator('#welcome-form button').click();assert.equal(await p.locator('.product-access').count(),0);await p.locator('.avatar').click();await p.waitForFunction(()=>document.querySelector('[data-code-status]')?.textContent.includes('Đã cộng 3 điểm'));assert.equal(signupCount,1,'simultaneous profile sync and redemption use one anonymous identity');assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('moc-care')).profile.productCode),'MOC-PRINT-001');assert.match(await p.locator('[data-code-expiry]').textContent(),/Quyền miễn phí đến/);await p.reload();await p.waitForFunction(()=>document.querySelector('[data-code-status]')?.textContent.includes('Đã xác nhận'));assert.equal(grants.size,1);
 await a.locator('#code-check input').fill('MOC-PRINT-001');await a.locator('#code-check button').click();await a.waitForFunction(()=>document.querySelector('#code-admin-status').textContent.includes('Đã sử dụng'));await a.locator('#code-refresh').click();await a.waitForFunction(()=>document.querySelector('#code-rows').textContent.includes('Đã sử dụng'));
 const other=await context(),q=await other.newPage();await q.goto(base,{waitUntil:'networkidle'});await q.locator('#welcome-form [name="name"]').fill('An');await q.locator('[name="productCode"]').fill('MOC-PRINT-001');await q.locator('[name="cloudConsent"]').check();await q.locator('#welcome-form [name="email"]').fill('an@example.com');await q.locator('#welcome-form button').click();await q.locator('.avatar').click();await q.waitForFunction(()=>document.querySelector('[data-code-status]')?.textContent.includes('hồ sơ khác'));assert.equal(grants.size,1);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.goto(base+'?points=1#progress');
 const form=p.locator('[data-points-form]'),input=form.getByRole('textbox',{name:'Mã tích điểm'});
 const submit=form.getByRole('button',{name:'Kiểm tra và cộng điểm'});
 const feedback=form.getByRole('status');
 await p.locator('.micro-total').getByText('3 điểm',{exact:true}).waitFor();
 await input.fill('MOC-INVALID-001');
 await submit.click();
 await feedback.getByText(/không có trong bộ mã/).waitFor();
 assert.equal(await input.inputValue(),'MOC-INVALID-001');
 assert.match(await p.locator('.micro-total').textContent(),/^3 điểm/);
 await input.fill(' moc-print-002 ');
 await submit.click();
 await feedback.getByText(/Đã cộng 3 điểm/).waitFor();
 await p.locator('.micro-total').getByText('6 điểm',{exact:true}).waitFor();
 assert.equal(await input.inputValue(),'');
 await input.fill('MOC-PRINT-002');
 await submit.click();
 await feedback.getByText(/Điểm chỉ được cộng một lần/).waitFor();
 assert.match(await p.locator('.micro-total').textContent(),/^6 điểm/);
 console.log('PRODUCT_CODES_BROWSER_PASS: admin declares codes/bottle volumes and checks availability, customer profile normalizes code and activates server grant, shared auth identity, reload restores entitlement, second customer cannot reuse, progress form rejects unknown codes and updates points without duplication. API fixtures; SQL policies tested separately.');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
