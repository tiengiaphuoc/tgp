const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const codeMessages={activated:'Mã hợp lệ · đã kích hoạt quyền sử dụng miễn phí.',already_owned:'Mã này đã được kích hoạt cho hồ sơ của bạn.',invalid:'Mã không có trong bộ mã của Mộcceutics.',used:'Mã đã được hồ sơ khác sử dụng.',disabled:'Mã đã bị tạm khóa.',expired:'Mã đã hết hạn kích hoạt.',rate_limited:'Bạn đã thử nhiều lần. Vui lòng chờ 15 phút rồi thử lại.',profile_required:'Cần lưu hồ sơ trước khi kích hoạt mã.',email_required:'Cần xác nhận email và lưu hồ sơ trước khi kích hoạt mã.'};
export function normalizeProductCode(value){return String(value||'').trim().toUpperCase();}
export function createProductAccess(getState,sync,onRedeemed){let result=null,busy=false,message='',alive=true;
 function status(){return message||(!sync.configured?'Chưa thể xác thực mã: cơ sở dữ liệu chung chưa được kết nối.':'Mã chưa được xác thực. Bấm kiểm tra để kích hoạt ưu đãi.');}
 function paint(){if(!alive)return;document.querySelectorAll('[data-code-status]').forEach(e=>e.textContent=status());document.querySelectorAll('[data-code-expiry]').forEach(e=>{e.textContent=result?.valid_until?'Quyền miễn phí đến '+new Date(result.valid_until).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})+(new Date(result.valid_until)<=new Date()?' · đã hết hạn':''):'';});document.querySelectorAll('[data-code-activate],[data-points-submit]').forEach(e=>e.disabled=busy||!sync.configured);}
 async function activate(value=getState().profile?.productCode){
  if(!alive||busy||!sync.configured)return false;
  const code=normalizeProductCode(value);
  if(!code){message='Bạn nhập mã sản phẩm để kích hoạt ưu đãi nhé.';paint();return false;}
  if(!/^[A-Z0-9-]{8,64}$/.test(code)){message='Mã cần 8–64 chữ cái, số hoặc dấu gạch ngang.';paint();return false;}
  busy=true;
  message='Đang kiểm tra mã trên hệ thống…';
  paint();
  try{
   const data=await sync.redeemCode(code);
   if(!alive)return false;
   message=codeMessages[data.status]||'Chưa xác nhận được trạng thái mã.';
   if(data.status==='already_owned'){
    result=data;
    message='Mã này đã được sử dụng trên hồ sơ của bạn. Điểm chỉ được cộng một lần.';
    await onRedeemed?.();
    return true;
   }
   if(data.status!=='activated')return false;
   result=data;
   if(data.points_earned>0)message+=' Đã cộng '+data.points_earned+' điểm.';
   if(data.points_earned===0)message='Mã hợp lệ. Mộcceutics cần xác nhận dung tích chai trước khi cộng điểm.';
   await onRedeemed?.();
   return true;
  }catch(error){message=error.message||'Chưa kết nối được để kiểm tra mã. Vui lòng thử lại.';return false;}
  finally{busy=false;paint();}
 }
 return {destroy(){alive=false;result=null;message='';},field(){return `<label>Mã sản phẩm <small>· nếu có</small><input name="productCode" maxlength="64" autocomplete="off" spellcheck="false" placeholder="Nhập mã trên sản phẩm / thẻ ưu đãi" value="${esc(getState().profile?.productCode||'')}"></label><p class="product-code-help">Nhập mã mới để dùng app miễn phí trong tháng kích hoạt và tích điểm theo dung tích chai. Mã gồm 8–64 chữ cái, số hoặc dấu gạch ngang; không phải số lô. Chỉ được xác nhận sau khi kiểm tra trên hệ thống.</p>`;},
 html(){return `<section class="card product-access"><span class="eyebrow">ƯU ĐÃI TỪ SẢN PHẨM</span><h2>Mã sản phẩm & quyền sử dụng</h2><p>Mã đã lưu: <b>${esc(getState().profile?.productCode||'Chưa nhập mã')}</b>. Bạn có thể nhập hoặc sửa mã trong mục Cá nhân, sau đó bấm Lưu thay đổi.</p><p role="status" data-code-status>${esc(status())}</p><p data-code-expiry>${result?.valid_until?esc('Quyền miễn phí đến '+new Date(result.valid_until).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})):''}</p><button type="button" class="btn outline" data-code-activate ${!sync.configured||busy?'disabled':''}>Kiểm tra mã & kích hoạt ưu đãi</button><p class="product-code-help">Mỗi mã dùng một lần cho một hồ sơ. Mỗi tháng dùng miễn phí khi nhập mã mới hợp lệ trong tháng. Gói thuê bao dành cho tháng không có mã có giá 99.000đ/tháng; thanh toán trên app chưa mở.</p></section>`;},
 pointsForm(){return `<form class="product-access" data-points-form><label>Mã tích điểm<input name="pointsCode" maxlength="64" autocomplete="off" spellcheck="false" placeholder="Nhập mã trên chai hoặc thẻ đi kèm" required></label><p class="product-code-help">Mỗi mã chỉ cộng điểm một lần. Hệ thống kiểm tra mã và dung tích do Mộcceutics khai báo.</p><button class="btn outline" data-points-submit ${!sync.configured||busy?'disabled':''}>Kiểm tra và cộng điểm</button><p role="status" data-code-status>${esc(status())}</p></form>`;},
 bindPointsForm(){
  const form=document.querySelector('[data-points-form]');
  if(!form)return;
  form.onsubmit=async event=>{
   event.preventDefault();
   const input=form.elements.namedItem('pointsCode');
   const entered=input.value;
   if(await activate(entered)&&input.value===entered)input.value='';
  };
 },
 activate,
 async refresh(){if(!alive)return;try{const data=await sync.entitlement();if(!alive)return;if(data?.valid_until){result=data;message=new Date(data.valid_until)>new Date()?'Đã xác nhận quyền sử dụng miễn phí trên hệ thống.':'Thời gian sử dụng miễn phí đã hết.';paint();}}catch{message='Chưa lấy được quyền sử dụng từ hệ thống. Vui lòng thử lại.';paint();}}
 };
}
