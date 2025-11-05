
// Main script for Shveiny Market KZ (v14)
// Features: basePath auto-detection, data loading, cart in localStorage, floating UI, smooth scroll, WhatsApp order
const basePath = (()=>{
  // determine base path relative to current script location
  const script = document.currentScript || Array.from(document.getElementsByTagName('script')).pop();
  const src = script?.src || location.pathname;
  // if running at /js/script.js or ../js/script.js etc.
  const idx = src.indexOf('/js/');
  if(idx!==-1){
    return src.slice(0, idx) + '/';
  }
  return '/';
})();

const DATA_URL = basePath + 'js/data.json';
const CONFIG_URL = basePath + 'js/config.json';

let data = {categories:[], products:[]};
let config = {};
let cart = JSON.parse(localStorage.getItem('shv_cart_v14')||'[]');

async function loadJSON(url){
  try{
    const res = await fetch(url);
    if(!res.ok) throw new Error('fetch error '+res.status);
    return await res.json();
  }catch(e){
    console.warn('Не удалось загрузить',url,e);
    return null;
  }
}

async function init(){
  const d = await loadJSON(DATA_URL);
  const c = await loadJSON(CONFIG_URL);
  if(d) data = d;
  if(c) config = c;
  setupSocials();
  setupFloatingUI();
  updateCartUI();
  if(location.pathname.endsWith('categories.html')) renderCategories();
  if(/\/(nitki|zamki|pugovitsy|furnitura|prochee)\.html$/.test(location.pathname)) renderProducts();
  document.getElementById('view-categories')?.addEventListener('click',()=> location.href = (basePath+'categories/categories.html').replace('//','/'));
  // wire cart controls (there are copies on each page)
  document.querySelectorAll('#cart-button').forEach(el=> el.addEventListener('click', toggleCart));
  document.querySelectorAll('#close-cart').forEach(el=> el.addEventListener('click', closeCart));
  document.querySelectorAll('#clear-cart').forEach(el=> el.addEventListener('click', clearCart));
  document.querySelectorAll('#checkout').forEach(el=> el.addEventListener('click', checkout));
  window.addEventListener('scroll', onScroll);
  document.getElementById('back-to-top')?.addEventListener('click', ()=> window.scrollTo({top:0,behavior:'smooth'}));
}

function setupSocials(){
  if(!config.socials) return;
  const map = {wa:'#wa', ig:'#ig', tt:'#tt', gis:'#gis'};
  Object.entries(map).forEach(([k,sel])=>{
    const el = document.querySelector(sel);
    if(!el) return;
    const href = config.socials[k];
    if(href){ el.style.display='inline-flex'; el.href = href; el.addEventListener('click', (e)=>{ if(el.href) return; e.preventDefault(); }); }
    else el.style.display='none';
  });
}

function setupFloatingUI(){
  // show up button on scroll
  onScroll();
  // render cart count(s)
  updateCartUI();
}

function onScroll(){
  const up = document.getElementById('back-to-top');
  if(!up) return;
  if(window.scrollY>120) up.style.display='flex'; else up.style.display='none';
}

function updateCartUI(){
  const count = cart.reduce((s,i)=> s + Number(i.qty||0), 0);
  document.querySelectorAll('#cart-count').forEach(n=> n.textContent = count);
  const total = cart.reduce((s,i)=> s + (Number(i.qty||0) * Number(i.price||0)), 0);
  document.querySelectorAll('#cart-total').forEach(n=> n.textContent = total.toFixed(0));
  // update mini-cart items
  const container = document.getElementById('cart-items');
  if(container){
    container.innerHTML = '';
    cart.forEach((it, idx)=>{
      const row = document.createElement('div');
      row.className = 'cart-row';
      row.innerHTML = `<div>
        <div><strong>${it.name}</strong> <small>(${it.unit||'шт'})</small></div>
        <div><small>Цвет: ${it.color||'-'}</small></div>
        </div>
        <div style="text-align:right">
          <div>${it.qty} × ${Number(it.price).toFixed(0)} ₸</div>
          <div><strong>${(it.qty*it.price).toFixed(0)} ₸</strong></div>
          <div><button class="btn remove" data-idx="${idx}">❌</button></div>
        </div>`;
      container.appendChild(row);
    });
    container.querySelectorAll('.remove').forEach(b=> b.addEventListener('click', e=>{ const i=+e.currentTarget.dataset.idx; removeFromCart(i);}));
  }
  localStorage.setItem('shv_cart_v14', JSON.stringify(cart));
}

