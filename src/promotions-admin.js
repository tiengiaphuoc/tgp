import {PROMOTIONS_KEY,PROMOTION_IMAGE_LIMIT,PROMOTION_IMAGE_TYPES,esc,validatePromotion,vietnamDate,promotionCards,readPromotionDrafts} from './promotions.js?v=promotion-poster-43';
export function mountPromotionsAdmin(root,client=null){
 let rows=[],offset=0,selected=null,dirty=false;
 root.innerHTML=`<section class="card promotions-admin"><span class="eyebrow">NỘI DUNG TAB SẢN PHẨM</span><h1>Quản lý khuyến mãi</h1><p>${client?'Đã kết nối quản trị chung. Bấm Xuất bản để đưa chương trình lên tab Sản phẩm trong thời gian áp dụng.':'Chưa kết nối cơ sở dữ liệu. Lưu nháp chỉ nằm trên trình duyệt này; chưa cập nhật app cho khách hàng.'}</p>${!client?'<div class="promotion-notice"><b>Để cập nhật cho khách:</b> <a href="./admin.html#promotions">mở trang quản trị đã kết nối</a> hoặc <a href="./database-setup.html">thiết lập Supabase</a>. Trong lúc chờ, bạn có thể soạn, xem trước và xuất tệp để xuất bản thủ công. Chọn trạng thái Công bố rồi lưu để chương trình có trong tệp xuất; bản nháp/ẩn không được xuất.</div>':''}<div class="micro-actions"><button class="btn primary" data-promo-new>Tạo chương trình</button><button class="btn outline" data-promo-reload>Làm mới danh sách</button>${!client?'<a class="btn outline" href="./?preview=promotions#product" target="_blank" rel="noopener">Xem trước trên app</a><button class="btn outline" data-promo-export>Xuất promotions.json</button><label class="promo-import">Nhập tệp khuyến mãi<input type="file" accept="application/json,.json" data-promo-import></label>':''}</div><p role="status" data-promo-status></p><div class="promo-admin-list"></div>${client?'<div class="micro-actions"><button class="text-btn" data-promo-prev>Trang trước</button><button class="text-btn" data-promo-next>Trang sau</button></div>':''}<div data-promo-editor></div></section>`;
 const panel=root.firstElementChild;
 const status=text=>{if(panel.isConnected)root.querySelector('[data-promo-status]').textContent=text;};
 const leave=()=>!dirty||confirm('Bạn đang có nội dung chưa lưu. Bỏ thay đổi để tiếp tục?');
 function persist(){localStorage.setItem(PROMOTIONS_KEY,JSON.stringify(rows));}
 function list(){root.querySelector('.promo-admin-list').innerHTML=rows.map(r=>`<button type="button" data-promo-edit="${esc(r.id)}"><b>${esc(r.title)}</b><span>${({draft:'Bản nháp',published:'Công bố',hidden:'Ẩn'})[r.status]} · ${r.starts_on} → ${r.ends_on}${r.status==='published'?(r.ends_on<vietnamDate()?' · Đã hết hạn':r.starts_on>vietnamDate()?' · Sắp diễn ra':' · Đang áp dụng'):''}</span></button>`).join('')||'<p>Chưa có chương trình nào. Bấm “Tạo chương trình” để bắt đầu.</p>';root.querySelectorAll('[data-promo-edit]').forEach(b=>b.onclick=()=>{if(leave())edit(rows.find(r=>r.id===b.dataset.promoEdit));});if(client){root.querySelector('[data-promo-prev]').disabled=offset===0;root.querySelector('[data-promo-next]').disabled=rows.length<100;}}
 async function load(){status('Đang tải…');try{if(client)rows=(await client.listPromotions(offset)).map(validatePromotion);else{const drafts=readPromotionDrafts();if(drafts)rows=drafts;else{const r=await fetch('./content/promotions.json',{cache:'no-store'});if(!r.ok)throw Error();rows=(await r.json()).promotions.map(validatePromotion);}}if(!panel.isConnected)return;list();status(client?'Đã tải danh sách từ hệ thống chung.':'Nội dung đang lưu trên thiết bị; chưa gửi cho khách.');}catch{status('Chưa tải được danh sách. Kiểm tra kết nối và SQL khuyến mãi.');}}
 function edit(row){selected=row?.id||crypto.randomUUID();dirty=false;const r=row||{title:'',body:'',starts_on:vietnamDate(),ends_on:vietnamDate(),status:'draft',cta_text:'',cta_url:''};const target=root.querySelector('[data-promo-editor]');target.innerHTML=`<form id="promotion-form"><h2>${row?'Chỉnh sửa chương trình':'Chương trình mới'}</h2><label>Tên chương trình<input name="title" minlength="3" maxlength="180" value="${esc(r.title)}" required></label><label>Nội dung & điều kiện áp dụng<textarea name="body" maxlength="4000" placeholder="Ưu đãi gì, áp dụng cho ai/sản phẩm nào, cách nhận và điều kiện giới hạn…">${esc(r.body)}</textarea></label><fieldset class="promo-poster-field"><legend>Ảnh thiết kế sẵn</legend><label>Chọn ảnh từ thiết bị<input type="file" accept="image/jpeg,image/png,image/webp" data-promo-image></label><p>JPG, PNG hoặc WebP · tối đa 1 MB. Có thể dùng ảnh thay cho phần nội dung chữ.</p><label data-promo-alt>Mô tả ảnh cho người dùng trình đọc màn hình<input name="image_alt" maxlength="180" value="${esc(r.image_alt||'')}" placeholder="Ví dụ: Mua hai chai 100 ml, tặng một chai 20 ml"></label><img class="promotion-poster" data-promo-image-preview alt="" hidden><button class="text-btn" type="button" data-promo-remove-image hidden>Bỏ ảnh</button></fieldset><div class="promo-form-dates"><label>Từ ngày<input name="starts_on" type="date" value="${r.starts_on}" required></label><label>Đến hết ngày<input name="ends_on" type="date" value="${r.ends_on}" required></label></div><p>Tính theo ngày tại Việt Nam. Chỉ chương trình Công bố trong thời gian áp dụng mới hiển thị cho khách.</p><label>Trạng thái<select name="status"><option value="draft" ${r.status==='draft'?'selected':''}>Bản nháp</option><option value="published" ${r.status==='published'?'selected':''}>Công bố</option><option value="hidden" ${r.status==='hidden'?'selected':''}>Ẩn</option></select></label><label>Tên nút · tùy chọn<input name="cta_text" maxlength="60" value="${esc(r.cta_text)}" placeholder="Ví dụ: Nhận ưu đãi"></label><label>Liên kết HTTPS · tùy chọn<input name="cta_url" type="url" maxlength="1000" value="${esc(r.cta_url)}" placeholder="https://…"></label><p role="status" data-promo-form-status></p><a href="./supabase/promotion-images.sql" download data-promo-image-sql hidden>Tải SQL ảnh khuyến mãi</a><div class="micro-actions"><button class="btn ${client?'outline':'primary'}" type="submit">${client?'Lưu thay đổi':'Lưu nháp trên thiết bị'}</button>${client?'<button class="btn primary" type="submit" data-promo-publish>Xuất bản</button>':''}<button class="btn outline" type="button" data-promo-preview>Xem trước nội dung</button>${row?'<button class="text-btn" type="button" data-promo-delete>Xóa chương trình</button>':''}</div><div data-promo-preview-output></div></form>`;
 const form=target.querySelector('form');
 const message=(text,showImageSetup=false)=>{
  form.querySelector('[data-promo-form-status]').textContent=text;
  form.querySelector('[data-promo-image-sql]').hidden=!showImageSetup;
 };
 form.oninput=()=>{dirty=true;};
 const picker=form.querySelector('[data-promo-image]'),poster=form.querySelector('[data-promo-image-preview]');
 const alt=form.elements.namedItem('image_alt'),remove=form.querySelector('[data-promo-remove-image]');
 const submit=form.querySelector('[type=submit]'),preview=form.querySelector('[data-promo-preview]');
 let image=r.image_data||'',imageChanged=false,imagePending=false;
 function showImage(){
  poster.hidden=remove.hidden=alt.disabled=!image;
  alt.required=Boolean(image);
  alt.closest('label').hidden=!image;
  if(image)poster.src=image;else poster.removeAttribute('src');
 }
 function setBusy(value){
  for(const button of form.querySelectorAll('[type=submit]'))button.disabled=value;
  preview.disabled=picker.disabled=remove.disabled=value;
 }
 showImage();
 picker.onchange=async()=>{
  const file=picker.files[0];
  if(!file)return;
  if(!PROMOTION_IMAGE_TYPES.includes(file.type)||file.size<1||file.size>PROMOTION_IMAGE_LIMIT){
   message('Chọn ảnh JPG, PNG hoặc WebP không quá 1 MB.');
   picker.value='';
   return;
  }
  imagePending=true;
  setBusy(true);
  try{
   const encoded=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
   });
   const testImage=new Image();
   testImage.src=encoded;
   await testImage.decode();
   image=encoded;
   imageChanged=dirty=true;
   showImage();
   message('Đã nạp ảnh. Thêm mô tả rồi lưu chương trình.');
  }catch{message('Không đọc được ảnh. Hãy chọn một tệp ảnh khác.');}
  finally{picker.value='';imagePending=false;setBusy(false);}
 };
 remove.onclick=()=>{image='';alt.value='';imageChanged=dirty=true;showImage();message('Ảnh sẽ được bỏ khi bạn lưu.');};
 const payload=(publish=false)=>{
  const fields=Object.fromEntries(new FormData(form));
  if(publish)fields.status='published';
  delete fields.image_alt;
  if(image||imageChanged||'image_data' in r){fields.image_data=image;fields.image_alt=image?alt.value.trim():'';}
  return validatePromotion({id:selected,...fields});
 };

 form.querySelector('[data-promo-preview]').onclick=()=>{if(!form.reportValidity())return;try{const r=payload();form.querySelector('[data-promo-preview-output]').innerHTML='<p class="promotion-notice">Xem trước nội dung · chưa thay đổi trạng thái hay xuất bản.</p>'+promotionCards([r]);}catch(e){message(e.message);}};
 form.onsubmit=async event=>{
  event.preventDefault();
  if(imagePending||submit.disabled)return;
  const publish=Boolean(client&&event.submitter?.hasAttribute('data-promo-publish'));
  let promotion;
  try{promotion=payload(publish);}catch(error){message(error.message);return;}
  const today=vietnamDate();
  if(publish&&promotion.ends_on<today){
   message('Ngày kết thúc đã qua. Chọn thời gian mới trước khi xuất bản.');
   return;
  }
  setBusy(true);
  try{
   if(client){
    await client.savePromotion(promotion);
    dirty=false;
    form.elements.namedItem('status').value=promotion.status;
    if(promotion.status!=='published')message('Đã lưu trên hệ thống. Chương trình chưa hiển thị cho khách.');
    else if(promotion.starts_on>today)message('Đã xuất bản. Chương trình sẽ hiển thị từ '+promotion.starts_on.split('-').reverse().join('/')+' theo giờ Việt Nam.');
    else if(promotion.ends_on<today)message('Đã lưu. Chương trình đã hết hạn.');
    else message('Đã xuất bản. Khách có thể xem trong tab Sản phẩm.');
    await load();
   }else{
    const previous=rows;
    rows=rows.filter(row=>row.id!==promotion.id).concat(promotion);
    try{persist();}catch(error){rows=previous;throw error;}
    dirty=false;
    list();
    message('Đã lưu trên thiết bị. CHƯA cập nhật cho khách. Mở quản trị đã kết nối hoặc xuất tệp theo hướng dẫn.');
   }
  }catch(error){
   if(!client){
    message(error.name==='QuotaExceededError'
     ?'Bộ nhớ lưu bản nháp trên trình duyệt đã đầy. Hãy chọn ảnh nhẹ hơn hoặc dùng trang quản trị đã kết nối.'
     :'Trình duyệt chưa lưu được bản nháp trên thiết bị.');
   }else if(error.promotionImageColumnMissing){
    message('Supabase chưa có cột lưu ảnh. Tải tệp SQL bên dưới, chạy một lần trong Supabase SQL Editor rồi thử lại.',true);
   }else if(error.status===401||error.status===403||error.code==='42501'){
    message('Tài khoản chưa có quyền lưu hoặc phiên đã hết hạn. Hãy đăng nhập lại bằng tài khoản quản trị.');
   }else if(error.status===413){
    message('Máy chủ từ chối vì tệp gửi lên quá lớn. Hãy chọn ảnh nhẹ hơn.');
   }else if(error.code==='23514'){
    message('Supabase từ chối nội dung. Kiểm tra ngày áp dụng và nội dung. Nếu chương trình chỉ có ảnh, hãy kiểm tra đã chạy SQL ảnh khuyến mãi.',Boolean(promotion.image_data));
   }else{
    message('Chưa lưu được lên Supabase. Kiểm tra kết nối rồi thử lại'+(error.code?' (mã '+error.code+')':'')+'.');
   }
  }finally{setBusy(false);}
 };
 form.querySelector('[data-promo-delete]')?.addEventListener('click',async e=>{if(!confirm('Xóa chương trình này? Bạn có thể chọn trạng thái Ẩn nếu chỉ muốn ngừng hiển thị.'))return;e.target.disabled=true;try{if(client)await client.deletePromotion(selected);else{const old=rows;rows=rows.filter(r=>r.id!==selected);try{persist();}catch(error){rows=old;throw error;}}dirty=false;target.innerHTML='';await load();}catch{message('Chưa xóa được chương trình.');e.target.disabled=false;}});
 target.scrollIntoView({block:'start',behavior:'smooth'});
 }
 root.querySelector('[data-promo-new]').onclick=()=>{if(leave())edit();};root.querySelector('[data-promo-reload]').onclick=()=>{if(leave()){dirty=false;root.querySelector('[data-promo-editor]').innerHTML='';load();}};
 if(client){root.querySelector('[data-promo-prev]').onclick=()=>{if(leave()){offset=Math.max(0,offset-100);root.querySelector('[data-promo-editor]').innerHTML='';dirty=false;load();}};root.querySelector('[data-promo-next]').onclick=()=>{if(leave()){offset+=100;root.querySelector('[data-promo-editor]').innerHTML='';dirty=false;load();}};}
 else{root.querySelector('[data-promo-export]').onclick=()=>{if(dirty){status('Hãy lưu nội dung đang sửa trước khi xuất tệp.');return;}const data={schemaVersion:1,promotions:rows.filter(r=>r.status==='published')};if(!data.promotions.length&&!confirm('Không có chương trình chọn Công bố. Tệp xuất sẽ trống và gỡ mọi khuyến mãi nếu thay lên app. Tiếp tục xuất tệp trống?'))return;const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='promotions.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Đã tải tệp, CHƯA xuất bản. Thay đúng content/promotions.json trên GitHub và Commit changes để cập nhật cho khách. Chỉ xuất chương trình chọn Công bố; không gồm bản nháp/ẩn.');};root.querySelector('[data-promo-import]').onchange=async e=>{const file=e.target.files[0];if(!file||!leave())return;try{if(file.size>5000000)throw Error();const data=JSON.parse(await file.text());if(data.schemaVersion!==1||!Array.isArray(data.promotions))throw Error();const imported=data.promotions.map(validatePromotion);if(new Set(imported.map(r=>r.id)).size!==imported.length)throw Error();if(!confirm('Thay danh sách trên thiết bị bằng nội dung tệp? Chưa thay đổi nội dung công khai.'))return;localStorage.setItem(PROMOTIONS_KEY,JSON.stringify(imported));rows=imported;dirty=false;root.querySelector('[data-promo-editor]').innerHTML='';list();status('Đã nhập tệp trên thiết bị. Chưa xuất bản.');}catch{status('Tệp khuyến mãi không hợp lệ hoặc không lưu được. Danh sách cũ được giữ.');}finally{e.target.value='';}};}
 load();
 return {leaveView:leave};
}
