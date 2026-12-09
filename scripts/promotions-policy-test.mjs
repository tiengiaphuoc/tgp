import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const {PGlite}=await import(process.env.MOC_PGLITE_PATH||'@electric-sql/pglite');const db=new PGlite();const admin='11111111-1111-4111-8111-111111111111',user='22222222-2222-4222-8222-222222222222';
try{await db.exec("create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth to authenticated,anon;");for(const file of ['setup.sql','promotions.sql','promotions.sql'])await db.exec(await readFile(new URL('../supabase/'+file,import.meta.url),'utf8'));await db.query('insert into auth.users values($1),($2)',[admin,user]);await db.query('insert into moc_admins values($1)',[admin]);const as=async(id,role='authenticated')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role '+role);};
await as(admin);for(const [title,status,start,end]of [['Active','published','2000-01-01','2099-12-31'],['Draft','draft','2000-01-01','2099-12-31'],['Hidden','hidden','2000-01-01','2099-12-31'],['Expired','published','2000-01-01','2000-12-31'],['Future','published','2099-01-01','2099-12-31']])await db.query('insert into promotions(title,body,status,starts_on,ends_on)values($1,$2,$3,$4,$5)',[title,'Điều kiện ưu đãi thử nghiệm',status,start,end]);assert.equal((await db.query('select * from promotions')).rows.length,5);await assert.rejects(db.exec("insert into promotions(title,body,starts_on,ends_on)values('Invalid','Some valid content','2026-02-10','2026-02-01')"));
await as(user);assert.deepEqual((await db.query('select title from promotions')).rows.map(r=>r.title),['Active']);await assert.rejects(db.exec("insert into promotions(title,body,starts_on,ends_on)values('Spoof','Fake offer details','2000-01-01','2099-01-01')"));assert.equal((await db.query("update promotions set status='hidden' returning id")).rows.length,0);assert.equal((await db.query('delete from promotions returning id')).rows.length,0);
await as('','anon');assert.deepEqual((await db.query('select title from promotions')).rows.map(r=>r.title),['Active']);
await as(admin);await db.exec("update promotions set status='hidden' where title='Active'");await as('','anon');assert.equal((await db.query('select * from promotions')).rows.length,0);
await db.exec('reset role');
for(const file of ['promotion-images.sql','promotion-images.sql'])await db.exec(await readFile(new URL('../supabase/'+file,import.meta.url),'utf8'));
assert.equal((await db.query('select * from promotions')).rows.length,5);
await as(admin);
const poster='data:image/png;base64,YQ==';
const insertPoster=(title,status,image,alt)=>db.query(
 "insert into promotions(title,body,starts_on,ends_on,status,image_data,image_alt) values($1,'','2000-01-01','2099-12-31',$2,$3,$4)",
 [title,status,image,alt]);
await insertPoster('Poster active','published',poster,'Ưu đãi cho khách');
await insertPoster('Poster draft','draft',poster,'Nội dung chưa công bố');
await assert.rejects(insertPoster('Poster bad','published','data:image/svg+xml;base64,YQ==','Ảnh không hợp lệ'));
await assert.rejects(insertPoster('Poster no alt','draft',poster,''));
await as('','anon');
assert.deepEqual((await db.query('select title,image_data from promotions')).rows,[{title:'Poster active',image_data:poster}]);
console.log('PROMOTIONS_POLICY_PASS: anonymous/date-limited reads, drafts and hidden/expired/future content private, customer writes denied, admin publication/withdrawal, date validation and idempotent migration; real PostgreSQL fixture.');
}finally{await db.close();}
