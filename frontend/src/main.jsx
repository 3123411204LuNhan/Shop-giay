import {ImageChoice,imagePayload} from './image-choice.jsx';
import {VariantCreate,VariantWorkspace} from './variant-create.jsx';
import {StockFilters,emptyStockFilters,matchesStock} from './stock-filters.jsx';
import {normalizeStockPath,stockPath} from './stock-navigation.js';
import {ReportWorkspace} from './report-workspace.jsx';
import React, {useState,useEffect,useCallback,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowUpRight,ArrowRight,ArrowLeft,Search,ShoppingBag,User,Heart,Plus,Minus,X,Check,CheckCircle2,ChevronDown,ChevronRight,SlidersHorizontal,Truck,ShieldCheck,RefreshCw,Star,Package,LayoutDashboard,Boxes,Tags,Ticket,Users,LogOut,Settings,Activity,Eye,EyeOff,Pencil,Menu,RotateCcw,Wallet,Lock,Mail} from 'lucide-react';
import {CheckoutReview,ReceiptWorkspace,ReturnDetail} from './operations.jsx';
import {watchStore} from './watch-store.js';
import {Discover,RunningClub,ProductGrid,defaultFilters,filtersFromUrl,productsUrl} from './storefront.jsx';
import './styles.css';
import './extras.css';
import './storefront.css';
import './staff-account.css';
import {areaForPath,homeForArea} from './session-area.js';
import {readGuestCart,writeGuestCart,clearGuestCart} from './guest-cart.js';
const sessionAccounts={};
const announceSessionChange=area=>{try{localStorage.setItem('sole:session-change',JSON.stringify({area,nonce:crypto.randomUUID()}));}catch{}};

const money=n=>new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(Number(n||0));
const date=s=>s?new Date(s).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'}):'—';
const statuses={GIAO_THAT_BAI:'Giao thất bại',CHO_HOAN_VE:'Chờ hàng hoàn về',DA_NHAN_HOAN:'Đã nhận hàng hoàn',CHUA_GIAO:'Chưa giao',HET_HAN:'Hết hạn',CHO_XAC_NHAN:'Chờ xác nhận',DA_XAC_NHAN:'Đã xác nhận',DANG_CHUAN_BI:'Đang chuẩn bị',DANG_GIAO:'Đang giao',DA_GIAO:'Đã giao',HOAN_THANH:'Hoàn thành',DA_HUY:'Đã hủy',DANG_BAN:'Đang bán',NHAP:'Bản nháp',AN:'Đã ẩn',NGUNG_BAN:'Ngừng bán',DANG_AP_DUNG:'Đang áp dụng',KET_THUC:'Đã kết thúc',HOAT_DONG:'Hoạt động',BI_KHOA:'Bị khóa',CHO_DUYET:'Chờ duyệt',DA_DUYET:'Đã duyệt',TU_CHOI:'Từ chối',DANG_XU_LY:'Đang xử lý',HOAN_TAT:'Hoàn tất',CHO_XU_LY:'Chờ xử lý',THAT_BAI:'Thất bại'};
const roles={CUSTOMER:'Khách hàng',SHOP_MANAGER:'Chủ shop',SYSTEM_ADMIN:'Nhân viên kỹ thuật'};
// Các component React gọi api để gửi yêu cầu tới controller của từng khu vực. Máy chủ kiểm tra lại phiên và vai trò.
async function api(path,body,method=body?'POST':'GET',area=areaForPath(location.pathname)){
 const publicAuth=['/me','/auth/login','/auth/register','/auth/forgot','/auth/verify-otp','/auth/reset'].includes(path);
 const account=publicAuth?null:sessionAccounts[area];
 const multipart=body instanceof FormData;
 const response=await fetch('/api'+path,{method,credentials:'same-origin',headers:{...(!multipart?{'Content-Type':'application/json'}:{}),'X-Sole-Request':'1','X-Sole-Area':area,...(account!=null?{'X-Sole-Account':String(account)}:{})},body:multipart?body:body?JSON.stringify(body):undefined});
 let data;try{data=await response.json();}catch{throw Error('Máy chủ chưa sẵn sàng.');}
 if(response.ok&&account!=null&&sessionAccounts[area]!==account){window.dispatchEvent(new Event('sole:session-changed'));throw Error('Tài khoản đã thay đổi. Dữ liệu của phiên cũ không được sử dụng.');}
 if(!response.ok){if(data.code==='SESSION_CHANGED'||(response.status===401&&account!=null))window.dispatchEvent(new Event('sole:session-changed'));throw Error(data.message||'Không thể hoàn thành yêu cầu.');}return data;
}

