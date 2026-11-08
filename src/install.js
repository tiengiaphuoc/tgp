let promptEvent=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const embedded=/FBAN|FBAV|Instagram|Zalo|Line\//i.test(navigator.userAgent);
const android=/Android/i.test(navigator.userAgent);
const root=new URL('../',import.meta.url);
const dialog=document.createElement('dialog');dialog.className='moc-install-dialog';dialog.setAttribute('aria-labelledby','moc-install-title');
dialog.innerHTML=`<button type="button" class="moc-install-close" aria-label="Đóng">×</button><p>MỘCCEUTICS CARE</p><h2 id="moc-install-title">Mang Mộc về điện thoại</h2><div data-install-help></div><button type="button" data-install-native hidden>Cài Mộcceutics</button><p data-install-status role="status"></p><p><a href="${new URL('install.html',root)}">Mã QR & hướng dẫn đầy đủ</a></p>`;
document.body.append(dialog);
function paint(){const help=dialog.querySelector('[data-install-help]');dialog.querySelector('[data-install-native]').hidden=!promptEvent||standalone();
 help.innerHTML=standalone()?'<p>Mộcceutics đang mở ở chế độ ứng dụng. Bạn có thể dùng icon trên màn hình chính để mở lại.</p>':embedded?'<p>Bạn đang mở trong ứng dụng khác. Chọn menu ⋯ → mở bằng Safari (iPhone) hoặc Chrome (Android), rồi thêm vào màn hình chính.</p>':ios?'<ol><li>Mở trang này bằng <strong>Safari</strong>.</li><li>Chạm nút <strong>Chia sẻ</strong> (ô vuông có mũi tên lên).</li><li>Chọn <strong>Thêm vào Màn hình chính</strong> → <strong>Thêm</strong>. Bật “Mở dưới dạng ứng dụng web” nếu có.</li></ol>':android?'<p>Chọn “Cài Mộcceutics” nếu nút xuất hiện. Hoặc trong Chrome, mở menu ⋮ → <strong>Cài đặt ứng dụng / Thêm vào màn hình chính</strong> → xác nhận.</p>':'<p>Mở link bằng Chrome hoặc Edge, chọn biểu tượng cài đặt trên thanh địa chỉ hoặc menu → Cài đặt ứng dụng. Bạn cũng có thể quét QR bằng điện thoại.</p>';
}
function open(){paint();dialog.querySelector('[data-install-status]').textContent='';if(!dialog.open)dialog.showModal();}
const entry=document.createElement('button');entry.type='button';entry.className='moc-install-link';entry.textContent='＋ Cài app vào điện thoại';entry.hidden=standalone();entry.onclick=open;if(!document.querySelector('[data-install-open]'))document.body.append(entry);
dialog.querySelector('.moc-install-close').onclick=()=>dialog.close();
document.querySelectorAll('[data-install-open]').forEach(button=>button.addEventListener('click',open));
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;paint();});
window.addEventListener('appinstalled',()=>{promptEvent=null;entry.hidden=true;paint();dialog.querySelector('[data-install-status]').textContent='Đã cài Mộcceutics. Bạn có thể mở từ icon trên màn hình chính.';});
dialog.querySelector('[data-install-native]').onclick=async()=>{if(!promptEvent)return;const event=promptEvent;promptEvent=null;try{await event.prompt();const result=await event.userChoice;dialog.querySelector('[data-install-status]').textContent=result.outcome==='accepted'?'Đã xác nhận. Điện thoại đang hoàn tất cài đặt.':'Bạn có thể cài lại từ menu trình duyệt bất cứ lúc nào.';}catch{dialog.querySelector('[data-install-status]').textContent='Hãy cài từ menu trình duyệt theo hướng dẫn ở trên.';}paint();};
if('serviceWorker' in navigator&&window.isSecureContext)navigator.serviceWorker.register(new URL('sw.js',root),{scope:root.pathname,updateViaCache:'none'}).catch(()=>{});
