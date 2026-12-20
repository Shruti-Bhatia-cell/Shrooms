const preview = document.documentElement.hasAttribute('data-preview')
const assets = preview ? 'web/' : '/'
const $ = (s, root = document) => root.querySelector(s)
const main = $('#main'), dialog = $('#dialog')
const esc = s => String(s ?? '').replace(/[<>&"']/g, c => ({'<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&#39;'}[c]))
const money = n => '₹' + Number(n).toLocaleString('en-IN')
const dateText = s => new Date(s).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})
const drawings = {
 search:'<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5 5"/>',
 bag:'<path d="M4.5 7.5h15l1.2 12a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM8.5 10V6a3.5 3.5 0 0 1 7 0v4"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4.5 21a7.5 7.5 0 1 1 15 0"/>',
 heart:'<path d="M12 21 3.9 13C-2.6 6.3 6.1-1 12 5.7 17.9-1 26.6 6.3 20.1 13Z"/>',
 arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>', back:'<path d="M21 12H4m7-7-7 7 7 7"/>',
 plus:'<path d="M5 12h14M12 5v14"/>', minus:'<path d="M5 12h14"/>',
 close:'<path d="m5 5 14 14M5 19 19 5"/>', menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 check:'<path d="m4 13 5 5L20 6"/>', pin:'<path d="M20 10q0 6-8 12Q4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
 photo:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m4 18 5-5 3 3 5-6 4 5"/>',
}
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${drawings[name]}</svg>`
const mountain = `<svg class="mountain" viewBox="0 0 56 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="m2 25 13-16 5 5L30 2l10 14 4-5 10 14M12 25l9-12m20 3 6 9M23 11l4 1 3-4 3 5 3-2M11 14l4 1 2-3m1 13 5-6 2 2 4-5 7 9"/></svg>`
const sprig = `<svg class="sprig" viewBox="0 0 46 46" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 42Q15 23 33 12M9 35Q2 24 12 13Q15 28 9 35ZM17 25Q14 10 25 5Q25 15 17 25ZM28 16Q31 5 43 4Q40 15 28 16ZM22 22Q29 16 42 21Q31 29 22 22ZM12 33Q20 26 32 33Q22 39 12 33Z" /></svg>`
const brand = `<a href="#home" class="brand"><img src="${assets}mark.svg" alt=""><span>Pahadi<small>Mushrooms</small></span></a>`
const btn = (action,label,content,cls='ibtn',data='') => `<button type="button" class="${cls}" data-action="${action}" aria-label="${esc(label)}" ${data}>${content}</button>`
const closeBtn = btn('close','Close',icon('close'),'ibtn close')
const errorBox = '<p class="error" role="alert"></p>'
let products=[], team=[], categories=[], stages=[], user=null, today='', cart=[], likes=[], checkout=null
let filter='All', sort='default', page='', toastTimer, renderId=0
const byId = id => products.find(p => p.id===Number(id))
const available = p => p && (p.stock==='available' || p.stock==='scheduled' && p.availableOn<=today)
const stockLabel = p => available(p) ? 'Available' : p?.stock==='scheduled' ? 'Available '+dateText(p.availableOn) : 'Out of stock'
const storeKey = () => 'pahadi-v1-' + (user?.id || 'guest')
function persist(){
  if(preview)return
  try { localStorage.setItem(storeKey(), JSON.stringify({cart,likes})) }
  catch { toast('Your browser could not save this cart for later.') }
}
async function api(path,data){
  if(preview)return previewShop.api(path,data)
  let res
  try {
    res=await fetch('/api/'+path, data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)} : {})
  } catch { throw Error('Can’t reach the farm shop. Check your connection and try again.') }
  const out=await res.json().catch(()=>{throw Error('The shop is unavailable. Please try again.')})
  if(!res.ok) throw Object.assign(Error(out.error),{status:res.status})
  return out
}
async function loadShop(){
  const shop=await api('shop')
  ;({products,team=[],categories,stages,user,today}=shop)
  if(preview)return
  let saved
  try { saved=JSON.parse(localStorage.getItem(storeKey())) } catch {}
  cart=saved?.cart || []
  likes=saved?.likes || []
}
function toast(text){
  $('#toast').textContent=text
  $('#toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000)
}
function shell(){
  $('#header').innerHTML=`<div class="wrap nav">${btn('menu','Open menu',icon('menu'),'ibtn mobile')}${brand}
  <nav>${[['home','Home'],['shop','Shop Now'],['about','About Us']].map(([key,name])=>`<a href="#${key}" ${page===key?'aria-current="page"':''}>${name}</a>`).join('')}</nav>
  <div class="tools">${btn('search','Search products',icon('search'))}
  ${btn('account',user?'My account':'Sign in',icon('user'),'ibtn account'+(user?' logged':''))}
  <span class="divider"></span>${btn('cart','Open cart',icon('bag')+'<b id="count">'+cart.reduce((n,x)=>n+x.qty,0)+'</b>','ibtn bag')}</div></div>`
  $('#footer').innerHTML=`<div class="wrap"><div class="foot-grid">
  <div>${brand}<p>Grown and made with care in the hills of Himachal Pradesh, India.</p></div>
  <div><h4>Explore</h4><a href="#shop">Shop Now</a><a href="#about">About Us</a><button data-action="saved">Saved items</button></div>
  <div><h4>Your account</h4><button data-action="account">${user?'My account':'Customer login'}</button><button data-action="orders">My orders</button><button data-action="admin">${preview?'Admin demo':'Admin login'}</button></div>
  <div><h4>${preview?'Project demo':'Contact us'}</h4>${preview?'<a href="https://github.com/Shruti-Bhatia-cell/Shrooms">Source on GitHub ↗</a>':'<a href="mailto:hello@pahadimushrooms.example">hello@pahadimushrooms.example</a>'}<span>Solan, Himachal Pradesh</span><button data-action="feedback">${preview?'Try sample feedback':'Send feedback'} ${icon('arrow')}</button></div>
  </div><div class="copyright">© ${new Date().getFullYear()} Pahadi Mushrooms. All rights reserved.<button data-action="information">Delivery &amp; privacy</button></div></div>`
}
function photo(p,cls=''){
  return p?.image ? `<img loading="lazy" class="${cls}" src="${esc(p.image)}" alt="${esc(p.name)}">` : `<div class="placeholder ${cls}">${icon('photo')}<small>Photo coming soon</small></div>`
}
function packOptions(p){
  return Object.entries(p.packs).map(([s,n],i)=>btn('size',s,esc(s),'size'+(!i?' chosen':''),`data-size="${esc(s)}" data-price="${n}" aria-pressed="${!i}"`)).join('')
}
function actionButtons(p){
  return available(p) ? `<div class="actions">${btn('add','Add to cart',icon('bag')+'Add to cart','button outline')}${btn('buy','Buy now','Buy now','button')}</div>` : `<div class="stock unavailable">${stockLabel(p)}</div>`
}
function heart(id){
  const liked=likes.includes(id)
  return btn('like',liked?'Remove from saved':'Save item',icon('heart'),'ibtn like',`aria-pressed="${liked}"`)
}
function card(p){
  return `<article class="card" data-id="${p.id}"><div class="card-photo">
    <button class="fill" data-action="detail" aria-label="View ${esc(p.name)}">${photo(p)}</button>
    ${!available(p)?'<span class="tag muted">Unavailable</span>':p.id===9?'<span class="tag">Signature</span>':p.id===1?'<span class="tag">Bestseller</span>':''}
    ${heart(p.id)}</div>
    <div class="card-name"><h3><button data-action="detail">${esc(p.name)}</button></h3><strong class="price">${money(Object.values(p.packs)[0])}</strong></div>
    <div class="sizes">${packOptions(p)}</div>
    ${actionButtons(p)}</article>`
}
function home(){
  const featured=[1,10,9,3,12,2,14,4,11,13,15,5,6,7,8].map(byId).filter(p=>p?.featured)
  const more=products.filter(p=>p.featured&&!featured.includes(p))
  const selection=[...more,...featured]
  return `<section class="hero"><div class="wrap">
    <div class="hero-text"><div class="eyebrow">${mountain}Grown in Himachal Pradesh</div>
    <h1>Little fungi.<br><em>Big flavour.<svg viewBox="0 0 300 22" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="M1 18Q112 -8 288 8Q307 12 291 12Q148 4 6 21Z"/></svg></em></h1>
    <p>Fresh mushrooms and small-batch treats, grown and crafted with care by farmers in the hills of Himachal.</p>
    <div class="hero-links"><a class="button" href="#shop">Shop Now ${icon('arrow')}</a><a href="#about" class="link">Our Story</a></div>
    </div><img src="${assets}seal.svg" class="seal" alt="Farm fresh, hand picked">
  </div></section>
  <section class="wrap favourites"><div class="section-head"><h2>Farm Favourites ${sprig}</h2>
  <div><a href="#shop" class="link">View all products</a>${btn('prev','Previous favourites',icon('back'),'ibtn round')}${btn('next','Next favourites',icon('arrow'),'ibtn round')}</div></div>
  <div class="rail">${(selection.length?selection:products).map(card).join('')}</div></section>
  ${byId(9)?`<section class="spot wrap" data-id="9">${photo(byId(9))}<div><div class="eyebrow">The house special</div><h2>${esc(byId(9).name)}</h2><p>${esc(byId(9).description)}</p>${btn('detail','Explore the house special','Explore product '+icon('arrow'),'button')}</div></section>`:''}
  <section class="story wrap"><div><div class="eyebrow">${mountain} Our roots</div><h2>At home in the hills</h2><p>In Himachal Pradesh, pine forests give way to terraced fields and little hillside farms. This is where our growers tend eight kinds of mushrooms, from the first pinhead to the final pick.</p><a href="#about" class="link">Meet our farmers ${icon('arrow')}</a></div><img loading="lazy" src="${assets}images/Team8.jpg" alt="Rumi Devi with her shiitake harvest"><img loading="lazy" src="${assets}images/Team4.jpg" alt="Ram Swaroop with enoki"></section>`
}
function about(){
  const profiles=team.filter(member=>member.visible)
  const manage=user?.role==='admin'?btn('manage-team','Manage team','Manage team '+icon('arrow'),'link'):''
  return `<div class="wrap block"><section class="story intro"><div><div class="eyebrow">${mountain} About us</div><h1>Rooted in <em>Himachal.</em></h1>
  <p>Our mornings start in the growing sheds above Solan. Before the hills warm up, we check the moisture, let in fresh air and pick the clusters that opened overnight.</p>
  <p>We started Pahadi Mushrooms to give hill farmers a steady market and bring more of each harvest to the table. The caps that are too small for a perfect punnet still make a wonderful pickle. Others dry slowly for powders and our signature seasoning.</p></div>
  <img src="${assets}images/Team7.jpg" alt="Shreya and Seema baking mushroom cookies"><img src="${assets}images/Team5.jpg" alt="The pickle kitchen"></section>
  ${profiles.length||manage?`<div class="section-head team-head"><h2>Meet our team ${sprig}</h2>${manage}</div>
  <div class="team">${profiles.map(member=>`<article>${photo(member)}<h3>${esc(member.name)}</h3><p>${esc(member.role)}</p></article>`).join('')}</div>`:''}</div>`
}
function shop(){
  let list=products.filter(p=>filter==='All'||p.category===filter)
  if(sort==='stock') list=list.filter(available)
  if(['low','high'].includes(sort)) list.sort((a,b)=>(Object.values(a.packs)[0]-Object.values(b.packs)[0])*(sort==='low'?1:-1))
  return `<section class="wrap block"><div class="eyebrow">${mountain} Pahadi Mushrooms</div><h1>Farm shop ${sprig}</h1>
  <div class="filters"><div class="tabs">${['All',...categories].map(c=>btn('filter',c,c,'pill'+(filter===c?' active':''),`data-cat="${c}"`)).join('')}</div>
  <select aria-label="Sort products" id="sort">${Object.entries({default:'Featured',low:'Price: low first',high:'Price: high first',stock:'In stock only'}).map(([k,n])=>`<option value="${k}" ${k===sort?'selected':''}>${n}</option>`).join('')}</select></div>
  <div class="grid">${list.map(card).join('')||'<p>No items match these filters.</p>'}</div></section>`
}
function modal(title,html,cls=''){
  dialog.className=cls
  dialog.innerHTML=`<div class="dialog-head"><h2 id="dialogTitle">${esc(title)}</h2>${closeBtn}</div>${html}`
  if(!dialog.open) dialog.showModal()
  dialog.scrollTop=0
  $('input[autofocus]',dialog)?.focus()
}
function detail(p){
  modal(p.name,`<div class="detail" data-id="${p.id}"><div class="card-photo">${photo(p)}${heart(p.id)}</div>
  <div><div class="eyebrow">${esc(p.category)}</div><p>${esc(p.description)}</p>
  <h3 class="price">${money(Object.values(p.packs)[0])}</h3><div class="sizes">${packOptions(p)}</div>
  ${actionButtons(p)}</div></div>`,'wide')
}
function mini(p){
  return `<button data-id="${p.id}" data-action="detail" class="mini">${photo(p)}<span>${esc(p.name)}<small>${money(Object.values(p.packs)[0])} · ${stockLabel(p)}</small></span>${icon('arrow')}</button>`
}
function search(value=''){
  const list=products.filter(p=>(p.name+' '+p.category).toLowerCase().includes(value.toLowerCase().trim()))
  $('#matches').innerHTML=list.map(mini).join('')||'<p>No matches. Try “oyster”, “chips” or “powder”.</p>'
}
function input(name,label,type='text',attrs='',value=''){
  return `<label>${label}<input type="${type}" name="${name}" ${attrs} value="${esc(value)}"></label>`
}
const emailInput=()=>input('email','Email address','email','required maxlength="254" autocomplete="email"',user?.email)
function auth(mode='login'){
  const signUp=mode==='register', admin=mode==='admin-login'
  const title=admin?'Admin login':signUp?'Create account':'Customer login'
  modal(title,`<form data-form="${mode}">
    ${checkout?'<p>Sign in as a customer to finish billing. Your items are saved.</p>':''}
    ${signUp?input('name','Full name','text','required minlength="2" maxlength="100" autocomplete="name"'):''}
    ${emailInput()}${input('password','Password'+(signUp?' (at least 8 characters)':''),'password',`required maxlength="128" ${signUp?'minlength="8"':''} autocomplete="${signUp?'new':'current'}-password"`)}
    ${errorBox}<button class="button">${signUp?'Create account':'Sign in'} ${icon('arrow')}</button>
    </form><div class="auth-links">
    ${admin?'':signUp?'Already registered? <button data-action="login" class="link">Sign in</button>':'New here? <button data-action="register" class="link">Create account</button>'}
    <button class="link" data-action="${admin?'login':'admin'}">${admin?'Customer':'Admin'} login</button></div>`)
}
function account(){
  if(preview)return modal('Explore the demo',`<p>Try both roles without signing in. Changes stay in this tab until you refresh.</p><div class="stack">
    <a class="button" href="#orders">My orders</a><a class="button outline" href="#admin">Admin demo</a>
    ${btn('saved','Saved items',icon('heart')+' Saved items','button outline')}
    ${btn('reload','Reset demo','Reset demo','link')}</div>`)
  if(!user) return auth()
  modal(user.name,`<p>${esc(user.email)}</p><div class="stack">
    <a class="button" href="#${user.role==='admin'?'admin':'orders'}">${user.role==='admin'?'Admin dashboard':'My orders'} ${icon('arrow')}</a>
    ${btn('saved','Saved items',icon('heart')+' Saved items','button outline')}
    ${btn('logout','Log out','Log out','link')}</div>`)
}
function feedback(){
  if(preview)return modal('Sample feedback',`<form data-form="feedback">
    <p>Choose a sample message to see how it appears in the admin dashboard. Nothing is sent.</p>
    <label>Message<select name="message">${options(['The oyster mushrooms were delicious!','Could you add a larger seasoning pack?','I would love to see recipes.'])}</select></label>
    ${errorBox}<button class="button">Add sample feedback</button></form>`)
  modal('Send feedback',`<form data-form="feedback">${input('name','Name','text','required maxlength="100"',user?.name)}
  ${emailInput()}<label>Message<textarea name="message" required minlength="3" maxlength="1500" rows="5"></textarea></label>${errorBox}<button class="button">Send to the farm ${icon('arrow')}</button></form>`)
}
const itemTotal = lines => lines.reduce((t,x)=>t+x.price*x.qty,0)
function mergeItem(item){
  const existing=cart.find(x=>x.id===item.id&&x.size===item.size)
  if(existing) existing.qty=Math.min(99,existing.qty+item.qty)
  else cart.push({...item})
}
function refreshCart(){
  cart.forEach(x=>{ const p=byId(x.id); if(p?.packs[x.size]) x.price=p.packs[x.size] })
  persist()
  shell()
}
function openCart(){
  refreshCart()
  let invalid=false
  const rows=cart.map((x,i)=>{
    const p=byId(x.id), ok=available(p)&&p.packs[x.size]
    if(!ok) invalid=true
    return `<div class="cart-line" data-index="${i}">${photo(p)}
      <div><h4>${esc(p?.name||'Removed product')}</h4><small>${esc(x.size)} · ${money(x.price)}</small>
        ${ok?`<div class="qty">${btn('decrease','Decrease quantity',icon('minus'),'ibtn',x.qty<=1?'disabled':'')}<b>${x.qty}</b>${btn('increase','Increase quantity',icon('plus'),'ibtn',x.qty>=99?'disabled':'')}</div>`:`<p class="error">${available(p)?'Pack unavailable':stockLabel(p)}</p>`}
      </div><div><strong>${money(x.price*x.qty)}</strong><button class="remove" data-action="remove">Remove</button></div></div>`
  }).join('')
  modal('Your cart',cart.length?`<div class="cart-list">${rows}</div><div class="total">Subtotal <b>${money(itemTotal(cart))}</b></div>
  ${invalid?'<p class="error">Remove unavailable items to continue.</p>':btn('checkout','Proceed to billing','Proceed to billing '+icon('arrow'),'button full')}
  <a class="link continue" href="#shop">Continue shopping</a>`:`<div class="empty">${icon('bag')}<h3>Your cart is empty</h3><a class="button" href="#shop">Shop Now ${icon('arrow')}</a></div>`,'drawer')
}
function beginOrder(line){
  if(!preview&&user?.role==='admin') return modal('Customer account required','<p>Log out of the farm dashboard to shop with a customer account.</p><button class="button" data-action="logout">Log out</button>')
  checkout={request:crypto.randomUUID(),items:line?[line]:cart.map(x=>({...x})),fromCart:!line}
  if(!user) return auth()
  if(page==='billing'){
    dialog.close()
    main.innerHTML=billing()
    window.scrollTo(0,0)
  }else go('billing')
}
function billing(){
  if(!checkout || !user) return empty('Start with a product','Select a pack from the shop to begin billing.')
  return `<section class="wrap block"><div class="eyebrow">Your order · Billing</div><h1>Billing &amp; delivery</h1>
   <div class="billing"><form data-form="billing">
   ${preview?`<h3>Sample delivery details</h3><p>Demo shopper<br>Sample House, Orchard Road<br>Solan, Himachal Pradesh 173212</p>
   <p>This simulation uses a fictional address. Nothing will be sent, charged or delivered.</p>
   ${errorBox}<button class="button">Simulate order ${icon('arrow')}</button>`:`
   ${input('name','Full name','text','required minlength="2" maxlength="100" autocomplete="name"',user.name)}
   ${input('phone','Mobile number','tel','autocomplete="tel-national" inputmode="numeric" required maxlength="10" pattern="[6-9][0-9]{9}" title="Enter a 10-digit Indian mobile number"')}
   ${input('address','House number, street and locality','text','autocomplete="street-address" required minlength="5" maxlength="250"')}
   <div class="pair">${input('city','City or town','text','required minlength="2" maxlength="80" autocomplete="address-level2"')}
   ${input('state','State','text','required minlength="2" maxlength="80" autocomplete="address-level1"')}</div>
   ${input('pin','PIN code','text','autocomplete="postal-code" required inputmode="numeric" maxlength="6" pattern="[1-9][0-9]{5}" title="Enter a 6-digit PIN code"')}
   ${errorBox}<p>Placing this order sends an unpaid request to the farm. No payment will be taken.</p>
   <button class="button">Place order ${icon('arrow')}</button>`}</form>
   <aside class="panel"><h3>Order summary</h3>${checkout.items.map(x=>`<div class="mini">${photo(byId(x.id))}<span>${esc(byId(x.id)?.name)}<small>${esc(x.size)} × ${x.qty}</small></span><b>${money(x.price*x.qty)}</b></div>`).join('')}
   <div class="total">Delivery <b>Free</b></div><div class="total">Total <b>${money(itemTotal(checkout.items))}</b></div><p>${esc(user.email)}</p></aside></div></section>`
}
function empty(title,message,link='#shop',name='Shop Now'){
  return `<div class="empty wrap"><h2>${title}</h2><p>${message}</p><a class="button" href="${link}">${name} ${icon('arrow')}</a></div>`
}
function ordersView(orders,admin=false){
  return orders.map(o=>{
    const d=o.details
    return `<article class="panel order"><div class="order-head"><h3>#PM${o.id}</h3><span>${dateText(o.created)}</span><b>${o.status}</b></div>
    ${o.items.map(x=>`<div class="line"><span>${esc(x.name)} · ${esc(x.size)} × ${x.qty}</span><b>${money(x.price*x.qty)}</b></div>`).join('')}
    <div class="total">Total · Unpaid <b>${money(o.total)}</b></div>
    <p>${esc(d.name)} · ${esc(d.phone)} · ${esc(d.email)}<br>${esc(d.address)}, ${esc(d.city)}, ${esc(d.state)} ${esc(d.pin)}</p>
    ${admin?`<form class="plan" data-form="plan" data-id="${o.id}"><div class="pair"><label>Order stage<select name="status">${options(stages,o.status)}</select></label>
    ${input('plan','Dispatch date','date','',o.plan)}</div>${input('note','Private packing note','text','maxlength="700"',o.note)}${errorBox}<button class="button">Save plan</button></form>`:o.plan?'<p>Planned dispatch · '+dateText(o.plan)+'</p>':''}</article>`
  }).join('')||'<p>No orders yet.</p>'
}
function options(values,current){
  return values.map(v=>`<option ${v===current?'selected':''}>${esc(v)}</option>`).join('')
}
let adminTab='Overview',adminOrders=[],messages=[]
const teamSections=['Growers','Product teams']
function teamManager(){
  return `<div class="section-head team-head">
    ${btn('new-member','Add member or team',icon('plus')+'Add member or team','button')}
    <a class="link" href="#about">View About Us ${icon('arrow')}</a></div>
    ${teamSections.map(section=>{
      const members=team.filter(member=>member.section===section)
      return `<section class="team-section"><h3>${section}</h3><div class="grid adminlist">
        ${members.map(m=>`<button class="mini" data-action="edit-member" data-member="${m.id}">
          ${photo(m)}<span>${esc(m.name)}<small>${esc(m.role)}</small>${m.visible?'':'<small>Hidden from About Us</small>'}</span>
          <strong>Edit</strong></button>`).join('')||'<p>No profiles yet.</p>'}
      </div></section>`
    }).join('')}`
}
function editMember(member){
  modal(member?'Edit member or team':'Add member or team',`<form data-form="member" data-id="${member?.id||''}">
    ${input('name','Member or team name','text','required maxlength="120" autofocus placeholder="e.g. Shreya &amp; Seema"',member?.name)}
    ${input('role','Role or speciality','text','required maxlength="100" placeholder="e.g. Cookie bakers"',member?.role)}
    <label>Section<select name="section">${options(teamSections,member?.section)}</select></label>
    <div class="profile-upload">
      <div id="profile-preview">${photo(member)}</div>
      <label>Photo (optional)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp">
      <small>JPG, PNG or WebP up to 5 MB</small></label>
    </div>
    ${member?.image?'<label class="tick"><input type="checkbox" name="remove"> Remove current photo</label>':''}
    <label class="tick"><input type="checkbox" name="visible" ${member?.visible===false?'':'checked'}> Show on About Us</label>
    ${errorBox}<button class="button">Save profile</button></form>`,'editor')
}
async function memberPhoto(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPG, PNG or WebP photo.')
  const src=await readImage(file)
  const img=new Image()
  img.src=src
  try{await img.decode()}catch{throw Error('This image could not be opened. Choose another photo.')}
  return src
}
function dashboard(){
  let active=adminOrders.filter(o=>!['Cancelled','Completed'].includes(o.status))
  const out=products.filter(p=>!available(p))
  const totals={}
  for(const o of active) for(const x of o.items){
    const k=x.name+' · '+x.size
    totals[k]=(totals[k]||0)+x.qty
  }
  const productRow=p=>`<button class="mini" data-id="${p.id}" data-action="edit">${photo(p)}<span>${esc(p.name)}<small>${esc(p.category)} · ${stockLabel(p)}</small></span><strong>Edit</strong></button>`
  const summary=`<div class="stats">${[[active.length,'Open orders'],[money(active.reduce((t,o)=>t+o.total,0)),'Open order value · unpaid'],[products.length,'Products'],[out.length,'Unavailable']].map(([v,l])=>`<div class="panel"><h2>${v}</h2>${l}</div>`).join('')}</div>
  <div class="pair panels"><div class="panel"><h3>Packing list</h3><p>All open orders combined</p>${Object.entries(totals).map(([k,v])=>`<div class="line">${esc(k)} <b>× ${v}</b></div>`).join('')||'No packs pending.'}</div>
  <div class="panel"><h3>Restock list</h3>${out.map(productRow).join('')||'<p>All products are available.</p>'}</div></div>`
  return `<section class="wrap block"><div class="eyebrow">Admin</div><h1>Farm dashboard</h1><div class="filters">
    <div class="tabs">${['Overview','Products','Team','Order plans','Feedback'].map(t=>btn('tab',t,t,'pill'+(adminTab===t?' active':''))).join('')}</div>
    ${preview?'<a class="link" href="#orders">Customer orders</a><button class="link" data-action="reload">Reset demo</button>':'<button class="link" data-action="password">Change password</button><button class="link" data-action="logout">Log out</button>'}</div>
    ${preview?'<p class="demo-note">Use sample data only. Changes stay in this tab and reset when you refresh.</p>':''}
    ${adminTab==='Team'?teamManager():adminTab==='Overview'?summary:adminTab==='Products'?`<button class="button" data-action="new">${icon('plus')}Add product</button><div class="grid adminlist">${products.map(productRow).join('')}</div>`:adminTab==='Order plans'?ordersView(adminOrders,true):messages.map(m=>`<article class="panel order"><h3>${esc(m.name)}</h3><p>${esc(m.email)} · ${dateText(m.created)}</p>${esc(m.message)}</article>`).join('')||'<p>No feedback yet.</p>'}
  </section>`
}
function priceFields(p,category){
  return category===categories[0]?`<div class="three">${['250 g','500 g','1 kg'].map(s=>input(s,s+' (₹)','number','required min="1" max="100000"',p?.packs[s])).join('')}</div>`:
  `<div class="pair">${input('size','Pack size','text','required maxlength="30" placeholder="60 g"',p&&p.category!==categories[0]?Object.keys(p.packs)[0]:'')}
  ${input('price','Price (₹)','number','required min="1" max="100000"',p&&p.category!==categories[0]?Object.values(p.packs)[0]:'')}</div>`
}
function editProduct(p){
  modal(p?'Edit product':'Add product',`<form data-form="product" data-id="${p?.id||''}">
  ${input('name','Product name','text','required maxlength="80"',p?.name)}
  <label>Category<select name="category">${options(categories,p?.category)}</select></label>
  <div id="prices">${priceFields(p,p?.category||categories[0])}</div>
  <label>Description<textarea name="description" rows="3" maxlength="700" required>${esc(p?.description)}</textarea></label>
  <label>Stock<select name="stock">${Object.entries({available:'Available',out:'Out of stock',scheduled:'Available on a date'}).map(([k,v])=>`<option value="${k}" ${k===p?.stock?'selected':''}>${v}</option>`).join('')}</select></label>
  <div id="restock" ${p?.stock==='scheduled'?'':'hidden'}>${input('availableOn','Restock date','date','',p?.availableOn)}</div>
  <label>Photo (JPG, PNG or WebP up to 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" name="photo"></label>
  ${p?.image?'<label class="tick"><input type="checkbox" name="remove"> Remove current photo</label>':''}
  <label class="tick"><input type="checkbox" name="featured" ${p?.featured?'checked':''}> Show in Farm Favourites</label>${errorBox}<button class="button">Save product</button></form>`,'editor')
}
function readImage(file){
  return new Promise((resolve,reject)=>{
    if(file.size>5*1024**2) return reject(Error('Choose a photo up to 5 MB.'))
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(Error('Unable to open this image.'))
    reader.readAsDataURL(file)
  })
}
function go(route){
  dialog.close()
  if(location.hash==='#'+route) render()
  else location.hash=route
}
async function render(keep=false){
  const version=++renderId
  const [route,id]=location.hash.slice(1).split('/')
  page=route||'home'
  if(preview)user=page==='admin'?previewShop.admin:previewShop.customer
  if(page!=='billing') checkout=null
  dialog.close()
  shell()
  if(!keep) window.scrollTo(0,0)
  let html=''
  try{
    if(page==='home') html=home()
    else if(page==='about') html=about()
    else if(page==='shop') html=shop()
    else if(page==='billing') html=billing()
    else if(page==='admin'||page==='orders'||page==='payment'){
      const admin=page==='admin'
      if(!user||admin!==(user.role==='admin')){
        main.innerHTML=`<div class="empty"><h2>${admin?'Admin':'Customer'} login</h2><button data-action="${admin?'admin':'login'}" class="button">Sign in</button></div>`
        if(user) account()
        else auth(admin?'admin-login':'login')
        return
      }
      if(!keep) main.innerHTML='<div class="loading">Loading orders…</div>'
      const orders=await api('orders')
      if(admin){
        adminOrders=orders
        messages=await api('feedback')
        html=dashboard()
      }else if(page==='orders') html=`<section class="wrap block"><h1>My orders</h1>${ordersView(orders)}<a href="#shop" class="link">Continue shopping</a></section>`
      else{
        const order=orders.find(o=>o.id===Number(id))
        html=order?empty('Payment is a work in progress',`Order #PM${order.id} · ${money(order.total)}<br>${preview?'Simulation complete. No order was sent or payment taken.':'Your order request has been saved. No payment was taken.'}`,'#orders','View my orders'):empty('Order not found','Check your order history.','#orders','My orders')
      }
    }else html=empty('Page not found','Let’s get back to the farm.','#home','Home')
    if(version===renderId) main.innerHTML=html
  }catch(err){showFailure(err)}
}
function showFailure(err){
  main.innerHTML=`<div class="empty"><h2>Something went wrong</h2><p>${esc(err.message)}</p><button class="button" data-action="reload">Try again</button></div>`
}
window.addEventListener('hashchange',()=>render())
dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return
  const {top,right,bottom,left}=dialog.getBoundingClientRect()
  if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom) dialog.close()
})
dialog.addEventListener('close',()=>{ if(page!=='billing'&&!user&&!dialog.open) checkout=null })
document.addEventListener('input',e=>{ if(e.target.id==='search') search(e.target.value) })
document.addEventListener('change',async e=>{
  const el=e.target
  if(el.form?.dataset.form==='member'&&['photo','remove'].includes(el.name)){
    const form=el.form, preview=$('#profile-preview',form),error=$('.error',form)
    const remove=form.elements.remove, upload=form.elements.photo
    const member=team.find(m=>m.id===Number(form.dataset.id))
    error.textContent=''
    if(el===remove&&remove.checked)upload.value=''
    if(upload.files.length&&remove)remove.checked=false
    preview.innerHTML=photo(remove?.checked?null:member)
    const file=upload.files[0]
    if(file){
      try{
        const image=await memberPhoto(file)
        if(upload.files[0]===file)preview.innerHTML=photo({name:'Selected photo',image})
      }catch(err){error.textContent=err.message}
    }
  }
  if(el.id==='sort'){sort=el.value;main.innerHTML=shop()}
  if(el.name==='category') $('#prices').innerHTML=priceFields(byId(el.form.dataset.id),el.value)
  if(el.name==='stock') $('#restock').hidden=el.value!=='scheduled'
})
document.addEventListener('click',async e=>{
  const a=e.target.closest('a')
  if(a){
    if(a.hash==='#shop'){filter='All';sort='default'}
    if(a.hash&&a.hash===location.hash){e.preventDefault();render()}
    dialog.close()
    return
  }
  const b=e.target.closest('[data-action]')
  if(!b)return
  const action=b.dataset.action, holder=b.closest('[data-id]'), p=byId(holder?.dataset.id)
  try{
    switch(action){
      case 'reload':location.reload();break
      case 'close':dialog.close();break
      case 'menu':modal('Menu','<div class="stack"><a href="#home">Home</a><a href="#shop">Shop Now</a><a href="#about">About Us</a><button data-action="account">My account</button><button data-action="saved">Saved items</button></div>');break
      case 'search':modal('Search the shop','<input type="search" id="search" placeholder="Search mushrooms, chips, powders…" aria-label="Search products" autofocus><div id="matches"></div>');search();break
      case 'account':account();break
      case 'orders':go(!preview&&user?.role==='admin'?'admin':'orders');break
      case 'admin':if(preview||user?.role==='admin')go('admin');else {checkout=null;auth('admin-login')}break
      case 'login':case 'register':auth(action);break
      case 'logout':await api('logout',{});await loadShop();adminOrders=[];messages=[];go('home');toast('Signed out');break
      case 'saved':modal('Saved items',likes.map(byId).filter(Boolean).map(mini).join('')||'<p>Tap a heart on a product to save it here.</p>');break
      case 'feedback':feedback();break
      case 'information':modal('Delivery & privacy',preview?'<p>This portfolio demo uses sample orders. It does not send form data, place orders, arrange delivery or accept payments. Refresh to clear your changes.</p>':'<p>This local preview records unpaid orders for planning. No payment or delivery is arranged automatically.</p><p>Account details, order addresses and feedback stay in the shop database. The farm admin can view orders and messages. This browser stores cart and saved items.</p>');break
      case 'prev':case 'next':{
        const rail=$('.rail'), next=action==='next'
        const edge=next?rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2:rail.scrollLeft<=1
        rail.scrollTo({left:edge?(next?0:rail.scrollWidth):rail.scrollLeft+(next?1:-1)*($('.card',rail).offsetWidth+parseFloat(getComputedStyle(rail).gap)),behavior:'smooth'})
        break
      }
      case 'filter':filter=b.dataset.cat;main.innerHTML=shop();break
      case 'detail':detail(p);break
      case 'like':
        likes=likes.includes(p.id)?likes.filter(id=>id!==p.id):[...likes,p.id]
        persist()
        document.querySelectorAll(`[data-id="${p.id}"] .like`).forEach(el=>el.outerHTML=heart(p.id))
        break
      case 'size':
        holder.querySelectorAll('.size').forEach(el=>{el.classList.toggle('chosen',el===b);el.setAttribute('aria-pressed',el===b)})
        $('.price',holder).textContent=money(b.dataset.price)
        break
      case 'add':case 'buy':{
        const size=$('.chosen',holder).dataset.size, item={id:p.id,size,price:p.packs[size],qty:1}
        if(action==='buy')beginOrder(item)
        else{mergeItem(item);openCart()}
        break
      }
      case 'cart':openCart();break
      case 'increase':case 'decrease':case 'remove':{
        const index=Number(b.closest('[data-index]').dataset.index)
        if(action==='remove')cart.splice(index,1)
        else cart[index].qty+=action==='increase'?1:-1
        openCart()
        break
      }
      case 'checkout':beginOrder();break
      case 'tab':adminTab=b.textContent;main.innerHTML=dashboard();break
      case 'manage-team':adminTab='Team';go('admin');break
      case 'new-member':editMember();break
      case 'edit-member':editMember(team.find(m=>m.id===Number(b.dataset.member)));break
      case 'edit':case 'new':editProduct(p);break
      case 'password':modal('Change password',`<form data-form="password">${input('current','Current password','password','required autocomplete="current-password"')}${input('password','New password (12+ characters)','password','minlength="12" maxlength="128" required autocomplete="new-password"')}${errorBox}<button class="button">Update password</button></form>`);break
    }
  }catch(err){ if(dialog.open)modal('Please try again',`<p>${esc(err.message)}</p>`);else toast(err.message) }
})
document.addEventListener('submit',async e=>{
  e.preventDefault()
  const form=e.target, mode=form.dataset.form, d=Object.fromEntries(new FormData(form))
  const submit=$('button.button',form),error=$('.error',form)
  if(submit.disabled)return
  submit.disabled=true
  error.textContent=''
  try{
    if(['login','register','admin-login'].includes(mode)){
      const guest=!user&&mode!=='admin-login', oldCart=cart, oldLikes=likes
      await api(mode,d)
      await loadShop()
      if(guest){
        oldCart.forEach(mergeItem)
        likes=[...new Set([...likes,...oldLikes])]
        persist()
        try{ localStorage.removeItem('pahadi-v1-guest') }catch{}
        if(checkout?.fromCart)checkout.items=cart.map(x=>({...x}))
      }
      if(user.role==='admin'){adminTab='Overview';go('admin')}
      else if(checkout)go('billing')
      else {dialog.close();if(page==='admin')go('home');else render(true);toast('Welcome, '+user.name)}
    }else if(mode==='billing'){
      const result=await api('orders',{...d,...checkout})
      if(checkout?.fromCart){cart=[];persist()}
      checkout=null
      go('payment/'+result.id)
    }else if(mode==='feedback'){
      await api('feedback',preview?{...d,name:user.name,email:user.email}:d);dialog.close();toast(preview?'Sample added to the admin demo.':'Thank you. The farm received your feedback.')
    }else if(mode==='member'){
      const profile={name:d.name,role:d.role,section:d.section,visible:!!d.visible}
      if(form.dataset.id)profile.id=Number(form.dataset.id)
      if(d.photo.name)profile.image=await memberPhoto(d.photo)
      else if(d.remove)profile.image=''
      team=await api('team',profile)
      dialog.close()
      main.innerHTML=dashboard()
      toast(profile.visible?'Profile saved to About Us':'Profile saved and hidden from About Us')
    }else if(mode==='product'){
      const {photo,stock,category,name,description,availableOn}=d
      const packs=category===categories[0]?Object.fromEntries(['250 g','500 g','1 kg'].map(s=>[s,Number(d[s])])):{[d.size.trim()]:Number(d.price)}
      const item={stock,category,name,description,availableOn,packs,featured:!!d.featured}
      if(form.dataset.id)item.id=Number(form.dataset.id)
      if(photo.size)item.image=await readImage(photo)
      else if(d.remove)item.image=''
      const result=await api('products',item)
      if(item.id) products=products.map(p=>p.id===item.id?result:p)
      else products.push(result)
      dialog.close();main.innerHTML=dashboard();toast('Product saved')
    }else if(mode==='plan'){
      await api('plan',{...d,id:Number(form.dataset.id)})
      await render(true);toast('Order plan saved')
    }else if(mode==='password'){
      await api('password',d);dialog.close();toast('Password changed')
    }
  }catch(err){
    error.textContent=err.message
    if(err.status===401&&user||err.status===409&&mode==='billing')error.insertAdjacentHTML('beforeend',' <button type="button" class="link" data-action="reload">Refresh shop</button>')
    error.scrollIntoView({block:'nearest'})
  }finally{submit.disabled=false}
})
loadShop().then(()=>render()).catch(showFailure)