const Icon=({icon:I,...p})=><I size={18} strokeWidth={1.7} {...p}/>;
function Badge({value}){return <span className={'badge '+(['DA_HUY','TU_CHOI','BI_KHOA','THAT_BAI'].includes(value)?'red':['HOAN_THANH','HOAT_DONG','DA_XAC_NHAN','DANG_BAN','DANG_AP_DUNG','HOAN_TAT'].includes(value)?'green':'amber')}>{statuses[value]||value}</span>;}
function Empty({text='Chưa có dữ liệu',children}){return <div className="empty"><Package size={36}/><h3>{text}</h3>{children}</div>;}
function Modal({title,children,close,wide=false}){useEffect(()=>{const f=e=>{if(e.key==='Escape')close();};document.addEventListener('keydown',f);const before=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.removeEventListener('keydown',f);document.body.style.overflow=before;};},[]);return <div className="overlay" onClick={close}><section role="dialog" aria-modal="true" aria-label={title} className={'modal '+(wide?'wide':'')} onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>{title}</h2><button className="icon-button" aria-label="Đóng" onClick={close}><X/></button></div>{children}</section></div>;}
function LoginPassword({value,onChange}){
  const [visible,setVisible]=useState(false);
  const id=React.useId();
  const title=visible?'Ẩn mật khẩu':'Hiện mật khẩu';
  return <div><label htmlFor={id}>Mật khẩu</label><div className="login-password">
    <input id={id} type={visible?'text':'password'} autoComplete="current-password" required value={value} onChange={onChange}/>
    <button type="button" aria-label={title} title={title} onClick={()=>setVisible(v=>!v)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
  </div></div>;
}
function Form({fields,initial={},submit,label='Lưu thay đổi',busy=false}){const [values,set]=useState(initial);return <form onSubmit={e=>{e.preventDefault();submit(values);}} className="form">{(typeof fields==='function'?fields(values):fields).map(f=>f.type==='imageChoice'?<ImageChoice key={f.key} label={f.label} original={initial.image} value={values[f.key]} onChange={value=>set({...values,[f.key]:value})}/>:f.loginPassword?<LoginPassword key={f.key} value={values[f.key]??''} onChange={e=>set({...values,[f.key]:e.target.value})}/>:<label key={f.key}>{f.label}{f.optional?<small> (không bắt buộc)</small>:null}{f.options?<select required={!f.optional} value={values[f.key]??''} onChange={e=>set({...values,[f.key]:e.target.value})}><option value="" disabled>Chọn {f.label.toLowerCase()}</option>{f.options.map(o=><option key={o.value??o.id} value={o.value??o.id}>{o.label??o.name}</option>)}</select>:f.type==='textarea'?<textarea required={!f.optional} value={values[f.key]??''} onChange={e=>set({...values,[f.key]:e.target.value})}/>:<input required={!f.optional} type={f.type||'text'} step={f.type==='datetime-local'?1:undefined} min={f.min} max={f.key==='value'&&values.type==='PHAN_TRAM'?100:f.max} minLength={f.minLength} autoComplete={f.autoComplete} maxLength={f.maxLength||1000} placeholder={f.placeholder||''} value={values[f.key]??''} onChange={e=>set({...values,[f.key]:e.target.value})}/>}</label>)}<button disabled={busy} className="button primary" type="submit">{busy?'Đang xử lý…':label}<ArrowRight size={17}/></button></form>;}
const input=(key,label,type,optional=false)=>({key,label,type,optional,min:type==='number'?(['minimum','warning'].includes(key)||key.startsWith('sellable-')?0:1):undefined});
const select=(key,label,obj)=>({key,label,options:Array.isArray(obj)?obj:Object.entries(obj).map(([value,label])=>({value,label}))});
function App(){
 const [user,setUser]=useState(null),[ready,setReady]=useState(false),[page,setPage]=useState(()=>normalizeStockPath(location.pathname+location.search)),[toast,setToast]=useState(''),[auth,setAuth]=useState(null),[cart,setCart]=useState([]),[cartOpen,setCartOpen]=useState(false),[dialog,setDialog]=useState(null),[busy,setBusy]=useState(false);
 const [catalog,setCatalog]=useState({products:[],categories:[],brands:[],sizes:[],colors:[]}),[filters,setFilters]=useState(()=>filtersFromUrl(location.search)),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [storeSettings,setStoreSettings]=useState(null),[selectedPromo,setSelectedPromo]=useState(''),[focusSearch,setFocusSearch]=useState(false);
 const shopPath=page.split('?')[0];
 useEffect(()=>{api('/store-settings').then(setStoreSettings).catch(()=>{});},[]);
 const notify=msg=>{setToast(msg);setTimeout(()=>setToast(''),4500);};
 const navigate=destination=>{const path=normalizeStockPath(destination);if(areaForPath(path)!==areaForPath(location.pathname)){setUser(null);setReady(false);setAuth(null);setCartOpen(false);}history.pushState({},'',path);setPage(path.split('#')[0]);setDialog(null);window.scrollTo(0,0);};
 useEffect(()=>{
   const fn=()=>{
     const current=location.pathname+location.search;
     const path=normalizeStockPath(current);
     if(path!==current)history.replaceState(history.state,'',path+location.hash);
     if(areaForPath(page)!==areaForPath(path)){setUser(null);setReady(false);setAuth(null);setCartOpen(false);}
     setPage(path);
   };
   fn();
   addEventListener('popstate',fn);
   return()=>removeEventListener('popstate',fn);
 },[page]);
 const browseProducts=(next={},route='/products')=>{if(route!=='/products'){navigate(route);return;}const value={...defaultFilters,...next};setFilters(value);navigate(productsUrl(value));};
 const updateFilters=next=>{setFilters(next);const url=productsUrl(next);history.replaceState({},'',url);setPage(url);};
 useEffect(()=>{if(shopPath==='/products'){const value=filtersFromUrl(location.search);setFilters(old=>JSON.stringify(old)===JSON.stringify(value)?old:value);}},[page]);
 useEffect(()=>{if(focusSearch&&shopPath==='/products'){document.getElementById('search')?.focus();setFocusSearch(false);}},[focusSearch,shopPath]);
 const refreshCart=async(u,area=areaForPath(location.pathname))=>{if(area!==areaForPath(location.pathname))return;if(area!=='customer'){setCart([]);return;}if(u){const items=await api('/cart',undefined,'GET',area);if(sessionAccounts[area]===u.id&&area===areaForPath(location.pathname))setCart(items);}else setCart(readGuestCart());};
 const refreshUser=async(area=areaForPath(location.pathname))=>{
  const {user:u}=await api('/me',undefined,'GET',area);const previous=sessionAccounts[area]??null;sessionAccounts[area]=u?.id??null;
  if(area==='customer'&&(u||previous!==null))clearGuestCart();
  if(area===areaForPath(location.pathname)){if(previous!==(u?.id??null)){setCart([]);setCartOpen(false);setDialog(null);}setUser(u);}
  await refreshCart(u,area);return u;
 };
 const sessionArea=areaForPath(page);
 useEffect(()=>{setReady(false);refreshUser(sessionArea).catch(()=>{if(sessionArea===areaForPath(location.pathname))setUser(null);}).finally(()=>{if(sessionArea===areaForPath(location.pathname))setReady(true);});},[sessionArea]);
 useEffect(()=>{
  const sync=async()=>{if(areaForPath(location.pathname)!==sessionArea)return;let changed=false;try{const {user:u}=await api('/me',undefined,'GET',sessionArea);if((u?.id??null)!==(sessionAccounts[sessionArea]??null)){changed=true;if(!u&&sessionAccounts[sessionArea]!=null)notify('Vui lòng đăng nhập để tiếp tục.');setReady(false);setUser(null);setCart([]);setCartOpen(false);setDialog(null);clearGuestCart();await refreshUser(sessionArea);}}catch{}finally{if(changed&&areaForPath(location.pathname)===sessionArea)setReady(true);}};
  const onStorage=e=>{if(e.key==='sole:session-change'){try{if(JSON.parse(e.newValue||'{}').area===sessionArea)sync();}catch{}}};
  const onVisible=()=>{if(document.visibilityState==='visible')sync();};
  window.addEventListener('storage',onStorage);window.addEventListener('focus',sync);window.addEventListener('pageshow',sync);window.addEventListener('sole:session-changed',sync);document.addEventListener('visibilitychange',onVisible);
  return()=>{window.removeEventListener('storage',onStorage);window.removeEventListener('focus',sync);window.removeEventListener('pageshow',sync);window.removeEventListener('sole:session-changed',sync);document.removeEventListener('visibilitychange',onVisible);};
 },[sessionArea]);
 useEffect(()=>{const params=new URLSearchParams(location.search);const challenge=params.get('verify'),token=params.get('reset');if(challenge)setAuth({mode:'verify',challenge,resendAfter:0});else if(token)setAuth({mode:'reset',token});else {try{const cached=JSON.parse(sessionStorage.getItem('sole:otp:'+areaForPath(location.pathname)));if(cached?.expires>Date.now())setAuth({...cached,mode:'verify',resendAfter:Math.max(0,Math.ceil((cached.resendAt-Date.now())/1000))});}catch{}}},[]);
 useEffect(()=>{let alive=true;setLoading(true);const refresh=()=>{api('/catalog?'+new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([,v])=>v)))).then(d=>{if(alive){setCatalog(d);setError('');}}).catch(e=>{if(alive)setError(e.message);}).finally(()=>{if(alive)setLoading(false);});};const t=setTimeout(refresh,180);const stop=shopPath==='/products'?watchStore(refresh):()=>{};return()=>{alive=false;clearTimeout(t);stop();};},[filters,shopPath]);
 const showOtp=(result,email)=>{
   const pending={challenge:result.challenge,email,resendAt:Date.now()+result.resendAfter*1000,expires:Date.now()+result.expiresIn*1000};
   sessionStorage.setItem('sole:otp:'+sessionArea,JSON.stringify(pending));
   setAuth({mode:'verify',...pending,resendAfter:result.resendAfter});
 };
 const clearOtp=()=>sessionStorage.removeItem('sole:otp:'+sessionArea);
 const perform=async(fn,success='Đã lưu thay đổi.')=>{setBusy(true);try{const result=await fn();if(success)notify(success);return result;}catch(e){notify(e.message);return null;}finally{setBusy(false);}};
 const add=async(product,variant)=>{if(!ready)throw Error('Đang kiểm tra phiên đăng nhập. Vui lòng thử lại.');if(user){await api('/cart',{variantId:variant.id,quantity:(cart.find(x=>x.variantId===variant.id)?.quantity||0)+1},'PUT');await refreshCart(user);}else{const old=cart.find(x=>x.variantId===variant.id),qty=(old?.quantity||0)+1;if(qty>variant.stock)throw Error('Không đủ tồn kho.');const next=[...cart.filter(x=>x.variantId!==variant.id),{variantId:variant.id,quantity:qty,name:product.name,price:variant.price,size:variant.size,color:variant.color,stock:variant.stock,image:product.image}];setCart(next);writeGuestCart(next);}setDialog(null);setCartOpen(true);notify('Đã thêm vào giỏ hàng.');};
 const changeQty=async(item,quantity)=>{if(!ready)throw Error('Đang kiểm tra phiên đăng nhập. Vui lòng thử lại.');if(user){await api('/cart',{variantId:item.variantId,quantity},'PUT');await refreshCart(user);}else{if(quantity>item.stock)throw Error('Vượt số lượng còn hàng.');const next=quantity?cart.map(x=>x.variantId===item.variantId?{...x,quantity}:x):cart.filter(x=>x.variantId!==item.variantId);setCart(next);writeGuestCart(next);}};
 const openProduct=async id=>{const p=await perform(()=>api('/products/'+id),'');if(p)setDialog({type:'product',product:p});};
 const logout=()=>perform(async()=>{const area=areaForPath(location.pathname);await api('/auth/logout',{});sessionAccounts[area]=null;if(area==='customer'){clearGuestCart();setCart([]);}setUser(null);setCartOpen(false);setDialog(null);announceSessionChange(area);navigate(area==='customer'?'/':homeForArea(area));},'Đã đăng xuất.');
 const checkout=()=>{setCartOpen(false);if(!user){setAuth({mode:'login'});notify('Đăng nhập để hoàn tất đặt hàng.');return;}setDialog({type:'checkout',key:crypto.randomUUID()});};
 const [savedList,setSavedList]=useState({owner:null,ids:[]});
 const readFavorites=owner=>{
   try{const ids=JSON.parse(localStorage.getItem('sole:favorites:'+owner)||'[]');return Array.isArray(ids)?ids:[];}catch{return [];}
 };
 const owner=sessionArea==='customer'?user?.id:null;
 useEffect(()=>{if(owner)setSavedList({owner,ids:readFavorites(owner)});},[owner]);
 const wishlist=owner&&savedList.owner===owner?savedList.ids:[];
 const withCustomer=fn=>perform(async()=>{
   if(!ready)return;
   if(!owner){setAuth({mode:'login'});notify('Vui lòng đăng nhập để dùng danh sách yêu thích.');return;}
   const me=await api('/me',undefined,'GET','customer');
   if(me.user?.id!==owner||sessionAccounts.customer!==owner){await refreshUser('customer');throw Error('Phiên đăng nhập đã thay đổi. Hãy thử lại.');}
   await fn(owner);
 },'');
 const favorite=id=>withCustomer(account=>{
   const ids=readFavorites(account);
   const next=ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];
   localStorage.setItem('sole:favorites:'+account,JSON.stringify(next));
   setSavedList({owner:account,ids:next});
   notify(next.includes(id)?'Đã thêm vào yêu thích.':'Đã bỏ yêu thích.');
 });
 const openFavorites=()=>withCustomer(async account=>{
   const {products}=await api('/catalog');
   if(sessionAccounts.customer===account)setDialog({type:'favorites',items:products.filter(p=>readFavorites(account).includes(p.id))});
 });
 const isWorkspace=page.startsWith('/manager')||page.startsWith('/admin');
 const context={user,notify,perform,busy,navigate,setDialog,api,refreshUser,changePassword:()=>setAuth({mode:'forgot',initial:{email:user.email}})};
 return <>
 {isWorkspace?<Workspace {...context} changePassword={()=>setDialog({type:'staff-password'})} page={page} logout={logout} ready={ready} login={()=>setAuth({mode:'login'})}/>:<>
 <div className="announcement">BƯỚC ĐI MỚI, TRẢI NGHIỆM MỚI <span>·</span> MIỄN PHÍ GIAO HÀNG TỪ 1.500.000Đ <ArrowUpRight size={13}/></div>
 <header className="shop-header"><a className="logo" href="/" onClick={e=>{e.preventDefault();navigate('/');}}><span className="logo-mark">s.</span>SOLE<span className="logo-light">STUDIO</span><span className="logo-dot">®</span></a><nav aria-label="Điều hướng mua sắm"><button className={shopPath==='/'?'nav-active':''} aria-current={shopPath==='/'?'page':undefined} onClick={()=>navigate('/')}>Khám phá</button><button className={shopPath==='/products'?'nav-active':''} aria-current={shopPath==='/products'?'page':undefined} onClick={()=>browseProducts()}>Sản phẩm</button><button className={shopPath==='/running-club'?'nav-active':''} aria-current={shopPath==='/running-club'?'page':undefined} onClick={()=>navigate('/running-club')}>Running Club <span className="tiny-dot"/></button></nav><div className="header-actions"><button className="icon-button desktop" aria-label="Tìm kiếm" onClick={()=>{browseProducts();setFocusSearch(true);}}><Search size={21}/></button><button className="icon-button desktop" aria-label="Sản phẩm yêu thích" onClick={openFavorites}><Heart size={21}/></button><button className="account-button" aria-label={user?'Tài khoản':'Đăng nhập'} onClick={()=>user?navigate('/account'):setAuth({mode:'login'})}><User size={20}/><span>{user?user.name.split(' ').at(-1):'Đăng nhập'}</span></button><button className="cart-button" aria-label="Mở giỏ hàng" onClick={()=>setCartOpen(true)}><ShoppingBag size={20}/><span>{cart.reduce((s,x)=>s+x.quantity,0)}</span></button></div></header>
 {page==='/account'?<Account {...context} logout={logout} login={()=>setAuth({mode:'login'})}/>:<>
 <main className="storefront-main">{shopPath==='/products'?<><section className="products-intro"><div><div className="eyebrow muted">SOLE STUDIO / SẢN PHẨM</div><h1>Một đôi giày.<br/><span>Vô vàn cách bước.</span></h1><p>Thoải mái lựa chọn, tìm đúng đôi dành cho bạn.</p></div><img src="/images/shoe-gray.jpg" alt="Bộ sưu tập giày SOLE STUDIO"/></section>{selectedPromo&&<div className="selected-promo"><Ticket size={18}/><span>Mã đã chọn: <strong>{selectedPromo}</strong> · Điều kiện sẽ được kiểm tra khi đặt hàng.</span><button onClick={()=>setSelectedPromo('')} aria-label="Bỏ mã ưu đãi đã chọn"><X size={16}/></button></div>}<section id="catalog" className="catalog"><div className="section-top"><div><div className="eyebrow muted">TÌM KIẾM · LỌC · CHỌN ĐÔI BẠN THÍCH</div><h2>Tất cả sản phẩm<span>.</span></h2><p>Chọn thương hiệu, size, màu và mức giá phù hợp với bạn.</p></div><span className="catalog-count">{catalog.products.length} sản phẩm <ArrowDown/></span></div>
 <div className="catalog-toolbar"><div className="tabs"><button className={!filters.category?'selected':''} onClick={()=>updateFilters({...filters,category:''})}>Tất cả</button>{catalog.categories.map(c=><button key={c.id} className={String(filters.category)===String(c.id)?'selected':''} onClick={()=>updateFilters({...filters,category:c.id})}>{c.name.replace('Giày ','')}</button>)}</div><label className="search-box"><Search size={17}/><input id="search" placeholder="Tìm tên giày, thương hiệu…" value={filters.q} onChange={e=>updateFilters({...filters,q:e.target.value})}/></label></div>
 <div className="filters"><span><SlidersHorizontal size={16}/>Bộ lọc</span><select aria-label="Lọc thương hiệu" value={filters.brand} onChange={e=>updateFilters({...filters,brand:e.target.value})}><option value="">Thương hiệu</option>{catalog.brands.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><select aria-label="Lọc kích cỡ" value={filters.size} onChange={e=>updateFilters({...filters,size:e.target.value})}><option value="">Kích cỡ</option>{catalog.sizes.map(x=><option key={x.id} value={x.name}>EU {x.name}</option>)}</select><select aria-label="Lọc màu sắc" value={filters.color||''} onChange={e=>updateFilters({...filters,color:e.target.value})}><option value="">Màu sắc</option>{catalog.colors.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><select aria-label="Lọc khoảng giá" value={filters.max} onChange={e=>updateFilters({...filters,max:e.target.value})}><option value="">Khoảng giá</option><option value="2000000">Dưới 2 triệu</option><option value="3000000">Dưới 3 triệu</option></select>{Object.entries(filters).some(([k,v])=>!['sort','q'].includes(k)&&v)&&<button className="text-button" onClick={()=>updateFilters({...filters,category:'',brand:'',size:'',color:'',max:''})}>Xóa lọc <X size={13}/></button>}<select className="sort" aria-label="Sắp xếp" value={filters.sort} onChange={e=>updateFilters({...filters,sort:e.target.value})}><option value="newest">Mới nhất</option><option value="price_asc">Giá: thấp đến cao</option><option value="price_desc">Giá: cao đến thấp</option></select></div>
 {error?<div className="error-box">{error}<button onClick={()=>updateFilters({...filters})}>Thử lại</button></div>:loading?<div className="product-grid">{Array.from({length:8},(_,i)=><div key={i} className="skeleton"/>)}</div>:catalog.products.length?<ProductGrid products={catalog.products} openProduct={openProduct} favorite={favorite} wishlist={wishlist}/>:<Empty text="Chưa tìm thấy đôi giày phù hợp"><button className="button light" onClick={()=>updateFilters({q:'',sort:'newest'})}>Xóa bộ lọc</button></Empty>}
 <div className="catalog-end"><span>CHỌN ĐIỀU BẠN THÍCH. BƯỚC THEO CÁCH BẠN MUỐN.</span><ArrowUpRight size={22}/></div></section></>:shopPath==='/running-club'?<RunningClub api={api} browse={browseProducts} usePromo={code=>{setSelectedPromo(code);browseProducts();notify('Đã chọn mã '+code+'. Mã sẽ được điền sẵn khi đặt hàng.');}} notify={notify}/>:<Discover api={api} browse={browseProducts} openProduct={openProduct} favorite={favorite} wishlist={wishlist}/>}</main>
 </>}
 <footer><div><a className="logo" href="/">SOLE<span className="logo-light">STUDIO</span>®</a><p>Đồng hành cùng từng bước chân của bạn.</p><small>© 2026 SOLE STUDIO · Đồ án Nhóm 19</small></div><div><b>Khám phá</b><button onClick={()=>browseProducts()}>Tất cả sản phẩm</button><button onClick={()=>navigate('/running-club')}>Running Club & ưu đãi</button><button onClick={()=>navigate('/account')}>Đơn hàng của tôi</button></div><div><b>Hỗ trợ</b><button onClick={()=>setDialog({type:'policy'})}>Giao hàng & đổi trả</button><a href="mailto:hello@sole.vn">hello@sole.vn</a></div><div><b>Không gian làm việc</b><button onClick={()=>navigate('/manager')}>Dành cho chủ shop <ArrowUpRight size={13}/></button><button onClick={()=>navigate('/admin')}>Quản trị kỹ thuật <ArrowUpRight size={13}/></button></div></footer>
 </>}
 {toast&&<div role="status" className="toast"><CheckCircle2 size={19}/>{toast}<button onClick={()=>setToast('')} aria-label="Ẩn thông báo"><X size={15}/></button></div>}
 {auth&&<Modal title={auth.mode==='register'?'Tạo tài khoản':auth.mode==='forgot'?'Quên mật khẩu':auth.mode==='verify'?'Nhập mã xác minh':auth.mode==='reset'?'Đặt lại mật khẩu':'Chào bạn trở lại.'} close={()=>{clearOtp();setAuth(null);}}><p className="subtle">{auth.mode==='login'?(sessionArea==='customer'?'Chỉ tài khoản khách hàng được đăng nhập mua sắm.':'Đăng nhập bằng tài khoản '+(sessionArea==='manager'?'chủ shop.':'nhân viên kỹ thuật.')):'Thông tin tài khoản của bạn được bảo vệ.'}</p>{auth.mode==='verify'?<OtpVerification challenge={auth.challenge} email={auth.email} resendAfter={auth.resendAfter} busy={busy} perform={perform} onVerified={token=>{clearOtp();setAuth({mode:'reset',token});}} onResent={a=>showOtp(a,auth.email)} changeEmail={()=>{clearOtp();setAuth({mode:'forgot',initial:{email:auth.email||''}});}}/>:<Form key={auth.mode+(auth.initial?.login||'')} busy={busy} fields={auth.mode==='register'?[input('name','Họ và tên'),input('email','Email','email'),input('phone','Số điện thoại','tel',true),input('password','Mật khẩu (ít nhất 8 ký tự)','password')]:auth.mode==='forgot'?[input('email','Email','email')]:auth.mode==='reset'?[input('password','Mật khẩu mới','password'),input('confirmPassword','Nhập lại mật khẩu mới','password')]:[input('login','Email hoặc tên đăng nhập'),{...input('password','Mật khẩu','password'),loginPassword:true}]} initial={auth.initial||{}} label={auth.mode==='register'?'Tạo tài khoản':auth.mode==='forgot'?'Gửi yêu cầu':auth.mode==='reset'?'Đặt lại mật khẩu':'Đăng nhập'} submit={v=>perform(async()=>{if(auth.mode==='forgot'){const a=await api('/auth/forgot',v);showOtp(a,v.email);notify(a.message);return;}if(auth.mode==='reset'){if(v.password!==v.confirmPassword)throw Error('Hai mật khẩu chưa khớp nhau.');await api('/auth/reset',{...v,token:auth.token});await refreshUser(sessionArea);announceSessionChange(sessionArea);setAuth({mode:'login'});notify('Đã đổi mật khẩu. Hãy đăng nhập lại.');return;}const result=await api('/auth/'+auth.mode,v);if(result.area==='customer'){clearGuestCart();setCart([]);}setReady(false);await refreshUser(result.area);setReady(true);announceSessionChange(result.area);setAuth(null);navigate(homeForArea(result.area));},'')}/>}{auth.mode!=='verify'&&<div className="auth-links">{sessionArea==='customer'&&<button onClick={()=>setAuth({mode:auth.mode==='register'?'login':'register'})}>{auth.mode==='register'?'Đã có tài khoản? Đăng nhập':'Chưa có tài khoản? Đăng ký'}</button>}<button onClick={()=>setAuth({mode:'forgot'})}>Quên mật khẩu?</button></div>}{auth.mode==='login'&&storeSettings?.environment!=='production'&&<details className="demo-login"><summary>Tài khoản trải nghiệm</summary><p>Chỉ dùng dữ liệu mẫu cục bộ.</p>{[['Khách hàng','khach','customer'],['Chủ shop','shop','manager'],['Kỹ thuật','admin','admin']].filter(([, ,area])=>area===sessionArea).map(([label,name])=><button key={name} onClick={()=>setAuth({mode:'login',initial:{login:name+'@sole.vn',password:'SoleDemo@123'}})}>{label}<ArrowUpRight size={12}/></button>)}</details>}</Modal>}
 {cartOpen&&<div className="overlay" onClick={()=>setCartOpen(false)}><aside role="dialog" aria-modal="true" aria-label="Giỏ hàng" className="cart-drawer" onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>Giỏ hàng <small>({cart.reduce((s,x)=>s+x.quantity,0)})</small></h2><button className="icon-button" onClick={()=>setCartOpen(false)} aria-label="Đóng giỏ"><X/></button></div><div className="cart-lines">{!cart.length?<Empty text="Giỏ hàng đang trống"><p>Đôi giày tiếp theo đang chờ bạn khám phá.</p></Empty>:cart.map(item=><div className="cart-line" key={item.variantId}><img src={item.image} alt={item.name}/><div><h4>{item.name}</h4><p>EU {item.size} · {item.color}</p><b>{money(item.price)}</b><div className="quantity"><button aria-label="Giảm số lượng" onClick={()=>perform(()=>changeQty(item,item.quantity-1),'')}><Minus size={13}/></button><span>{item.quantity}</span><button aria-label="Tăng số lượng" onClick={()=>perform(()=>changeQty(item,item.quantity+1),'')}><Plus size={13}/></button></div></div><button className="icon-button" aria-label="Xóa khỏi giỏ" onClick={()=>perform(()=>changeQty(item,0),'')}><X size={16}/></button></div>)}</div>{cart.length>0&&<div className="cart-summary"><div><span>Tạm tính</span><b>{money(cart.reduce((s,x)=>s+x.price*x.quantity,0))}</b></div><p>Phí giao hàng và ưu đãi được tính ở bước đặt hàng.</p><button className="button primary" onClick={checkout}>Tiến hành đặt hàng <ArrowRight size={18}/></button><button className="text-button" onClick={()=>setCartOpen(false)}>Tiếp tục mua sắm</button></div>}</aside></div>}
 {dialog?.type==='staff-password'&&user&&isWorkspace&&<Modal title="Đổi mật khẩu" close={()=>setDialog(null)}>
   <Form fields={[{...input('password','Mật khẩu mới (8–128 ký tự)','password'),minLength:8,maxLength:128,autoComplete:'new-password'}]} busy={busy} label="Lưu mật khẩu mới" submit={v=>perform(async()=>{
     await api('/staff/password',{password:v.password});
     setDialog(null);
     await refreshUser(sessionArea);
     announceSessionChange(sessionArea);
     setAuth({mode:'login'});
   },'Đã đổi mật khẩu. Hãy đăng nhập bằng mật khẩu mới.')}/>
 </Modal>}
 {dialog?.type==='product'&&<ProductModal product={dialog.product} close={()=>setDialog(null)} add={(p,v)=>perform(()=>add(p,v),'')} busy={busy}/>}
 {dialog?.type==='checkout'&&<Modal title="Hoàn tất đơn hàng" close={()=>setDialog(null)}><CheckoutReview api={api} initialPromo={selectedPromo} Form={Form} fields={[input('name','Họ tên người nhận'),input('phone','Số điện thoại','tel'),input('address','Địa chỉ nhận hàng'),select('method','Thanh toán',{COD:'Thanh toán khi nhận hàng (COD)',BANK_TRANSFER:'Chuyển khoản — shop xác nhận'}),input('promo','Mã ưu đãi','text',true),input('note','Ghi chú','textarea',true)]} user={user} requestId={dialog.key} perform={perform} busy={busy} onCreated={async a=>{setSelectedPromo('');await refreshCart(user);setDialog({type:'success',id:a.id,total:a.total});}}/><p className="fine">Chuyển khoản giữ hàng {storeSettings?.holdMinutes||30} phút. Chỉ ghi nhận đã thanh toán khi shop đối soát tiền thực nhận.</p></Modal>}
 {dialog?.type==='success'&&<Modal title="Đặt hàng thành công!" close={()=>{setDialog(null);navigate('/account');}}><div className="success-icon"><Check size={38}/></div><p>Đơn hàng của bạn đã được tiếp nhận. Bạn có thể theo dõi trạng thái trong tài khoản.</p><strong className="large-money">{money(dialog.total)}</strong><button className="button primary" onClick={()=>navigate('/account')}>Xem đơn hàng của tôi <ArrowRight size={16}/></button></Modal>}
 {dialog?.type==='favorites'&&<Modal title="Đôi giày bạn yêu thích" close={()=>setDialog(null)}>{dialog.items.length?dialog.items.map(p=><button className="favorite-line" key={p.id} onClick={()=>openProduct(p.id)}><img src={p.image} alt=""/><span>{p.name}<small>{money(p.price)}</small></span><ArrowUpRight/></button>):<Empty text="Chưa có sản phẩm yêu thích"/>}<p className="fine">Danh sách yêu thích được lưu trên thiết bị này.</p></Modal>}
 {dialog?.type==='policy'&&<Modal title="Giao hàng & đổi trả" close={()=>setDialog(null)}><h3>Giao hàng</h3><p>Miễn phí vận chuyển cho đơn từ 1.500.000đ. Các đơn còn lại áp dụng phí 30.000đ. Shop xác nhận đơn và liên hệ trước khi giao.</p><h3>Đổi / trả</h3><p>Trong {storeSettings?.returnDays||7} ngày từ khi giao hàng, mở “Đơn hàng của tôi”, chọn đơn và gửi yêu cầu kèm lý do. Shop sẽ xét duyệt, kiểm tra hàng nhận lại và xác nhận hoàn tiền theo kết quả xử lý.</p><p>Bạn có thể yêu cầu đổi sang biến thể khác cùng sản phẩm và cùng đơn giá lúc mua.</p></Modal>}
 </>;
}
function OtpVerification({challenge,email,resendAfter=60,busy,perform,onVerified,onResent,changeEmail}){
 const [code,setCode]=useState(''),[remaining,setRemaining]=useState(resendAfter);
 useEffect(()=>{setRemaining(resendAfter);setCode('');},[challenge,resendAfter]);
 useEffect(()=>{const timer=setInterval(()=>setRemaining(n=>Math.max(0,n-1)),1000);return()=>clearInterval(timer);},[]);
 return <div className="otp-verification"><div className="otp-icon"><Mail size={26}/></div><p>Nhập mã xác minh 6 số cho {email?<b>{email}</b>:'email của bạn'}. Mã có hiệu lực 10 phút kể từ lúc gửi.</p><form className="form" onSubmit={e=>{e.preventDefault();perform(async()=>{const a=await api('/auth/verify-otp',{challenge,code});onVerified(a.resetToken);},'');}}><label>Mã xác minh<input className="otp-input" aria-label="Mã xác minh" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))} placeholder="000000"/></label><button className="button primary" disabled={busy||code.length!==6} type="submit">{busy?'Đang xác minh…':'Xác minh mã'}<ArrowRight size={17}/></button></form><div className="otp-links"><button disabled={busy||remaining>0||!email} className="text-button" onClick={()=>perform(async()=>onResent(await api('/auth/forgot',{email})),'Đã xử lý yêu cầu mã mới.')}>{remaining>0?`Gửi lại sau ${remaining}s`:'Gửi lại mã'}</button><button className="text-button" onClick={changeEmail}>Nhập email khác</button></div><details className="otp-help"><summary>Chưa nhận được mã?</summary><p>Kiểm tra thư rác (Spam). Nếu dịch vụ email chưa cấu hình hoặc gửi thất bại, mã được lưu trong file mới nhất tại <code>.local/mail</code> trên máy chạy server. Email chưa đăng ký chỉ có thư minh họa local, không thể đặt lại mật khẩu.</p></details></div>;
}
const ArrowDown=()=> <ArrowRight size={17} style={{transform:'rotate(90deg)'}}/>;
function ProductModal({product:p,close,add,busy}){const [selected,set]=useState(p.variants.find(v=>v.stock>0)||p.variants[0]);return <Modal title="Chi tiết sản phẩm" close={close} wide><div className="product-detail"><div className="detail-photo"><img src={p.image} alt={p.name}/></div><div><div className="eyebrow muted">{p.brand} · {p.category}</div><h2>{p.name}</h2><div className="detail-stars"><Star size={15} fill="currentColor"/>{p.reviews.length?(p.reviews.reduce((s,x)=>s+x.stars,0)/p.reviews.length).toFixed(1)+' · '+p.reviews.length+' đánh giá':'Sản phẩm tuyển chọn'}</div><strong className="large-money">{money(selected?.price||p.price)}</strong><p className="subtle">{p.description}</p><h4>Màu sắc</h4><div className="color-options">{[...new Set(p.variants.map(v=>v.color))].map(color=><button key={color} className={selected?.color===color?'selected':''} onClick={()=>set(p.variants.find(v=>v.color===color&&v.stock>0)||p.variants.find(v=>v.color===color))}>{color}</button>)}</div><h4>Chọn kích cỡ <small>EU</small></h4><div className="size-grid">{p.variants.filter(v=>v.color===selected?.color).map(v=><button key={v.id} disabled={!v.stock} className={selected?.id===v.id?'active':''} onClick={()=>set(v)}>{v.size}</button>)}</div><p className="fine">Màu: {selected?.color||'—'} · {selected?.stock||0} đôi còn hàng</p><button className="button primary" disabled={busy||!selected?.stock} onClick={()=>add(p,selected)}>Thêm vào giỏ hàng <ShoppingBag size={18}/></button><div className="detail-assurances"><span><ShieldCheck size={16}/>Tuyển chọn kỹ lưỡng</span><span><Truck size={16}/>Giao hàng toàn quốc</span></div></div></div>{p.reviews.length>0&&<div className="reviews"><h3>Trải nghiệm từ người mua</h3>{p.reviews.map((x,i)=><div key={i}><b>{x.name}</b><span>{'★'.repeat(x.stars)}</span><p>{x.content}</p></div>)}</div>}</Modal>;}