function toggleCart(){
  const panel = document.getElementById('mini-cart');
  if(!panel) return;
  panel.classList.toggle('hidden');
  panel.setAttribute('aria-hidden', panel.classList.contains('hidden'));
}

function closeCart(){ document.getElementById('mini-cart')?.classList.add('hidden'); }

function clearCart(){
  if(!confirm('Очистить корзину?')) return;
  cart = []; updateCartUI();
}

function removeFromCart(index){
  cart.splice(index,1); updateCartUI();
}

function addToCart(item){
  // item: {id,name,price,qty,unit,color}
  const exists = cart.find(i=> i.id===item.id && i.color===item.color);
  if(exists){
    exists.qty = Number(exists.qty) + Number(item.qty);
  } else cart.push(item);
  updateCartUI();
  // show mini-cart
  const panel = document.getElementById('mini-cart');
  if(panel) panel.classList.remove('hidden');
}

function checkout(){
  if(cart.length===0) return alert('Корзина пуста');
  // build message
  let lines = ['🧵 Новый заказ из Shveiny Market KZ:'];
  cart.forEach((it, idx)=>{
    lines.push(`${idx+1}. ${it.name} — ${it.qty} ${it.unit||'шт'} — ${it.color||'-'}`);
  });
  const text = encodeURIComponent(lines.join('\n'));
  const wa = (config?.socials?.wa || 'https://wa.me/');
  // open whatsapp link (if wa contains number, use it, else open wa web)
  let url = wa.includes('wa.me')||wa.includes('whatsapp') ? wa + '?text=' + text : (wa + '?text=' + text);
  window.open(url,'_blank');
}

// Render categories grid
function renderCategories(){
  const grid = document.getElementById('categories-grid');
  if(!grid) return;
  grid.innerHTML = '';
  (data.categories||[]).forEach(cat=>{
    const a = document.createElement('a');
    a.href = basePath + 'categories/' + (cat.page || cat.id+'.html');
    a.className = 'card';
    a.innerHTML = `<div class="product-img"><img src="${basePath+cat.img}" alt="${cat.name}" style="max-height:100%;max-width:100%"></div>
    <div><strong>${cat.name}</strong></div><div>${cat.desc||''}</div>`;
    grid.appendChild(a);
  });
}

// Render products for category page
function renderProducts(){
  const title = document.getElementById('category-title');
  const grid = document.getElementById('products-grid');
  if(!grid) return;
  const pathParts = location.pathname.split('/');
  const filename = pathParts[pathParts.length-1];
  const catId = filename.replace('.html','');
  const category = (data.categories||[]).find(c=> c.id===catId) || {name:catId};
  if(title) title.textContent = category.name;
  const prods = (data.products||[]).filter(p=> p.category===catId);
  grid.innerHTML = '';
  prods.forEach(p=>{
    const c = document.createElement('div'); c.className='card';
    c.innerHTML = `<div class="product-img"><img src="${basePath+p.img}" alt="${p.name}" style="max-height:100%;max-width:100%"></div>
      <div><strong>${p.name}</strong></div>
      <div>Цена: <strong>${Number(p.price).toFixed(0)} ₸</strong></div>
      <div>Ед.: ${p.unit || 'шт'}</div>
      <div class="controls">
        <label>Цвет:
          <select class="color-select">
            ${ (p.colors||[]).map(cl=>`<option value="${cl}">${cl}</option>`).join('') }
            <option value="Свой цвет">Свой цвет</option>
          </select>
        </label>
        <div class="qty">
          <button class="btn minus">-</button>
          <input class="qty-input" type="number" value="${p.unit==='м'?1:1}" min="${p.unit==='м'?1:1}" step="${p.unit==='м'?1:1}">
          <button class="btn plus">+</button>
        </div>
        <button class="btn primary add">Добавить в корзину</button>
      </div>`;
    grid.appendChild(c);
    // attach events
    c.querySelector('.minus').addEventListener('click', ()=>{
      const inp = c.querySelector('.qty-input');
      let v = Number(inp.value)||0; if(v> (p.unit==='м'?1:1)) v--; inp.value = v;
    });
    c.querySelector('.plus').addEventListener('click', ()=>{
      const inp = c.querySelector('.qty-input');
      let v = Number(inp.value)||0; v++; inp.value = v;
    });
    c.querySelector('.add').addEventListener('click', ()=>{
      const color = c.querySelector('.color-select').value;
      const qty = Number(c.querySelector('.qty-input').value)||1;
      const item = {id:p.id,name:p.name,price:Number(p.price),qty:qty,unit:p.unit||'шт',color:color,img:p.img};
      addToCart(item);
    });
  });
}

document.addEventListener('DOMContentLoaded', init);