function OrderModal({order:o,close,context,managed=false,refresh}){
 const {perform,busy}=context;const [form,setForm]=useState(null);
 const sequence=['CHO_XAC_NHAN','DA_XAC_NHAN','DANG_CHUAN_BI','DANG_GIAO','DA_GIAO','HOAN_THANH'];
 const next=sequence[sequence.indexOf(o.status)+1];
 const deliveryProblem=['GIAO_THAT_BAI','CHO_HOAN_VE'].includes(o.deliveryStatus);
 const paymentStatus=o.refunded>0?(o.refunded>=o.paid?'Đã hoàn tiền':'Đã hoàn một phần'):(o.paid>=o.total?'Đã thu đủ':o.paid>0?'Đã thu một phần':'Chưa thu tiền');
 const transfer=o.method==='BANK_TRANSFER'&&o.paid<o.total&&o.status!=='DA_HUY';
 const bank=o.settings?.bank;
 const forms={
  review:{title:'Đánh giá sản phẩm',fields:[select('stars','Số sao',[1,2,3,4,5].map(n=>({value:n,label:n+' sao'}))),input('content','Nhận xét','textarea',true)],initial:{stars:5}},
  return:{title:'Gửi yêu cầu đổi / trả hàng',fields:v=>[
    select('type','Loại yêu cầu',form?.options?.variants.length?{TRA:'Trả hàng',DOI:'Đổi size hoặc màu cùng giá'}:{TRA:'Trả hàng'}),
    ...(v.type==='DOI'?[select('targetVariantId','Biến thể muốn đổi',form.options.variants.map(x=>({value:x.id,label:x.size+' · '+x.color+' (còn '+x.stock+')'})))]:[]),
    {...input('quantity','Số lượng','number'),max:form?.options?.remaining},
    input('reason','Lý do đổi / trả','textarea'),input('photo','Ảnh bằng chứng','imageChoice',true)
  ],initial:{quantity:1,type:'TRA'}},
  cancel:{title:'Hủy đơn',fields:[input('reason','Lý do hủy','textarea')]},
  payment:{title:o.method==='COD'?'Xác nhận tiền COD đã thu / đối soát':'Xác nhận chuyển khoản đã vào tài khoản',fields:[input('proof','Mã giao dịch / bằng chứng đối soát','textarea')]},
  tracking:{title:'Thông tin vận chuyển',fields:[input('carrier','Đơn vị vận chuyển'),input('tracking','Mã vận đơn'),input('reason','Ghi chú','textarea')],initial:{carrier:o.carrier||'',tracking:o.tracking||''}},
  failed:{title:'Ghi nhận giao thất bại',fields:[input('reason','Lý do giao thất bại','textarea')]},
  retry:{title:'Giao lại đơn hàng',fields:[input('reason','Ghi chú giao lại','textarea')]},
  'await-return':{title:'Chờ nhận hàng hoàn về',fields:[input('reason','Ghi chú hoàn về','textarea')]},
  late:{title:'Đối soát tiền đến sau khi đơn hủy',fields:[input('amount','Số tiền thực nhận (VND)','number'),input('proof','Mã giao dịch / bằng chứng tiền vào','textarea')],initial:{amount:o.total}},
  receive:{title:'Kiểm đếm hàng giao thất bại đã về kho',fields:[...o.items.map(x=>({...input('sellable-'+x.id,x.name+' · '+x.size+' · SL bán lại (0–'+x.quantity+')','number'),max:x.quantity})),input('reason','Kết quả kiểm hàng và lý do hàng không bán lại','textarea')],initial:Object.fromEntries(o.items.map(x=>['sellable-'+x.id,x.quantity]))},
 };
 const send=v=>perform(async()=>{
  if(form.type==='review')await api('/reviews',{...v,itemId:form.item.id});
  else if(form.type==='return'){
    if(Number(v.quantity)>form.item.quantity)throw Error('Số lượng vượt quá đơn.');
    const result=await api('/returns',imagePayload({...v,itemId:form.item.id,requestId:form.requestId}));
    await context.openReturn(result.id);
    context.notify('Yêu cầu '+result.code+' · '+(statuses[result.status]||result.status));
    return;
  }
  else if(form.type==='cancel')await api((managed?'/manage':'')+'/orders/'+o.id+(managed?'/status':'/cancel'),{...v,status:'DA_HUY'});
  else if(form.type==='payment')await api('/manage/payments/'+form.payment.id+'/confirm',v);
  else if(form.type==='late')await api('/manage/orders/'+o.id+'/late-payment',v);
  else if(form.type==='receive')await api('/manage/orders/'+o.id+'/receive-delivery-return',{reason:v.reason,items:o.items.map(x=>({itemId:x.id,received:x.quantity,sellable:Number(v['sellable-'+x.id])}))});
  else await api('/manage/orders/'+o.id+'/delivery',{...v,action:form.type});
  setForm(null);await refresh();
 },form?.type==='return'?'':'Đã ghi nhận.');
 return <Modal title={'Đơn hàng '+o.code} close={close} wide>
  <div className="order-top"><Badge value={o.status}/><span>{date(o.date)}</span></div>
  <div className="order-info"><div><small>NGƯỜI NHẬN</small><b>{o.name}</b><p>{o.phone}<br/>{o.address}</p></div><div><small>THANH TOÁN</small><b>{o.method==='COD'?'Thanh toán khi nhận hàng':'Chuyển khoản ngân hàng'}</b><p>{paymentStatus}<br/>Đã thu: {money(o.paid)} · Đã hoàn: {money(o.refunded)}<br/>Tổng đơn: {money(o.total)}</p></div></div>
  {transfer&&<div className="workflow-notice"><b>Chờ đối soát chuyển khoản</b><p>{bank?.name&&bank?.account&&bank?.holder?<>{bank.name} · {bank.account} · {bank.holder}<br/>Nội dung chuyển khoản: {o.code}</>:'Liên hệ shop để nhận thông tin chuyển khoản đã được xác nhận.'}</p>{o.paymentDeadline&&<p>Giữ hàng đến {date(o.paymentDeadline)}. Hết hạn chưa thu tiền, đơn tự hủy và giải phóng hàng.</p>}<p>Ảnh chuyển khoản không tự xác nhận đã thanh toán.</p></div>}
  {(o.status==='DANG_GIAO'||o.tracking||o.deliveryStatus==='DA_NHAN_HOAN')&&<div className="workflow-notice"><b>Vận chuyển: {statuses[o.deliveryStatus]||o.deliveryStatus}</b><p>{o.carrier||'Chưa ghi đơn vị'} · {o.tracking||'Chưa ghi mã vận đơn'}</p>{deliveryProblem&&<p>Hàng đã xuất kho. Chưa tăng lại tồn cho đến khi quản lý nhận và kiểm hàng.</p>}</div>}
  {o.items.map(x=><div className="order-item" key={x.id}><div><b>{x.name}</b><p>EU {x.size} · {x.color} · SL {x.quantity}</p></div><strong>{money(x.total)}</strong>{!managed&&o.status==='HOAN_THANH'&&<button className="small-button" onClick={()=>setForm({type:'review',item:x})}>Đánh giá</button>}{!managed&&['DA_GIAO','HOAN_THANH'].includes(o.status)&&<button className="small-button" disabled={busy} onClick={()=>perform(async()=>{
    const options=await api('/returns/options/'+x.id);
    if(options.remaining<1)throw Error('Dòng hàng đã hết số lượng được đổi/trả.');
    setForm({type:'return',item:x,options,requestId:crypto.randomUUID()});
  },'')}>Gửi yêu cầu đổi / trả</button>}</div>)}
  <div className="total-line"><span>Tiền hàng {money(o.subtotal)} · Giảm {money(o.discount)} · Phí {money(o.shipping)}</span><b>{money(o.total)}</b></div>
  {o.refunds?.length>0&&<><h4>Theo dõi hoàn tiền</h4>{o.refunds.map(x=><p key={x.id}>{money(x.amount)} · {statuses[x.status]||x.status} · {x.reason}</p>)}</>}
  <h4>Lịch sử đơn hàng</h4><div className="timeline">{o.history.map((h,i)=><div key={i}><i/><b>{statuses[h.status]||h.status}</b><span>{date(h.date)}</span><p>{h.note}</p></div>)}</div>
  <div className="actions">
   {managed&&next&&o.status!=='DA_HUY'&&!deliveryProblem&&<button className="button primary" disabled={busy} onClick={()=>perform(async()=>{await api('/manage/orders/'+o.id+'/status',{status:next});await refresh();},'Đã cập nhật trạng thái.')}>{statuses[next]}<ArrowRight size={16}/></button>}
   {['CHO_XAC_NHAN','DA_XAC_NHAN','DANG_CHUAN_BI'].includes(o.status)&&<button className="button danger" onClick={()=>setForm({type:'cancel'})}>Hủy đơn</button>}
   {managed&&o.status!=='DA_HUY'&&(o.method!=='COD'||['DA_GIAO','HOAN_THANH'].includes(o.status))&&o.payments.filter(p=>p.status==='CHO_XAC_NHAN').map(p=><button className="button light" key={p.id} onClick={()=>setForm({type:'payment',payment:p})}>Đối soát thu {money(p.amount)}</button>)}
   {managed&&o.status==='DA_HUY'&&o.method==='BANK_TRANSFER'&&o.paid===0&&<button className="button light" onClick={()=>setForm({type:'late'})}>Tiền chuyển đến sau hủy</button>}
   {managed&&o.status==='DANG_GIAO'&&<><button className="button light" onClick={()=>setForm({type:'tracking'})}>Mã vận đơn</button>{!deliveryProblem&&<button className="button danger" onClick={()=>setForm({type:'failed'})}>Giao thất bại</button>}{o.deliveryStatus==='GIAO_THAT_BAI'&&<><button className="button light" onClick={()=>setForm({type:'retry'})}>Giao lại</button><button className="button light" onClick={()=>setForm({type:'await-return'})}>Chuyển chờ hoàn về</button></>}{o.deliveryStatus==='CHO_HOAN_VE'&&<button className="button primary" onClick={()=>setForm({type:'receive'})}>Nhận và kiểm hàng hoàn</button>}</>}
  </div>
  {form&&<div className="inline-form"><h3>{forms[form.type].title}</h3>{form.type==='receive'&&<p>Chỉ xác nhận khi đã nhận đủ mọi dòng và số lượng trong đơn. Nhập số đôi đạt chất lượng bán lại cho từng dòng.</p>}{form.type==='late'&&<p>Ghi nhận tiền thực nhận và tạo yêu cầu hoàn. Đơn đã hủy giữ nguyên; không giữ hàng lại.</p>}<Form key={form.type} fields={forms[form.type].fields} initial={forms[form.type].initial||{}} busy={busy} submit={send} label="Xác nhận"/><button className="text-button" onClick={()=>setForm(null)}>Bỏ qua</button>{form.type==='return'&&<p className="fine">Gửi trong {o.settings?.returnDays||7} ngày từ ngày giao. Đổi sang biến thể cùng sản phẩm và cùng đơn giá lúc mua.</p>}</div>}
 </Modal>;
}
function Account({user,perform,notify,busy,navigate,logout,login,...rest}){
 const [tab,setTab]=useState('orders'),[lists,setLists]=useState({}),[order,setOrder]=useState(null),[returnDetail,setReturnDetail]=useState(null);
 const current=lists[tab];
 const data=current&&current.owner===user?.id?current.rows:[];
 // Giữ danh sách theo mục để đổi tab không gắn nút theo dõi vào dòng đơn hàng cũ.
 const load=useCallback(async()=>{
   if(!user||tab==='profile')return;
   const rows=await api(tab==='returns'?'/returns':'/orders');
   setLists(previous=>({...previous,[tab]:{owner:user.id,rows}}));
 },[user,tab]);useEffect(()=>{load().catch(e=>notify(e.message));},[load]);if(!user)return <main className="account-page"><Empty text="Đăng nhập để xem tài khoản"><button className="button primary" onClick={login}>Đăng nhập</button></Empty></main>;const detail=async id=>setOrder(await api('/orders/'+id));return <main className="account-page"><div className="section-top"><div><div className="eyebrow muted">YOUR SOLE SPACE</div><h2>Xin chào, {user.name.split(' ').at(-1)}.</h2><p>Mỗi đôi giày là một hành trình. Theo dõi hành trình của bạn tại đây.</p></div><button className="button light" onClick={logout}><LogOut size={16}/>Đăng xuất</button></div><div className="tabs account-tabs">{[['orders','Đơn hàng của tôi'],['returns','Yêu cầu đổi / trả'],['profile','Thông tin cá nhân']].map(([id,title])=><button key={id} className={tab===id?'selected':''} onClick={()=>setTab(id)}>{title}</button>)}{user.roles.includes('SHOP_MANAGER')&&<button onClick={()=>navigate('/manager')}>Không gian chủ shop <ArrowUpRight size={15}/></button>}{user.roles.includes('SYSTEM_ADMIN')&&<button onClick={()=>navigate('/admin')}>Quản trị kỹ thuật <ArrowUpRight size={15}/></button>}</div>{tab==='profile'?<div className="panel profile-form"><Form initial={user} fields={[input('name','Họ tên'),input('phone','Số điện thoại','tel',true),input('address','Địa chỉ','textarea',true)]} submit={v=>perform(async()=>{await api('/profile',v,'PUT');await rest.refreshUser?.();})}/><button className="button light" onClick={rest.changePassword}>Đổi mật khẩu</button></div>:<div className="panel"><DataTable columns={tab==='orders'?[['code','Mã đơn'],['date','Ngày đặt',date],['total','Tổng tiền',money],['status','Trạng thái',v=><Badge value={v}/>]]:[['code','Mã yêu cầu'],['reason','Lý do'],['date','Ngày gửi',date],['status','Trạng thái',v=><Badge value={v}/>]]} rows={data} actions={tab==='orders'?r=><button className="small-button" onClick={()=>perform(()=>detail(r.id),'')}>Xem chi tiết <ArrowUpRight size={13}/></button>:r=><button className="small-button" onClick={()=>perform(async()=>setReturnDetail(await api('/returns/'+r.id)),'')}>Theo dõi xử lý</button>}/></div>}{returnDetail&&<ReturnDetail data={returnDetail} close={()=>setReturnDetail(null)} Modal={Modal} DataTable={DataTable} statusNames={statuses}/ >}{order&&<OrderModal order={order} close={()=>setOrder(null)} context={{user,perform,notify,busy,...rest,openReturn:async id=>{setReturnDetail(await api('/returns/'+id));setOrder(null);}}} refresh={async()=>{await load();await detail(order.id);}}/>}</main>;}
function DataTable({columns,rows,actions}){return rows?.length?<div className="table-scroll"><table><thead><tr>{columns.map(([key,label])=><th key={key}>{label}</th>)}{actions&&<th>Thao tác</th>}</tr></thead><tbody>{rows.map((row,i)=><tr key={row.id??i}>{columns.map(([key,,render])=><td key={key}>{render?render(row[key],row):row[key]??'—'}</td>)}{actions&&<td><div className="row-actions">{actions(row)}</div></td>}</tr>)}</tbody></table></div>:<Empty text="Chưa có dữ liệu trong mục này"/>;}

const managerTabs=[['overview','Tổng quan',LayoutDashboard],['reports','Thống kê và báo cáo',Activity],['orders','Đơn hàng',ShoppingBag],['products','Sản phẩm',Package],['variants','Quản lý biến thể',Boxes],['stock','Quản lý tồn kho',Boxes],['categories','Danh mục & thương hiệu',Tags],['promotions','Khuyến mãi',Ticket],['returns','Đổi / trả hàng',RotateCcw],['refunds','Hoàn tiền',Wallet],['customers','Khách hàng',Users]];
const adminTabs=[['overview','Tổng quan hệ thống',LayoutDashboard],['accounts','Tài khoản & phân quyền',Users],['logs','Nhật ký hoạt động',Activity]];
function ManagedReturn({data,close,busy,submit}){
 const [decision,setDecision]=useState(null);
 return <ReturnDetail data={data} close={close} Modal={Modal} DataTable={DataTable} statusNames={statuses}>
   <p>Khách hàng {data.customerName}</p>
   {data.status==='CHO_DUYET'&&<>
     <div className="actions"><button disabled={busy} onClick={()=>setDecision('approve')}>Duyệt</button><button disabled={busy} onClick={()=>setDecision('reject')}>Từ chối</button></div>
     {decision&&<Form key={decision} busy={busy} fields={[input('reason','Lý do xử lý')]} label={decision==='approve'?'Xác nhận duyệt':'Xác nhận từ chối'} submit={v=>submit(decision,v)}/>}
   </>}
   {data.status==='DA_DUYET'&&<Form busy={busy} label="Xác nhận nhận đủ hàng" fields={[
     ...data.items.map(line=>({...input('sellable-'+line.id,'Số đôi bán lại · '+line.name+' (0–'+line.approved+')','number'),max:line.approved})),
     input('reason','Ghi chú kiểm hàng')
   ]} submit={v=>submit('receive',{
     reason:v.reason,items:data.items.map(line=>({id:line.id,received:line.approved,sellable:Number(v['sellable-'+line.id])}))
   })}/>}
   {data.status==='DANG_XU_LY'&&<div className="actions">{data.type==='DOI'?(!data.replacementCode&&<button disabled={busy} onClick={()=>submit('create-exchange',{})}>Tạo lại đơn thay thế</button>):<button disabled={busy} onClick={()=>submit('prepare-refund',{})}>Lập bổ sung khoản hoàn</button>}<button disabled={busy} onClick={()=>submit('complete',{})}>Hoàn tất</button></div>}
 </ReturnDetail>;
}

function Workspace({user,ready,page,navigate,logout,login,notify,perform,busy,...rest}){
 const isAdmin=page.startsWith('/admin'),base=isAdmin?'/admin':'/manager',tabs=isAdmin?adminTabs:managerTabs,section=page.split(/[?#]/)[0].split('/')[2]||'overview';
 const query=new URLSearchParams(page.split('?')[1]?.split('#')[0]);
 const view=section==='stock'&&!isAdmin?query.get('view'):null;
 const tab=view==='receipts'?'receipts':view==='history'?'stock-history':section;
 const stockHistoryVariant=tab==='stock-history'?query.get('variant'):null;
 const [rows,setRows]=useState([]),[lookups,setLookups]=useState({categories:[],brands:[],sizes:[],colors:[]}),[products,setProducts]=useState([]),[report,setReport]=useState(null),[system,setSystem]=useState(null),[form,setForm]=useState(null),[order,setOrder]=useState(null),[customerOrders,setCustomerOrders]=useState(null),[search,setSearch]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true),[menu,setMenu]=useState(false),[stockFilters,setStockFilters]=useState(emptyStockFilters);
 const [managedReturn,setManagedReturn]=useState(null);
 const [receipts,setReceipts]=useState([]),[stockHistory,setStockHistory]=useState(null);
 const reloadReceipts=async()=>setReceipts(await api('/manage/receipts'));
 const loadVersion=useRef(0);
 const [variantProductId,setVariantProductId]=useState(''),[variantRows,setVariantRows]=useState([]),[inventoryRows,setInventoryRows]=useState([]);
 const allowed=user?.roles.includes(isAdmin?'SYSTEM_ADMIN':'SHOP_MANAGER');
 const load=useCallback(async()=>{if(!allowed)return;const version=++loadVersion.current;if(tab==='reports'&&!isAdmin){setError('');setLoading(false);return;}setLoading(true);try{if(isAdmin){if(tab==='overview')setSystem(await api('/admin/system'));else setRows(await api('/admin/'+tab));}else{if(tab==='overview'){setReport(await api('/manage/reports'));setRows(await api('/manage/orders'));}else if(tab==='variants'){setVariantRows(variantProductId?await api('/manage/variants?productId='+variantProductId):[]);setProducts(await api('/manage/products'));}else if(tab==='stock'){setInventoryRows(await api('/manage/stock'));setProducts(await api('/manage/products'));}else if(tab==='receipts'){setReceipts(await api('/manage/receipts'));}else if(tab==='stock-history'){const path='/manage/stock-history'+(stockHistoryVariant?'?'+new URLSearchParams({variantId:stockHistoryVariant}):'');const entries=await api(path);if(version===loadVersion.current)setStockHistory({variant:stockHistoryVariant,rows:entries});}else if(tab==='categories'){const a=await api('/manage/lookups');setLookups(a);setRows(a.categories);}else setRows(await api('/manage/'+tab));setLookups(await api('/manage/lookups'));}if(version===loadVersion.current)setError('');}catch(e){if(version===loadVersion.current)setError(e.message);}finally{if(version===loadVersion.current)setLoading(false);}},[tab,allowed,isAdmin,variantProductId,stockHistoryVariant]);
 useEffect(()=>{setSearch('');load();},[load]);
 const title=tabs.find(x=>x[0]===section)?.[1]||'Tổng quan';
 const panelTitle=tab==='receipts'?'Phiếu kho':tab==='stock-history'?'Lịch sử kho':title;
 const saveForm=async v=>{if(await form.save(v)===false)return false;setForm(null);await load();return true;};
 const showForm=(title,fields,initial,save)=>setForm({title,fields,initial,save});
 const openOrder=async id=>setOrder(await api('/orders/'+id));
 const activeRows=tab==='variants'?variantRows.filter(r=>String(r.productId)===variantProductId):tab==='stock'?inventoryRows.filter(r=>matchesStock(r,stockFilters)):tab==='receipts'?receipts:tab==='stock-history'?(stockHistory?.variant===stockHistoryVariant?stockHistory.rows:[]):rows;
 const filtered=activeRows.filter(r=>Object.values(r).some(v=>String(v).toLowerCase().includes(search.toLowerCase())));
 // Mở form thêm hoặc sửa thông tin, giữ thao tác đổi trạng thái ở nút riêng.
 const productForm=p=>{
   const fields=[input('code','Mã sản phẩm'),input('name','Tên sản phẩm'),input('description','Mô tả','textarea',true),
     input('price','Giá bán (VND)','number'),select('categoryId','Danh mục',lookups.categories),
     select('brandId','Thương hiệu',lookups.brands),input('photo','Ảnh chính','imageChoice',true)];
   const initial=p?{code:p.code,name:p.name,description:p.description,price:p.price,categoryId:p.categoryId,brandId:p.brandId,image:p.image}:{};
   showForm(p?'Chỉnh sửa sản phẩm':'Thêm sản phẩm',fields,initial,
     v=>api('/manage/products'+(p?'/'+p.id:''),imagePayload(v),p?'PUT':'POST'));
 };
 // Xác nhận với quản lý rồi gửi riêng trạng thái và tải lại danh sách khi thành công.
 const changeProductStatus=(product,status,label)=>{
   if(!window.confirm(label+' sản phẩm “'+product.name+'”?'))return;
   perform(async()=>{
     await api('/manage/products/'+product.id+'/status',{status},'PUT');
     await load();
   },'Đã cập nhật trạng thái sản phẩm.');
 };
 const taxonomyForm=(item,kind)=>{
   const title=kind==='brands'?'thương hiệu':'danh mục';
   const fields=[input('name','Tên'),select('status','Trạng thái',{HOAT_DONG:'Đang sử dụng',AN:'Ẩn'})];
   if(!item)fields.push(input('description','Mô tả','textarea',true));
   const status=item&&!item.active?'AN':'HOAT_DONG';
   showForm((item?'Sửa ':'Thêm ')+title,fields,{...item,status},v=>api('/manage/'+kind+(item?'/'+item.id:''),v,item?'PUT':'POST'));
 };
 const deleteCatalogItem=(kind,item)=>{
   const label=kind==='products'?'sản phẩm ẩn':kind==='categories'?'danh mục ẩn':'thương hiệu ẩn';
   if(window.confirm('Xóa '+label+' “'+item.name+'”?'))perform(async()=>{
     await api('/manage/'+kind+'/'+item.id,undefined,'DELETE');
     await load();
   },'Đã xóa '+label+'.');
 };
 const deleteAccount=u=>{
   if(window.confirm('Xóa tài khoản '+u.email+'? Tài khoản sẽ bị xóa khỏi danh sách. Lịch sử giao dịch vẫn được lưu.')){
     perform(async()=>{await api('/admin/accounts/'+u.id,undefined,'DELETE');await load();},'Đã xóa tài khoản.');
   }
 };
 // Form gọi API tài khoản của UserController. UserService kiểm tra quyền gán vai trò trước khi UserRepository ghi MySQL.
 const userForm=u=>{
   const staff=['SHOP_MANAGER','SYSTEM_ADMIN'];
   const choices=u?staff:['CUSTOMER','SHOP_MANAGER'];
   const canChooseRole=!u||staff.includes(u.roles);
   const fields=[input('name','Họ tên')];
   if(!u)fields.push(input('email','Email','email'),input('password','Mật khẩu tạm (ít nhất 8 ký tự)','password'));
   if(canChooseRole)fields.push(select('role','Vai trò',choices.map(value=>({value,label:roles[value]}))));
   if(u)fields.push(select('status','Trạng thái',{HOAT_DONG:'Hoạt động',BI_KHOA:'Khóa'}));
   const initial=u?{name:u.name,status:u.status,...(canChooseRole?{role:u.roles}:{})}:{role:'CUSTOMER'};
   showForm(u?'Chỉnh sửa tài khoản':'Tạo tài khoản',fields,initial,v=>api('/admin/accounts'+(u?'/'+u.id:''),v,u?'PUT':'POST'));
 };
 const localDateInput=value=>{
   const date=new Date(value);
   return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,19);
 };
 const promotionForm=p=>{
   const fields=values=>[...(p?[]:[input('code','Mã chương trình')]),input('name','Tên chương trình'),select('type','Hình thức',{PHAN_TRAM:'Giảm phần trăm',SO_TIEN:'Giảm số tiền'}),input('value',values.type==='PHAN_TRAM'?'Mức giảm (%)':'Số tiền giảm (₫)','number'),...(values.type==='PHAN_TRAM'?[{...input('maximum','Giảm tối đa (₫)','number',true),placeholder:'Để trống nếu không giới hạn tiền giảm'}]:[]),input('minimum','Đơn tối thiểu (VND)','number'),input('start','Bắt đầu (giờ địa phương)','datetime-local'),input('end','Kết thúc (giờ địa phương)','datetime-local'),
   select('status','Công bố trên Running Club',{NHAP:'Lưu bản nháp',DANG_AP_DUNG:'Kích hoạt theo lịch',...(p?{KET_THUC:'Kết thúc'}:{})})];
   const initial=p?{...p,start:localDateInput(p.start),end:localDateInput(p.end)}:{type:'PHAN_TRAM',minimum:0,status:'DANG_AP_DUNG'};
   showForm(p?'Chỉnh sửa hoặc gia hạn chương trình':'Tạo chương trình ưu đãi',fields,initial,v=>api('/manage/promotions'+(p?'/'+p.id:''),{...v,start:new Date(v.start).toISOString(),end:new Date(v.end).toISOString()},p?'PUT':'POST').then(result=>{localStorage.setItem('sole:promotions-updated',crypto.randomUUID());return result;}));
 };
 const removeDraft=p=>{
   if(window.confirm('Xóa bản nháp '+p.code+'?'))perform(async()=>{await api('/manage/promotions/'+p.id,undefined,'DELETE');localStorage.setItem('sole:promotions-updated',crypto.randomUUID());await load();},'Đã xóa bản nháp.');
 };
 // Sequence 3.2: yêu cầu xác nhận trước khi chuyển biến thể sang trạng thái ẩn.
 const hideVariant=variant=>{if(window.confirm('Ẩn biến thể '+variant.sku+'?'))perform(async()=>{await api('/manage/variants/'+variant.id,{active:0},'PUT');await load();},'Đã ẩn biến thể.');};
 const createButton=tab==='products'?()=>productForm():tab==='accounts'?()=>userForm():tab==='variants'&&variantProductId?()=>setForm({title:'Thêm biến thể',variant:true,productId:variantProductId,save:v=>api('/manage/variants',v)}):tab==='promotions'?()=>promotionForm(null):null;
 if(!ready)return <div className="loading-screen">Đang tải không gian làm việc…</div>;
 if(!allowed)return <div className="access-page"><span className="logo">SOLE STUDIO</span><Lock size={42}/><h1>{user?'Bạn chưa có quyền truy cập':'Đăng nhập vào không gian làm việc'}</h1><p>{isAdmin?'Khu vực dành cho nhân viên kỹ thuật quản trị hệ thống.':'Khu vực dành cho chủ shop quản lý hoạt động kinh doanh.'}</p><button className="button primary" onClick={user?()=>navigate('/'):login}>{user?'Về cửa hàng':'Đăng nhập'}</button>{user&&<button className="text-button" onClick={logout}>Đổi tài khoản</button>}</div>;
 return <div className={'workspace '+(menu?'menu-open':'')}><aside className="sidebar"><a className="logo" onClick={()=>navigate(base)}>SOLE<span className="logo-light">STUDIO</span><span className="logo-dot">®</span></a><div className="workspace-label"><span className="tiny-dot"/>{isAdmin?'SYSTEM ADMIN':'SHOP WORKSPACE'}<span>DEV 1.1</span></div><p className="sidebar-caption">{isAdmin?'QUẢN TRỊ KỸ THUẬT':'QUẢN LÝ CỬA HÀNG'}</p><nav>{tabs.map(([id,title,I])=><button key={id} className={section===id?'active':''} aria-current={section===id?'page':undefined} onClick={()=>{navigate(base+'/'+id);setMenu(false);}}><Icon icon={I}/>{title}{id==='orders'&&tab==='overview'&&report&&<span className="nav-count">{report.orders.reduce((s,x)=>s+x.count,0)}</span>}</button>)}</nav><div className="sidebar-bottom"><div className="store-card"><span className="store-avatar">S.</span><div><b>SOLE STUDIO</b><small><i/>Đang hoạt động</small></div></div></div></aside><div className="workspace-main"><header className="workspace-top"><div><button className="icon-button mobile-menu" onClick={()=>setMenu(!menu)} aria-label="Mở menu"><Menu/></button><span>Không gian làm việc</span><ChevronRight size={13}/><b>{title}</b></div><div><span className="today">{new Date().toLocaleDateString('vi-VN',{weekday:'short',day:'2-digit',month:'long',year:'numeric'})}</span><button className="staff-account-trigger" aria-label="Menu tài khoản" popoverTarget="staff-account-menu"><User size={18}/><ChevronDown size={13}/></button><div id="staff-account-menu" popover="auto" className="staff-account-menu"><b>{user.name}</b><small>{isAdmin?'Nhân viên kỹ thuật':'Quản lý shop'}</small><button onClick={()=>{document.getElementById('staff-account-menu')?.hidePopover();rest.changePassword();}}>Đổi mật khẩu</button><button onClick={logout}><LogOut size={15}/>Đăng xuất</button></div></div></header><main className="workspace-content"><div className={'workspace-heading'+(section==='stock'&&!isAdmin?' stock-heading':'')}><div><div className="eyebrow muted">{isAdmin?'KEEP EVERYTHING IN CONTROL':'A GOOD DAY STARTS WITH A GOOD STEP'}</div><h1>{tab==='overview'?(isAdmin?'Hệ thống trong tầm kiểm soát.':'Chào buổi mới, '+user.name.split(' ').at(-1)+'.'):title}<span className="title-dot">{tab==='overview'?'✳':''}</span></h1><p>{tab==='overview'?'Cùng nhìn lại hoạt động và những việc cần chú ý hôm nay.':'Quản lý thông tin, cập nhật và theo dõi mọi thay đổi tại đây.'}</p></div>{section==='stock'&&!isAdmin&&<div className="stock-heading-actions" role="group" aria-label="Mục quản lý tồn kho">
   <button className={'button '+(tab==='receipts'?'dark':'light')} aria-pressed={tab==='receipts'} onClick={()=>navigate(stockPath+'?view=receipts')}><Package size={16}/>Phiếu kho</button>
   <button className={'button '+(tab==='stock-history'?'dark':'light')} aria-pressed={tab==='stock-history'} onClick={()=>navigate(stockPath+'?view=history')}><Activity size={16}/>Lịch sử kho</button>
 </div>}{createButton&&<button className="button dark" onClick={createButton}><Plus size={17}/>{tab==='stock'?'Thêm biến thể':tab==='accounts'?'Tạo tài khoản':tab==='promotions'?'Tạo ưu đãi':'Thêm mới'}</button>}</div>
 {error?<div className="error-box">{error}<button onClick={load}>Thử lại</button></div>:loading?<div className="skeleton dashboard-skeleton"/>:<>
 {tab==='overview'&&(isAdmin?<><div className="stat-grid">{[['Tài khoản',system?.accounts,Users],['Phiên đang hoạt động',system?.sessions,Activity],['Bảng dữ liệu',system?.tables,Boxes],['MySQL',system?.database?.version,ShieldCheck]].map(([label,value,I])=><Stat key={label} label={label} value={value} icon={I}/>)}</div><div className="panel system-panel"><div className="panel-head"><h3>Trạng thái hệ thống</h3><span className="live-dot">Kết nối bình thường</span></div><div className="system-rows"><p><span>Cơ sở dữ liệu</span><b>{system?.database?.name}</b></p><p><span>Phiên bản MySQL</span><b>{system?.database?.version}</b></p><p><span>Phân quyền</span><b>Khách hàng · Chủ shop · Kỹ thuật</b></p><p><span>Xác thực</span><b>Phiên máy chủ · Cookie HttpOnly</b></p></div><button className="button light" onClick={()=>navigate('/admin/accounts')}>Quản lý tài khoản <ArrowRight size={15}/></button></div></>:<>
 <div className="date-toolbar"><span><span className="live-dot"/>Hoạt động kinh doanh</span>{report&&<span>{report.from} đến {report.to}</span>}<button className="small-button" onClick={()=>navigate('/manager/reports')}>Mở báo cáo <ArrowRight size={15}/></button></div>
 <div className="stat-grid"><Stat label="Doanh thu thuần" value={money(report?.revenue)} icon={Wallet} accent note="Khoản thu xác nhận − khoản hoàn xác nhận"/><Stat label="Đơn hàng trong kỳ" value={report?.orders.reduce((s,x)=>s+x.count,0)} icon={ShoppingBag} note="Tính theo ngày tạo đơn"/><Stat label="Đang chờ xác nhận" value={report?.orders.find(x=>x.status==='CHO_XAC_NHAN')?.count||0} icon={Package} note="Sẵn sàng để bạn xử lý"/><Stat label="Biến thể sắp hết" value={report?.lowStock} icon={Boxes} note="Tồn khả dụng dưới ngưỡng cảnh báo"/></div>
 <div className="dashboard-grid"><div className="panel"><div className="panel-head"><div><h3>Dòng tiền theo ngày</h3><p>Các khoản thu đã được xác nhận trong kỳ</p></div><span className="chart-legend"><i/>Đã thu</span></div>{report&&<RevenueChart daily={report.daily} from={report.from} to={report.to}/>}</div><div className="panel top-products"><div className="panel-head"><h3>Sản phẩm bán chạy</h3><ArrowUpRight size={18}/></div>{report?.top.length?report.top.slice(0,5).map((p,i)=><div className="top-product" key={p.id}><span>0{i+1}</span><div><b>{p.name}</b><small>{p.quantity} đôi bán ròng</small></div><strong>{money(p.amount)}</strong></div>):<Empty text="Chưa có doanh số đủ điều kiện"/>}</div></div>
 <div className="panel"><div className="panel-head"><div><h3>Đơn hàng gần đây</h3><p>Mọi hành trình mới bắt đầu từ một đơn hàng.</p></div><button className="text-button" onClick={()=>navigate('/manager/orders')}>Xem tất cả <ArrowRight size={15}/></button></div><DataTable rows={rows.slice(0,5)} columns={orderColumns} actions={r=><button className="icon-button" aria-label="Xem đơn" onClick={()=>perform(()=>openOrder(r.id),'')}><ArrowUpRight size={17}/></button>}/></div>
 </>)}
 {!isAdmin&&tab==='reports'&&<ReportWorkspace api={api} DataTable={DataTable} statusLabels={statuses} money={money}/>}
 {tab!=='overview'&&tab!=='reports'&&<div className="panel"><div className="panel-head"><div><h3>{panelTitle}</h3><p>{filtered.length} {tab==='products'?'sản phẩm':'bản ghi'}</p></div><label className="search-box"><Search size={16}/><input aria-label="Tìm trong danh sách" placeholder="Tìm trong danh sách…" value={search} onChange={e=>setSearch(e.target.value)}/></label></div>
 {tab==='orders'&&<DataTable columns={orderColumns} rows={filtered} actions={r=><button className="small-button" onClick={()=>perform(()=>openOrder(r.id),'')}><Eye size={15}/>Chi tiết</button>}/>}
 {tab==='products'&&<DataTable rows={filtered} columns={[["image","Sản phẩm",(v,r)=><div className="table-product"><img src={v} alt=""/><div><b>{r.name}</b><small>{r.code}</small></div></div>],['category','Danh mục'],['price','Giá bán',money],['stock','Tồn khả dụng'],['status','Trạng thái',v=><Badge value={v}/>]]} actions={r=><>
   <button className="small-button" onClick={()=>productForm(r)}><Pencil size={14}/>Sửa</button>
   {r.status!=='NGUNG_BAN'&&<button className="small-button" disabled={busy} onClick={()=>changeProductStatus(r,'NGUNG_BAN','Ngừng kinh doanh')}>Ngừng kinh doanh</button>}
   {r.status!=='AN'&&<button className="small-button" disabled={busy} onClick={()=>changeProductStatus(r,'AN','Ẩn')}>Ẩn</button>}
   {r.status!=='DANG_BAN'&&<button className="small-button" disabled={busy} onClick={()=>changeProductStatus(r,'DANG_BAN','Mở bán lại')}>Mở bán lại</button>}
   {r.status==='AN'&&!r.hasOrders&&<button className="small-button" disabled={busy} onClick={()=>deleteCatalogItem('products',r)}>Xóa sản phẩm</button>}
 </>}/>}
 {tab==='variants'&&<VariantWorkspace rows={filtered} products={products} productId={variantProductId} chooseProduct={setVariantProductId}
    lookups={lookups} DataTable={DataTable} hide={hideVariant} edit={r=>showForm('Sửa biến thể',[
      select('sizeId','Kích cỡ',lookups.sizes),select('colorId','Màu sắc',lookups.colors),input('price','Giá riêng (VND)','number',true),
      select('active','Kinh doanh',[{value:1,label:'Đang bán'},{value:0,label:'Ẩn'}])
    ],{...r,active:r.active?1:0},v=>api('/manage/variants/'+r.id,{...v,active:Number(v.active)},'PUT'))}
    remove={r=>{if(window.confirm('Xóa biến thể '+r.sku+'?'))perform(async()=>{await api('/manage/variants/'+r.id,undefined,'DELETE');await load();},'Đã xóa biến thể.');}}/>}
 {tab==='stock'&&<>
   <StockFilters products={products} lookups={lookups} filters={stockFilters} change={setStockFilters} reset={()=>{setStockFilters(emptyStockFilters);setSearch('');}}/>
   <DataTable rows={filtered} columns={[['name','Sản phẩm',(v,r)=><div><b>{v}</b><small className="block">{r.productCode} · {r.sku}</small></div>],
     ['size','EU'],['color','Màu'],['stock','Tồn thực tế'],['reserved','Đang giữ'],['available','Khả dụng',(v,r)=><span className={v<=r.warning?'low-stock':''}>{v}</span>],['warning','Ngưỡng']]}
     actions={r=><><button className="small-button" onClick={()=>navigate(stockPath+'?view=receipts&variant='+r.id+'&type=NHAP')}>Nhập kho</button>
       <button className="small-button" onClick={()=>navigate(stockPath+'?view=receipts&variant='+r.id+'&type=DIEU_CHINH')}>Điều chỉnh tồn</button>
       <button className="small-button" onClick={()=>showForm('Ngưỡng cảnh báo tồn',[input('warning','Cảnh báo khi khả dụng ≤','number')],{warning:r.warning},v=>api('/manage/stock/'+r.id+'/warning',v,'PUT'))}>Ngưỡng</button></>}/>
 </>}
 {tab==='receipts'&&<ReceiptWorkspace key={page} entry={query.toString()} api={api} perform={perform} busy={busy} rows={filtered} reload={reloadReceipts} Modal={Modal} DataTable={DataTable}/>}
 {tab==='stock-history'&&<DataTable rows={filtered} columns={[["date","Thời điểm",date],['sku','SKU'],['type','Nghiệp vụ'],['quantity','Tăng/giảm tồn'],['reservedChange','Tăng/giảm giữ'],['stock','Tồn sau'],['reserved','Giữ sau'],['actor','Người xử lý'],['reason','Lý do']]}/>}

 {tab==='categories'&&<div className="taxonomy-columns">{[['categories','Danh mục'],['brands','Thương hiệu']].map(([kind,label])=><div key={kind}><div className="panel-head"><h4>{label}</h4><button className="small-button" onClick={()=>taxonomyForm(null,kind)}><Plus size={14}/>Thêm</button></div><DataTable rows={lookups[kind]} columns={[["name","Tên"],['active','Trạng thái',v=><Badge value={v?'HOAT_DONG':'AN'}/>]]} actions={r=><><button className="icon-button" aria-label="Sửa" onClick={()=>taxonomyForm(r,kind)}><Pencil size={14}/></button>{!r.active&&<button className="small-button" onClick={()=>deleteCatalogItem(kind,r)}>Xóa</button>}</>}/></div>)}</div>}
 {tab==='promotions'&&<DataTable rows={filtered} columns={[["code","Mã ưu đãi"],['name','Chương trình'],['value','Mức giảm',(v,r)=>r.type==='PHAN_TRAM'?v+'%':money(v)],['minimum','Đơn tối thiểu',money],['visible','Running Club',v=>v?'Đang hiển thị':'Chưa hiển thị'],['end','Kết thúc',date],['status','Trạng thái',v=><Badge value={v}/>]]} actions={r=><><button className="small-button" onClick={()=>promotionForm(r)}><Pencil size={14}/>Cập nhật</button>{r.status==='NHAP'&&<button className="small-button" onClick={()=>removeDraft(r)}>Xóa nháp</button>}</>}/>}
 {tab==='customers'&&<DataTable rows={filtered} columns={[["name","Khách hàng"],['email','Email'],['phone','Điện thoại'],['orders','Số đơn'],['total','Tổng giá trị đơn',money]]} actions={r=><button className="small-button" onClick={()=>perform(async()=>setCustomerOrders({name:r.name,orders:await api('/manage/customers/'+r.id+'/orders')}),'')}>Lịch sử đơn <ArrowUpRight size={13}/></button>}/>}
 {tab==='returns'&&<DataTable rows={filtered} columns={[['code','Mã yêu cầu'],['type','Loại yêu cầu',v=>v==='DOI'?'Đổi':'Trả'],['name','Khách hàng'],['product','Sản phẩm'],['quantity','SL'],['status','Trạng thái',v=><Badge value={v}/>]]} actions={r=><button className="small-button" disabled={busy} onClick={()=>perform(async()=>setManagedReturn(await api('/manage/returns/'+r.id)),'')}>Xem chi tiết</button>}/>}
 {tab==='refunds'&&<DataTable rows={filtered} columns={[["code","Đơn hàng"],['amount','Tiền hoàn',money],['reason','Lý do'],['date','Ngày tạo',date],['status','Trạng thái',v=><Badge value={v}/>]]} actions={r=>r.status==='THAT_BAI'?<button className="small-button" onClick={()=>showForm('Thử lại hoàn tiền',[input('reason','Lý do thử lại')],{},v=>api('/manage/refunds/'+r.id+'/retry',v))}>Thử lại hoàn tiền</button>:['CHO_XU_LY','DANG_XU_LY'].includes(r.status)?<><button className="small-button" onClick={()=>showForm('Xác nhận đã hoàn tiền',[input('proof','Mã giao dịch / bằng chứng hoàn tiền')],{},v=>api('/manage/refunds/'+r.id+'/confirm',v))}>Xác nhận đã hoàn</button><button className="small-button" onClick={()=>showForm('Ghi nhận hoàn tiền thất bại',[input('reason','Lý do thất bại')],{},v=>api('/manage/refunds/'+r.id+'/failure',v))}>Hoàn thất bại</button></>:null}/>}
 {tab==='accounts'&&<DataTable rows={filtered} columns={[["name","Họ tên"],['email','Email'],['roles','Vai trò',v=><span className="role-label">{v?.split(',').map(x=>roles[x]||x).join(', ')}</span>],['status','Trạng thái',v=><Badge value={v}/>],['date','Ngày tạo',date]]} actions={r=>r.id!==user.id?<><button className="small-button" onClick={()=>userForm(r)}><Pencil size={14}/>{['SHOP_MANAGER','SYSTEM_ADMIN'].includes(r.roles)?'Phân quyền':'Chỉnh sửa'}</button>{r.status==='BI_KHOA'&&r.roles?.split(',').every(role=>['CUSTOMER','SHOP_MANAGER'].includes(role))&&<button className="small-button" onClick={()=>deleteAccount(r)}>Xóa tài khoản</button>}</>:<span className="fine">Bạn</span>}/>}
 {tab==='logs'&&<DataTable rows={filtered} columns={[["date","Thời điểm",date],['name','Người thực hiện'],['action','Thao tác'],['object','Đối tượng'],['content','Nội dung'],['result','Kết quả',v=><span className={v==='THANH_CONG'?'badge green':'badge red'}>{v==='THANH_CONG'?'Thành công':'Thất bại'}</span>]]}/>}
 </div>}
 </>}
 <div className="workspace-footer"><span>SOLE STUDIO WORKSPACE · NHÓM 19</span><span><span className="tiny-dot"/>Mỗi thay đổi quan trọng đều được ghi nhận.</span></div>
 </main></div>{tab==='returns'&&managedReturn&&<ManagedReturn data={managedReturn} close={()=>setManagedReturn(null)} busy={busy} submit={(action,values)=>perform(async()=>{const path='/manage/returns/'+managedReturn.id;const result=await api(path+'/action',{...values,action});setManagedReturn(await api(path));await load();notify(result.message||'Đã lưu thay đổi.');},'')}/>} {form&&<Modal title={form.title} close={()=>setForm(null)}>{form.variant?<VariantCreate productId={form.productId} products={products} lookups={lookups} setLookups={setLookups} api={api} perform={perform} busy={busy} onSave={v=>perform(()=>saveForm(v))}/>:<Form fields={form.fields} initial={form.initial} busy={busy} submit={v=>perform(async()=>{if(await saveForm(v))notify('Đã lưu thay đổi.');},'')}/>}</Modal>}{customerOrders&&<Modal title={'Đơn hàng · '+customerOrders.name} close={()=>setCustomerOrders(null)} wide><DataTable rows={customerOrders.orders} columns={orderColumns} actions={r=><button className="small-button" onClick={()=>perform(async()=>{setCustomerOrders(null);await openOrder(r.id);},'')}>Xem đơn</button>}/></Modal>}{order&&<OrderModal order={order} close={()=>setOrder(null)} context={{user,perform,notify,busy,...rest}} managed refresh={async()=>{await load();await openOrder(order.id);}}/>}</div>;
}
const orderColumns=[['code','Mã đơn',(v)=><b className="order-code">{v}</b>],['name','Khách hàng'],['date','Ngày đặt',date],['total','Tổng tiền',money],['status','Trạng thái',v=><Badge value={v}/>]];
function Stat({label,value,icon:I,accent,note}){return <div className={'stat '+(accent?'accent':'')}><div><span>{label}</span><Icon icon={I}/></div><strong>{value??'—'}</strong><small>{note||'Dữ liệu hệ thống hiện tại'}</small></div>;}
function RevenueChart({daily,from,to}){const start=new Date(from).getTime(),end=new Date(to).getTime(),days=Math.min(366,Math.max(1,Math.round((end-start)/86400000)+1));const values=Array.from({length:days},(_,i)=>{const key=new Date(start+i*86400000).toISOString().slice(0,10);return daily.find(d=>String(d.day).slice(0,10)===key)?.income||0;});const max=Math.max(...values,1),points=values.map((v,i)=>`${50+(i/(days-1||1))*610},${185-v/max*135}`).join(' ');return <div className="revenue-chart"><svg viewBox="0 0 700 235" role="img" aria-label="Biểu đồ khoản thu đã xác nhận theo ngày"><defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#cfe59e" stopOpacity=".5"/><stop offset="100%" stopColor="#cfe59e" stopOpacity="0"/></linearGradient></defs>{[0,1,2,3].map(i=><g key={i}><line x1="50" x2="665" y1={50+i*45} y2={50+i*45} stroke="#edf0eb" strokeDasharray="4 5"/><text x="0" y={54+i*45} fill="#999f99" fontSize="10">{Math.round(max*(1-i/3)/1000000)}tr</text></g>)}<polygon points={`50,185 ${points} 660,185`} fill="url(#chart-fill)"/><polyline points={points} fill="none" stroke="#667f3f" strokeWidth="2.5" strokeLinejoin="round"/><text x="50" y="220" fill="#949a93" fontSize="11">{from.split('-').reverse().join('/')}</text><text x="660" y="220" textAnchor="end" fill="#949a93" fontSize="11">{to.split('-').reverse().join('/')}</text></svg></div>;}

createRoot(document.getElementById('root')).render(<App/>);
