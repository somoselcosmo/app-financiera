// Mis Finanzas — app personal. Todos los datos viven en localStorage de este dispositivo.

// ---------- Datos ----------
const CLAVE = 'mis-finanzas-v1';
const CLAVE_COPIA = 'mis-finanzas-ultima-copia';
const CATEGORIAS_BASE = {
  gasto: ['Mercado', 'Restaurantes', 'Transporte', 'Vivienda', 'Servicios', 'Salud', 'Entretenimiento', 'Ropa', 'Educación', 'Otros'],
  ingreso: ['Salario', 'Ventas', 'Regalos', 'Otros'],
};

function normalizar(d = {}) {
  const arr = (x) => (Array.isArray(x) ? x : []);
  const numero = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const fechaOk = (f) => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f);
  const abonos = (lista) => arr(lista)
    .filter((a) => a && fechaOk(a.fecha) && Number.isFinite(Number(a.monto)))
    .map((a) => ({ fecha: a.fecha, monto: Number(a.monto) }));
  const cats = d.categorias || {};
  return {
    version: 1,
    movimientos: arr(d.movimientos)
      .filter((m) => m && (m.tipo === 'gasto' || m.tipo === 'ingreso') && numero(m.monto) > 0 && fechaOk(m.fecha))
      .map((m) => ({ id: String(m.id || uid()), tipo: m.tipo, monto: numero(m.monto), categoria: String(m.categoria || 'Otros'), fecha: m.fecha, nota: String(m.nota || '') })),
    categorias: {
      gasto: arr(cats.gasto).length ? arr(cats.gasto).map(String) : [...CATEGORIAS_BASE.gasto],
      ingreso: arr(cats.ingreso).length ? arr(cats.ingreso).map(String) : [...CATEGORIAS_BASE.ingreso],
    },
    presupuestos: Object.fromEntries(Object.entries(d.presupuestos || {}).filter(([, v]) => numero(v) > 0).map(([k, v]) => [k, numero(v)])),
    metas: arr(d.metas).filter((m) => m && m.nombre).map((m) => ({
      id: String(m.id || uid()), nombre: String(m.nombre), objetivo: numero(m.objetivo), fechaLimite: fechaOk(m.fechaLimite) ? m.fechaLimite : '', aportes: abonos(m.aportes),
    })),
    deudas: arr(d.deudas).filter((x) => x && x.nombre).map((x) => ({
      id: String(x.id || uid()), nombre: String(x.nombre), tipo: x.tipo === 'medeben' ? 'medeben' : 'debo', monto: numero(x.monto), nota: String(x.nota || ''), abonos: abonos(x.abonos),
    })),
  };
}

function cargar() {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (crudo) return normalizar(JSON.parse(crudo));
  } catch (e) {
    console.error('No se pudieron leer los datos guardados', e);
  }
  return normalizar();
}

let datos;
let pidioPersistencia = false;

function guardar() {
  localStorage.setItem(CLAVE, JSON.stringify(datos));
  if (!pidioPersistencia && navigator.storage?.persist) {
    pidioPersistencia = true;
    navigator.storage.persist().catch(() => {});
  }
}

// ---------- Utilidades ----------
const $ = (s, el = document) => el.querySelector(s);
const p2 = (n) => String(n).padStart(2, '0');
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtCOP = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmtCompacto = new Intl.NumberFormat('es-CO', { notation: 'compact', maximumFractionDigits: 1 });
const dinero = (n) => fmtCOP.format(Math.round(n));
const conSigno = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + dinero(Math.abs(n));
const numeroCampo = (n) => (n ? Math.round(n).toLocaleString('es-CO') : '');
const leerMonto = (s) => Number(String(s || '').replace(/\D/g, '')) || 0;
const sumar = (lista, f = (x) => x.monto) => lista.reduce((t, x) => t + f(x), 0);

function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}
function fechaDe(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d || 1);
}
const mayuscula = (t) => t.charAt(0).toLocaleUpperCase('es') + t.slice(1);
const nombreMes = (mes) => mayuscula(fechaDe(mes).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }));
const mesCorto = (mes) => fechaDe(mes).toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');
const nombreDia = (f) => mayuscula(fechaDe(f).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }));
function moverMes(mes, delta) {
  const d = fechaDe(mes);
  d.setMonth(d.getMonth() + delta);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
}
function mesesEntre(desde, hasta) {
  const a = fechaDe(desde), b = fechaDe(hasta);
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

const movsDelMes = (mes) => datos.movimientos.filter((m) => m.fecha.startsWith(mes));
const totalTipo = (lista, tipo) => sumar(lista.filter((m) => m.tipo === tipo));
const saldoTotal = () => totalTipo(datos.movimientos, 'ingreso') - totalTipo(datos.movimientos, 'gasto');
function gastosPorCategoria(lista) {
  const mapa = new Map();
  for (const m of lista) if (m.tipo === 'gasto') mapa.set(m.categoria, (mapa.get(m.categoria) || 0) + m.monto);
  return [...mapa].sort((a, b) => b[1] - a[1]);
}
const ordenarMovs = (lista) => [...lista].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));

datos = cargar();

// ---------- Estado de la interfaz ----------
const estado = { vista: 'inicio', mes: hoy().slice(0, 7), filtro: 'todos', busqueda: '' };

const VISTAS = {
  inicio: { titulo: 'Inicio', mes: true, fab: true, render: vistaInicio },
  movimientos: { titulo: 'Movimientos', mes: true, fab: true, render: vistaMovimientos },
  presupuestos: { titulo: 'Presupuestos', mes: true, fab: true, render: vistaPresupuestos },
  metas: { titulo: 'Metas y deudas', mes: false, fab: false, render: vistaMetas },
  ajustes: { titulo: 'Ajustes', mes: false, fab: false, render: vistaAjustes },
};

function render() {
  const v = VISTAS[estado.vista];
  $('#titulo').textContent = v.titulo;
  $('#selector-mes').hidden = !v.mes;
  $('#mes-label').textContent = nombreMes(estado.mes);
  $('.fab').hidden = !v.fab;
  document.querySelectorAll('.tabs button').forEach((b) => {
    if (b.dataset.vista === estado.vista) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('#vista').innerHTML = v.render();
  if (estado.vista === 'inicio') dibujarGraficaMeses();
  ocultarTip();
}

// ---------- Vista: Inicio ----------
function vistaInicio() {
  const delMes = movsDelMes(estado.mes);
  const ing = totalTipo(delMes, 'ingreso');
  const gas = totalTipo(delMes, 'gasto');
  const saldo = saldoTotal();
  const bienvenida = datos.movimientos.length === 0
    ? `<section class="tarjeta bienvenida">
        <h2>¡Bienvenido a tus finanzas!</h2>
        <p class="etiqueta">Toca el botón <strong>+</strong> para registrar tu primer gasto o ingreso.</p>
        <p class="etiqueta">Tus datos se guardan solo en este dispositivo.</p>
      </section>`
    : '';
  return `
    <section class="tarjeta saldo">
      <span class="etiqueta">Saldo disponible</span>
      <p class="cifra ${saldo < 0 ? 'neg' : ''}">${dinero(saldo)}</p>
      <div class="resumen-mes">
        <div><span class="etiqueta">Ingresos del mes</span><strong>${dinero(ing)}</strong></div>
        <div><span class="etiqueta">Gastos del mes</span><strong>${dinero(gas)}</strong></div>
        <div><span class="etiqueta">Balance del mes</span><strong class="${ing - gas > 0 ? 'pos' : ing - gas < 0 ? 'neg' : ''}">${conSigno(ing - gas)}</strong></div>
      </div>
    </section>
    ${bienvenida}
    ${tarjetaAlertas(delMes)}
    <section class="tarjeta">
      <h2>Gastos por categoría</h2>
      ${barrasCategorias(delMes)}
    </section>
    <section class="tarjeta">
      <h2>Últimos 6 meses</h2>
      <div class="leyenda"><span><i class="c1"></i>Ingresos</span><span><i class="c2"></i>Gastos</span></div>
      <div id="grafica-meses" class="grafica"></div>
      ${tablaMeses()}
    </section>
    <section class="tarjeta">
      <div class="cab"><h2>Movimientos recientes</h2><button type="button" class="enlace" data-accion="tab" data-vista="movimientos">Ver todos</button></div>
      ${delMes.length ? `<ul class="lista-movs">${ordenarMovs(delMes).slice(0, 5).map(itemMov).join('')}</ul>` : '<p class="vacio">No hay movimientos en este mes.</p>'}
    </section>`;
}

function tip(titulo, filas) {
  return esc(JSON.stringify([titulo, filas]));
}

function barrasCategorias(lista) {
  const grupos = gastosPorCategoria(lista);
  if (!grupos.length) return '<p class="vacio">No hay gastos en este mes.</p>';
  const max = grupos[0][1];
  const total = sumar(grupos, (g) => g[1]);
  return `<ul class="barras">${grupos.map(([cat, v]) => {
    const pct = Math.round((v / total) * 100);
    return `<li class="fila-barra" tabindex="0" data-tip="${tip(cat, [[dinero(v), `${pct}% de los gastos del mes`, '--serie-1']])}">
      <span class="nombre">${esc(cat)}</span>
      <span class="pista-barra"><span class="barra" style="width:${(v / max) * 100}%"></span></span>
      <span class="valor">${dinero(v)}</span>
    </li>`;
  }).join('')}</ul>`;
}

function ultimosMeses(hasta, n) {
  const res = [];
  for (let i = n - 1; i >= 0; i--) {
    const mes = moverMes(hasta, -i);
    const l = movsDelMes(mes);
    res.push({ mes, ing: totalTipo(l, 'ingreso'), gas: totalTipo(l, 'gasto') });
  }
  return res;
}

function tablaMeses() {
  const filas = ultimosMeses(estado.mes, 6);
  return `<details class="tabla"><summary>Ver como tabla</summary>
    <table><thead><tr><th>Mes</th><th>Ingresos</th><th>Gastos</th><th>Balance</th></tr></thead>
    <tbody>${filas.map((f) => `<tr><td>${esc(mayuscula(mesCorto(f.mes)))}</td><td>${dinero(f.ing)}</td><td>${dinero(f.gas)}</td><td>${conSigno(f.ing - f.gas)}</td></tr>`).join('')}</tbody></table>
  </details>`;
}

function escalaBonita(max, partes = 4) {
  const crudo = max / partes;
  const pot = 10 ** Math.floor(Math.log10(crudo));
  const n = crudo / pot;
  const paso = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pot;
  const ticks = [];
  for (let t = 0; t <= max + paso * 0.001; t += paso) ticks.push(t);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + paso);
  return ticks;
}

function dibujarGraficaMeses() {
  const el = $('#grafica-meses');
  if (!el) return;
  const filas = ultimosMeses(estado.mes, 6);
  const max = Math.max(0, ...filas.flatMap((f) => [f.ing, f.gas]));
  if (max === 0) {
    el.style.minHeight = '0';
    el.innerHTML = '<p class="vacio">Aún no hay datos para graficar.</p>';
    return;
  }
  const W = Math.max(260, el.clientWidth || 320);
  const H = 190, mI = 52, mD = 4, mA = 10, mB = 24;
  const ticks = escalaBonita(max);
  const tope = ticks[ticks.length - 1];
  const y = (v) => mA + (H - mA - mB) * (1 - v / tope);
  const y0 = y(0);
  const ancho = (W - mI - mD) / filas.length;
  const bw = Math.max(6, Math.min(18, (ancho - 14) / 2));
  const barra = (x, v, cls) => {
    if (v <= 0) return '';
    const t = y(v);
    const h = y0 - t;
    const r = Math.min(4, h, bw / 2);
    return `<path class="${cls}" d="M${x},${y0}V${t + r}a${r},${r} 0 0 1 ${r},${-r}h${bw - 2 * r}a${r},${r} 0 0 1 ${r},${r}V${y0}Z"/>`;
  };
  const mesHoy = hoy().slice(0, 7);
  let svg = `<svg width="${W}" height="${H}" role="img" aria-label="Ingresos y gastos de los últimos 6 meses">`;
  for (const t of ticks) {
    svg += `<line class="${t === 0 ? 'base' : 'rejilla'}" x1="${mI}" x2="${W - mD}" y1="${y(t)}" y2="${y(t)}"/>`;
    svg += `<text class="eje" x="${mI - 8}" y="${y(t)}" dy="0.32em" text-anchor="end">${t === 0 ? '0' : esc(fmtCompacto.format(t))}</text>`;
  }
  filas.forEach((f, i) => {
    const x0 = mI + ancho * i;
    const cx = x0 + ancho / 2;
    const datosTip = tip(nombreMes(f.mes), [
      [dinero(f.ing), 'Ingresos', '--serie-1'],
      [dinero(f.gas), 'Gastos', '--serie-2'],
      [conSigno(f.ing - f.gas), 'Balance', ''],
    ]);
    svg += `<g class="grupo" tabindex="0" data-tip="${datosTip}" aria-label="${esc(nombreMes(f.mes))}: ingresos ${esc(dinero(f.ing))}, gastos ${esc(dinero(f.gas))}">
      <rect class="hit" x="${x0 + 2}" y="${mA}" width="${ancho - 4}" height="${H - mA - 4}" rx="6"/>
      ${barra(cx - bw - 1, f.ing, 's1')}${barra(cx + 1, f.gas, 's2')}
      <text class="eje ${f.mes === mesHoy ? 'actual' : ''}" x="${cx}" y="${H - 6}" text-anchor="middle">${esc(mesCorto(f.mes))}</text>
    </g>`;
  });
  svg += '</svg>';
  el.style.minHeight = '';
  el.innerHTML = svg;
}

function tarjetaAlertas(delMes) {
  const gastos = new Map(gastosPorCategoria(delMes));
  const alertas = Object.entries(datos.presupuestos)
    .map(([cat, lim]) => ({ cat, lim, gas: gastos.get(cat) || 0 }))
    .filter((a) => a.gas / a.lim >= 0.8)
    .sort((a, b) => b.gas / b.lim - a.gas / a.lim);
  if (!alertas.length) return '';
  return `<section class="tarjeta">
    <div class="cab"><h2>Atención con tus presupuestos</h2><button type="button" class="enlace" data-accion="tab" data-vista="presupuestos">Ver</button></div>
    <ul class="alerta-lista">${alertas.map((a) => {
      const e = estadoPresupuesto(a.gas, a.lim);
      return `<li><span class="estado ${e.clase}"><b aria-hidden="true">${e.icono}</b>${esc(a.cat)}</span><span>${Math.round((a.gas / a.lim) * 100)}% · ${e.texto}</span></li>`;
    }).join('')}</ul>
  </section>`;
}

// ---------- Vista: Movimientos ----------
function itemMov(m) {
  const esIngreso = m.tipo === 'ingreso';
  return `<li><button type="button" class="mov" data-accion="editar-mov" data-id="${esc(m.id)}">
    <span class="icono-mov ${m.tipo}" aria-hidden="true">${esIngreso ? '↑' : '↓'}</span>
    <span class="txt"><span class="cat">${esc(m.categoria)}</span>${m.nota ? `<span class="nota">${esc(m.nota)}</span>` : ''}</span>
    <span class="monto ${m.tipo}">${esIngreso ? '+' : '−'}${dinero(m.monto)}</span>
  </button></li>`;
}

function vistaMovimientos() {
  const chips = [['todos', 'Todos'], ['gasto', 'Gastos'], ['ingreso', 'Ingresos']]
    .map(([v, t]) => `<button type="button" class="chip" data-accion="filtro" data-valor="${v}" aria-pressed="${estado.filtro === v}">${t}</button>`).join('');
  return `
    <div class="filtros">
      <div class="chips">${chips}</div>
      <input id="buscar" type="search" placeholder="Buscar por categoría o nota" value="${esc(estado.busqueda)}" autocomplete="off">
    </div>
    <div id="lista-movs">${listaAgrupada()}</div>`;
}

function listaAgrupada() {
  const q = estado.busqueda.trim().toLocaleLowerCase('es');
  const lista = ordenarMovs(movsDelMes(estado.mes).filter((m) =>
    (estado.filtro === 'todos' || m.tipo === estado.filtro) &&
    (!q || m.categoria.toLocaleLowerCase('es').includes(q) || m.nota.toLocaleLowerCase('es').includes(q))));
  if (!lista.length) {
    return `<section class="tarjeta"><p class="vacio">${movsDelMes(estado.mes).length ? 'Ningún movimiento coincide con el filtro.' : 'No hay movimientos en este mes. Toca + para agregar uno.'}</p></section>`;
  }
  const ing = totalTipo(lista, 'ingreso'), gas = totalTipo(lista, 'gasto');
  const porDia = new Map();
  for (const m of lista) {
    if (!porDia.has(m.fecha)) porDia.set(m.fecha, []);
    porDia.get(m.fecha).push(m);
  }
  const resumen = [`${lista.length} movimiento${lista.length === 1 ? '' : 's'}`];
  if (ing) resumen.push(`ingresos ${dinero(ing)}`);
  if (gas) resumen.push(`gastos ${dinero(gas)}`);
  return `<p class="resumen-filtro">${resumen.join(' · ')}</p>
    <section class="tarjeta">${[...porDia].map(([fecha, movs]) => {
      const neto = totalTipo(movs, 'ingreso') - totalTipo(movs, 'gasto');
      return `<div class="dia"><h3><span>${esc(nombreDia(fecha))}</span><span>${conSigno(neto)}</span></h3>
        <ul class="lista-movs">${movs.map(itemMov).join('')}</ul></div>`;
    }).join('')}</section>`;
}

// ---------- Vista: Presupuestos ----------
function estadoPresupuesto(gastado, limite) {
  const r = gastado / limite;
  if (r > 1) return { clase: 'excedido', icono: '✕', texto: 'Excedido' };
  if (r >= 0.8) return { clase: 'alerta', icono: '!', texto: 'Cerca del límite' };
  return { clase: 'bien', icono: '✓', texto: 'Vas bien' };
}

function vistaPresupuestos() {
  const gastos = new Map(gastosPorCategoria(movsDelMes(estado.mes)));
  const conPres = Object.entries(datos.presupuestos);
  if (!conPres.length) {
    return `<section class="tarjeta bienvenida">
      <h2>Aún no tienes presupuestos</h2>
      <p class="etiqueta">Ponle un límite mensual a tus categorías de gasto y aquí verás cuánto llevas.</p>
      <div class="fila-botones" style="justify-content:center"><button type="button" class="btn prim" data-accion="editar-presupuestos">Definir presupuestos</button></div>
    </section>`;
  }
  const totalLim = sumar(conPres, (p) => p[1]);
  const totalGas = sumar(conPres, ([c]) => gastos.get(c) || 0);
  const eTotal = estadoPresupuesto(totalGas, totalLim);
  const items = conPres
    .map(([cat, lim]) => ({ cat, lim, gas: gastos.get(cat) || 0 }))
    .sort((a, b) => b.gas / b.lim - a.gas / a.lim)
    .map(({ cat, lim, gas }) => {
      const e = estadoPresupuesto(gas, lim);
      const resto = lim - gas;
      return `<div class="item-progreso">
        <div class="fila"><strong>${esc(cat)}</strong><span class="cifras">${dinero(gas)} de ${dinero(lim)}</span></div>
        <div class="medidor" role="progressbar" aria-label="${esc(cat)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round((gas / lim) * 100)}"><span class="${e.clase}" style="width:${Math.min(100, (gas / lim) * 100)}%"></span></div>
        <div class="fila sub"><span class="estado ${e.clase}"><b aria-hidden="true">${e.icono}</b>${e.texto}</span><span>${resto >= 0 ? `Quedan ${dinero(resto)}` : `Te pasaste ${dinero(-resto)}`}</span></div>
      </div>`;
    }).join('');
  const sinPres = [...gastos].filter(([c]) => !datos.presupuestos[c]);
  return `
    <section class="tarjeta">
      <span class="etiqueta">Total presupuestado este mes</span>
      <div class="fila" style="margin-top:4px"><strong style="font-size:1.4rem">${dinero(totalGas)}</strong><span class="cifras">de ${dinero(totalLim)}</span></div>
      <div class="medidor"><span class="${eTotal.clase}" style="width:${Math.min(100, (totalGas / totalLim) * 100)}%"></span></div>
      <div class="fila sub"><span class="estado ${eTotal.clase}"><b aria-hidden="true">${eTotal.icono}</b>${eTotal.texto}</span><span>${totalLim - totalGas >= 0 ? `Quedan ${dinero(totalLim - totalGas)}` : `Te pasaste ${dinero(totalGas - totalLim)}`}</span></div>
    </section>
    <section class="tarjeta">
      <div class="cab"><h2>Por categoría</h2><button type="button" class="btn peq" data-accion="editar-presupuestos">Editar</button></div>
      ${items}
      ${sinPres.length ? `<p class="nota-pie">Gastos sin presupuesto: ${sinPres.map(([c, v]) => `${esc(c)} ${dinero(v)}`).join(' · ')}</p>` : ''}
    </section>`;
}

// ---------- Vista: Metas y deudas ----------
const totalAbonos = (x) => sumar(x.aportes || x.abonos || []);

function vistaMetas() {
  const metas = datos.metas.map((m) => {
    const ahorrado = totalAbonos(m);
    const pct = m.objetivo ? Math.min(100, (ahorrado / m.objetivo) * 100) : 0;
    const falta = Math.max(0, m.objetivo - ahorrado);
    let sub = falta === 0 ? '✓ ¡Meta cumplida!' : `Faltan ${dinero(falta)}`;
    if (falta > 0 && m.fechaLimite) {
      const meses = mesesEntre(hoy().slice(0, 7), m.fechaLimite.slice(0, 7)) + 1;
      sub += meses > 0
        ? ` · ahorra ${dinero(Math.ceil(falta / meses))} al mes hasta ${nombreMes(m.fechaLimite.slice(0, 7))}`
        : ' · la fecha límite ya pasó';
    }
    return `<div class="item-progreso ${falta === 0 ? 'completa' : ''}">
      <div class="fila"><strong>${esc(m.nombre)}</strong><span class="cifras">${dinero(ahorrado)} de ${dinero(m.objetivo)}</span></div>
      <div class="medidor" role="progressbar" aria-label="${esc(m.nombre)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span style="width:${pct}%"></span></div>
      <div class="sub">${Math.round(pct)}% · ${sub}</div>
      <div class="fila-botones"><button type="button" class="btn peq prim" data-accion="aportar-meta" data-id="${esc(m.id)}">Aportar</button><button type="button" class="btn peq" data-accion="editar-meta" data-id="${esc(m.id)}">Editar</button></div>
    </div>`;
  }).join('');

  const bloqueDeudas = (tipo, titulo) => {
    const lista = datos.deudas.filter((d) => d.tipo === tipo)
      .map((d) => ({ d, pagado: totalAbonos(d) }))
      .sort((a, b) => (a.pagado >= a.d.monto) - (b.pagado >= b.d.monto));
    if (!lista.length) return '';
    const pendiente = sumar(lista, (x) => Math.max(0, x.d.monto - x.pagado));
    return `<h3>${titulo} · pendiente ${dinero(pendiente)}</h3>` + lista.map(({ d, pagado }) => {
      const pct = d.monto ? Math.min(100, (pagado / d.monto) * 100) : 0;
      const falta = Math.max(0, d.monto - pagado);
      return `<div class="item-progreso ${falta === 0 ? 'completa' : ''}">
        <div class="fila"><strong>${esc(d.nombre)}</strong><span class="cifras">${dinero(pagado)} de ${dinero(d.monto)}</span></div>
        <div class="medidor" role="progressbar" aria-label="${esc(d.nombre)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span style="width:${pct}%"></span></div>
        <div class="sub">${falta === 0 ? '✓ Pagada' : `Falta ${dinero(falta)}`}${d.nota ? ` · ${esc(d.nota)}` : ''}</div>
        <div class="fila-botones">${falta > 0 ? `<button type="button" class="btn peq prim" data-accion="abonar-deuda" data-id="${esc(d.id)}">${tipo === 'debo' ? 'Registrar pago' : 'Registrar abono'}</button>` : ''}<button type="button" class="btn peq" data-accion="editar-deuda" data-id="${esc(d.id)}">Editar</button></div>
      </div>`;
    }).join('');
  };

  return `
    <section class="tarjeta">
      <div class="cab"><h2>Metas de ahorro</h2><button type="button" class="btn peq" data-accion="nueva-meta">+ Nueva</button></div>
      ${metas || '<p class="vacio">Crea una meta, como un viaje o un fondo de emergencia, y registra lo que vas ahorrando.</p>'}
    </section>
    <section class="tarjeta">
      <div class="cab"><h2>Deudas y préstamos</h2><button type="button" class="btn peq" data-accion="nueva-deuda">+ Nueva</button></div>
      ${datos.deudas.length ? bloqueDeudas('debo', 'Lo que debo') + bloqueDeudas('medeben', 'Lo que me deben') : '<p class="vacio">Lleva la cuenta de lo que debes y de lo que te deben, y de cada pago.</p>'}
    </section>`;
}

// ---------- Vista: Ajustes ----------
function vistaAjustes() {
  const ultima = localStorage.getItem(CLAVE_COPIA);
  const cats = (tipo, titulo) => `
    <h3>${titulo}</h3>
    <ul class="lista-cats">${datos.categorias[tipo].map((c) => `<li>${esc(c)}<button type="button" data-accion="borrar-categoria" data-tipo="${tipo}" data-nombre="${esc(c)}" aria-label="Quitar ${esc(c)}">×</button></li>`).join('')}</ul>
    <div class="agregar-cat"><input id="nueva-cat-${tipo}" placeholder="Nueva categoría" maxlength="30"><button type="button" class="btn peq" data-accion="agregar-categoria" data-tipo="${tipo}">Agregar</button></div>`;
  return `
    <section class="tarjeta">
      <h2>Categorías</h2>
      ${cats('gasto', 'De gasto')}
      ${cats('ingreso', 'De ingreso')}
      <p class="nota-pie">Quitar una categoría no borra los movimientos que ya la usan.</p>
    </section>
    <section class="tarjeta">
      <h2>Copia de seguridad</h2>
      <p class="etiqueta" style="margin:0">Tus datos se guardan solo en este navegador. Si lo desinstalas o borras sus datos, se pierden. Descarga una copia de vez en cuando.</p>
      <p class="nota-pie">${ultima ? `Última copia: ${esc(new Date(ultima).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' }))}` : 'Aún no has hecho ninguna copia.'}</p>
      <div class="fila-botones">
        <button type="button" class="btn prim" data-accion="exportar-json">Descargar copia</button>
        <button type="button" class="btn" data-accion="importar-json">Restaurar copia</button>
        <button type="button" class="btn" data-accion="exportar-csv">Exportar a Excel (CSV)</button>
      </div>
    </section>
    <section class="tarjeta">
      <h2>Borrar todo</h2>
      <p class="etiqueta" style="margin:0">Elimina todos tus movimientos, presupuestos, metas y deudas de este dispositivo.</p>
      <div class="fila-botones"><button type="button" class="btn peligro" data-accion="borrar-todo">Borrar todos los datos</button></div>
    </section>
    <p class="nota-pie" style="text-align:center">Mis Finanzas · ${datos.movimientos.length} movimientos guardados</p>`;
}

// ---------- Diálogos ----------
const dlg = $('#dialogo');
const formDlg = $('#form-dialogo');
let alEnviar = null;

function abrirDialogo(titulo, cuerpo, enviar, { textoOk = 'Guardar', eliminar = false } = {}) {
  formDlg.innerHTML = `<h2>${esc(titulo)}</h2>${cuerpo}
    <div class="acciones-dlg">
      <button type="submit" class="btn prim" value="ok">${esc(textoOk)}</button>
      <button type="button" class="btn" data-accion="cerrar-dialogo">Cancelar</button>
      <span class="sep"></span>
      ${eliminar ? '<button type="submit" class="btn peligro" value="eliminar">Eliminar</button>' : ''}
    </div>`;
  alEnviar = enviar;
  dlg.showModal();
  const foco = formDlg.querySelector('[data-foco]');
  if (foco) foco.focus();
}

function marcarInvalido(nombre, mensaje) {
  const campo = formDlg.elements[nombre];
  campo.setCustomValidity(mensaje);
  campo.reportValidity();
  return false;
}

formDlg.addEventListener('submit', (e) => {
  e.preventDefault();
  const boton = e.submitter?.value || 'ok';
  if (boton === 'ok') {
    for (const el of formDlg.elements) {
      if (el.willValidate && !el.checkValidity()) { el.reportValidity(); return; }
    }
  }
  const r = alEnviar ? alEnviar(new FormData(formDlg), boton) : true;
  if (r === false) return;
  dlg.close();
  guardar();
  render();
  if (typeof r === 'string') aviso(r);
});

dlg.addEventListener('click', (e) => {
  if (e.target === dlg) dlg.close(); // toque fuera del formulario
});

function opcionesCategoria(tipo, seleccion) {
  const lista = [...datos.categorias[tipo]];
  if (seleccion && !lista.includes(seleccion)) lista.push(seleccion);
  return lista.map((c) => `<option ${c === seleccion ? 'selected' : ''}>${esc(c)}</option>`).join('');
}

function campoMonto(nombre, etiqueta, valor, foco = true) {
  return `<label class="campo">${etiqueta}<input name="${nombre}" data-monto ${foco ? 'data-foco' : ''} inputmode="numeric" autocomplete="off" placeholder="$ 0" value="${numeroCampo(valor)}"></label>`;
}

function dialogoMovimiento(m) {
  const tipo = m?.tipo || 'gasto';
  const fechaDefecto = estado.mes === hoy().slice(0, 7) ? hoy() : `${estado.mes}-01`;
  const cuerpo = `
    <div class="segmento" role="radiogroup" aria-label="Tipo">
      <label><input type="radio" name="tipo" value="gasto" ${tipo === 'gasto' ? 'checked' : ''}><span>Gasto</span></label>
      <label><input type="radio" name="tipo" value="ingreso" ${tipo === 'ingreso' ? 'checked' : ''}><span>Ingreso</span></label>
    </div>
    ${campoMonto('monto', 'Monto', m?.monto, !m)}
    <label class="campo">Categoría<select name="categoria" required>${opcionesCategoria(tipo, m?.categoria)}</select></label>
    <label class="campo">Fecha<input type="date" name="fecha" required value="${m?.fecha || fechaDefecto}"></label>
    <label class="campo">Nota (opcional)<input name="nota" maxlength="120" autocomplete="off" value="${esc(m?.nota || '')}" placeholder="Ej.: almuerzo con amigos"></label>`;
  abrirDialogo(m ? 'Editar movimiento' : 'Nuevo movimiento', cuerpo, (fd, boton) => {
    if (boton === 'eliminar') {
      if (!confirm('¿Eliminar este movimiento?')) return false;
      datos.movimientos = datos.movimientos.filter((x) => x.id !== m.id);
      return 'Movimiento eliminado';
    }
    const monto = leerMonto(fd.get('monto'));
    if (!(monto > 0)) return marcarInvalido('monto', 'Escribe un monto mayor que cero');
    const nuevo = { id: m?.id || uid(), tipo: fd.get('tipo'), monto, categoria: fd.get('categoria'), fecha: fd.get('fecha'), nota: String(fd.get('nota') || '').trim() };
    if (m) datos.movimientos = datos.movimientos.map((x) => (x.id === m.id ? nuevo : x));
    else datos.movimientos.push(nuevo);
    estado.mes = nuevo.fecha.slice(0, 7);
    return m ? 'Cambios guardados' : (nuevo.tipo === 'gasto' ? 'Gasto registrado' : 'Ingreso registrado');
  }, { eliminar: !!m });
}

function dialogoPresupuestos() {
  const cuerpo = `
    <p class="ayuda" style="margin:0">Límite mensual para cada categoría. Deja en blanco las que no quieras controlar. Se repite todos los meses.</p>
    <div class="lista-presupuestos">${datos.categorias.gasto.map((c, i) => `
      <label class="campo"><span>${esc(c)}</span><input name="p${i}" data-monto inputmode="numeric" autocomplete="off" placeholder="Sin límite" value="${numeroCampo(datos.presupuestos[c])}"></label>`).join('')}
    </div>`;
  abrirDialogo('Presupuestos mensuales', cuerpo, (fd) => {
    const nuevos = {};
    datos.categorias.gasto.forEach((c, i) => {
      const v = leerMonto(fd.get(`p${i}`));
      if (v > 0) nuevos[c] = v;
    });
    datos.presupuestos = nuevos;
    return 'Presupuestos guardados';
  });
}

function dialogoMeta(m) {
  const cuerpo = `
    <label class="campo">Nombre<input name="nombre" required maxlength="40" ${m ? '' : 'data-foco'} value="${esc(m?.nombre || '')}" placeholder="Ej.: Fondo de emergencia"></label>
    ${campoMonto('objetivo', 'Monto objetivo', m?.objetivo, false)}
    <label class="campo">Fecha límite (opcional)<input type="date" name="fechaLimite" value="${m?.fechaLimite || ''}"></label>
    ${m ? '' : campoMonto('inicial', 'Ya tengo ahorrado (opcional)', 0, false)}`;
  abrirDialogo(m ? 'Editar meta' : 'Nueva meta de ahorro', cuerpo, (fd, boton) => {
    if (boton === 'eliminar') {
      if (!confirm(`¿Eliminar la meta "${m.nombre}"?`)) return false;
      datos.metas = datos.metas.filter((x) => x.id !== m.id);
      return 'Meta eliminada';
    }
    const nombre = String(fd.get('nombre')).trim();
    if (!nombre) return marcarInvalido('nombre', 'Escribe un nombre');
    const objetivo = leerMonto(fd.get('objetivo'));
    if (!(objetivo > 0)) return marcarInvalido('objetivo', 'Escribe un monto mayor que cero');
    if (m) {
      Object.assign(m, { nombre, objetivo, fechaLimite: fd.get('fechaLimite') || '' });
    } else {
      const inicial = leerMonto(fd.get('inicial'));
      datos.metas.push({ id: uid(), nombre, objetivo, fechaLimite: fd.get('fechaLimite') || '', aportes: inicial ? [{ fecha: hoy(), monto: inicial }] : [] });
    }
    return 'Meta guardada';
  }, { eliminar: !!m });
}

function dialogoAporte(m) {
  const cuerpo = `
    <p class="ayuda" style="margin:0">${esc(m.nombre)}: llevas ${dinero(totalAbonos(m))} de ${dinero(m.objetivo)}.</p>
    <div class="segmento" role="radiogroup" aria-label="Operación">
      <label><input type="radio" name="op" value="aportar" checked><span>Aportar</span></label>
      <label><input type="radio" name="op" value="retirar"><span>Retirar</span></label>
    </div>
    ${campoMonto('monto', 'Monto', 0)}`;
  abrirDialogo('Movimiento de la meta', cuerpo, (fd) => {
    const monto = leerMonto(fd.get('monto'));
    if (!(monto > 0)) return marcarInvalido('monto', 'Escribe un monto mayor que cero');
    const retirar = fd.get('op') === 'retirar';
    if (retirar && monto > totalAbonos(m)) return marcarInvalido('monto', 'No puedes retirar más de lo ahorrado');
    m.aportes.push({ fecha: hoy(), monto: retirar ? -monto : monto });
    return retirar ? 'Retiro registrado' : 'Aporte registrado';
  });
}

function dialogoDeuda(d) {
  const tipo = d?.tipo || 'debo';
  const cuerpo = `
    <div class="segmento" role="radiogroup" aria-label="Tipo">
      <label><input type="radio" name="tipo" value="debo" ${tipo === 'debo' ? 'checked' : ''}><span>Yo debo</span></label>
      <label><input type="radio" name="tipo" value="medeben" ${tipo === 'medeben' ? 'checked' : ''}><span>Me deben</span></label>
    </div>
    <label class="campo">¿A quién o qué?<input name="nombre" required maxlength="40" ${d ? '' : 'data-foco'} value="${esc(d?.nombre || '')}" placeholder="Ej.: Tarjeta de crédito, Juan"></label>
    ${campoMonto('monto', 'Monto total', d?.monto, false)}
    <label class="campo">Nota (opcional)<input name="nota" maxlength="80" value="${esc(d?.nota || '')}" placeholder="Ej.: cuota el día 15"></label>`;
  abrirDialogo(d ? 'Editar deuda' : 'Nueva deuda', cuerpo, (fd, boton) => {
    if (boton === 'eliminar') {
      if (!confirm(`¿Eliminar "${d.nombre}"?`)) return false;
      datos.deudas = datos.deudas.filter((x) => x.id !== d.id);
      return 'Deuda eliminada';
    }
    const nombre = String(fd.get('nombre')).trim();
    if (!nombre) return marcarInvalido('nombre', 'Escribe un nombre');
    const monto = leerMonto(fd.get('monto'));
    if (!(monto > 0)) return marcarInvalido('monto', 'Escribe un monto mayor que cero');
    const campos = { nombre, monto, tipo: fd.get('tipo'), nota: String(fd.get('nota') || '').trim() };
    if (d) Object.assign(d, campos);
    else datos.deudas.push({ id: uid(), ...campos, abonos: [] });
    return 'Deuda guardada';
  }, { eliminar: !!d });
}

function dialogoAbono(d) {
  const falta = Math.max(0, d.monto - totalAbonos(d));
  const cuerpo = `
    <p class="ayuda" style="margin:0">${esc(d.nombre)}: falta ${dinero(falta)}.</p>
    ${campoMonto('monto', 'Monto del pago', 0)}
    <button type="button" class="btn peq" data-accion="pagar-todo" data-valor="${falta}" style="justify-self:start">Pagar todo (${dinero(falta)})</button>`;
  abrirDialogo(d.tipo === 'debo' ? 'Registrar pago' : 'Registrar abono', cuerpo, (fd) => {
    const monto = leerMonto(fd.get('monto'));
    if (!(monto > 0)) return marcarInvalido('monto', 'Escribe un monto mayor que cero');
    if (monto > falta) return marcarInvalido('monto', `El pago no puede ser mayor que lo que falta (${dinero(falta)})`);
    d.abonos.push({ fecha: hoy(), monto });
    return monto === falta ? '¡Deuda saldada!' : 'Pago registrado';
  });
}

// ---------- Copias de seguridad ----------
function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportarJSON() {
  descargar(`mis-finanzas-${hoy()}.json`, JSON.stringify(datos, null, 2), 'application/json');
  localStorage.setItem(CLAVE_COPIA, new Date().toISOString());
  render();
  aviso('Copia descargada');
}

function exportarCSV() {
  const celda = (v) => {
    const s = String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const filas = [['Fecha', 'Tipo', 'Categoría', 'Monto', 'Nota']]
    .concat(ordenarMovs(datos.movimientos).map((m) => [m.fecha, m.tipo === 'gasto' ? 'Gasto' : 'Ingreso', m.categoria, m.monto, m.nota]));
  descargar(`movimientos-${hoy()}.csv`, '\ufeff' + filas.map((f) => f.map(celda).join(';')).join('\r\n'), 'text/csv');
  aviso('Archivo CSV descargado');
}

$('#archivo-importar').addEventListener('change', async (e) => {
  const archivo = e.target.files[0];
  e.target.value = '';
  if (!archivo) return;
  try {
    const leido = JSON.parse(await archivo.text());
    if (!leido || !Array.isArray(leido.movimientos)) throw new Error('formato');
    const nuevos = normalizar(leido);
    if (!confirm(`La copia tiene ${nuevos.movimientos.length} movimientos, ${nuevos.metas.length} metas y ${nuevos.deudas.length} deudas.\n\nSe reemplazarán todos tus datos actuales. ¿Continuar?`)) return;
    datos = nuevos;
    guardar();
    render();
    aviso('Copia restaurada');
  } catch {
    alert('Ese archivo no parece una copia de Mis Finanzas.');
  }
});

// ---------- Tooltip ----------
const tt = $('#tooltip');
let tipActivo = null;

function mostrarTip(el, x, y) {
  let titulo, filas;
  try { [titulo, filas] = JSON.parse(el.dataset.tip); } catch { return; }
  tt.replaceChildren();
  const t = document.createElement('div');
  t.className = 'tt-titulo';
  t.textContent = titulo;
  tt.append(t);
  for (const [valor, etiqueta, color] of filas) {
    const fila = document.createElement('div');
    fila.className = 'tt-fila';
    const clave = document.createElement('i');
    clave.className = 'tt-clave';
    if (color) clave.style.background = `var(${color})`;
    const fuerte = document.createElement('strong');
    fuerte.textContent = valor;
    const lab = document.createElement('span');
    lab.textContent = etiqueta;
    fila.append(clave, fuerte, lab);
    tt.append(fila);
  }
  tt.hidden = false;
  tipActivo = el;
  posicionarTip(x, y);
}

function posicionarTip(x, y) {
  const r = tt.getBoundingClientRect();
  let left = x - r.width / 2;
  left = Math.max(8, Math.min(left, innerWidth - r.width - 8));
  let top = y - r.height - 14;
  if (top < 8) top = y + 18;
  tt.style.left = `${left}px`;
  tt.style.top = `${top}px`;
}

function ocultarTip() {
  tt.hidden = true;
  tipActivo = null;
}

document.addEventListener('pointerover', (e) => {
  const el = e.target.closest?.('[data-tip]');
  if (el && el !== tipActivo) mostrarTip(el, e.clientX, e.clientY);
});
document.addEventListener('pointermove', (e) => {
  if (tipActivo && e.pointerType === 'mouse') posicionarTip(e.clientX, e.clientY);
});
document.addEventListener('pointerout', (e) => {
  if (!tipActivo || e.pointerType !== 'mouse') return;
  const hacia = e.relatedTarget?.closest?.('[data-tip]');
  if (hacia !== tipActivo) ocultarTip();
});
document.addEventListener('pointerdown', (e) => {
  if (tipActivo && !e.target.closest?.('[data-tip]')) ocultarTip();
});
document.addEventListener('focusin', (e) => {
  const el = e.target.closest?.('[data-tip]');
  if (el) {
    const r = el.getBoundingClientRect();
    mostrarTip(el, r.left + r.width / 2, r.top);
  }
});
document.addEventListener('focusout', (e) => {
  if (e.target === tipActivo) ocultarTip();
});
addEventListener('scroll', ocultarTip, { passive: true });

// ---------- Aviso breve ----------
let temporizadorAviso;
function aviso(texto) {
  const t = $('#toast');
  t.textContent = texto;
  t.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { t.hidden = true; }, 2200);
}

// ---------- Eventos ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-accion]');
  if (!b) return;
  const { accion, id, tipo } = b.dataset;
  switch (accion) {
    case 'tab':
      estado.vista = b.dataset.vista;
      render();
      scrollTo(0, 0);
      break;
    case 'mes-anterior': estado.mes = moverMes(estado.mes, -1); render(); break;
    case 'mes-siguiente': estado.mes = moverMes(estado.mes, 1); render(); break;
    case 'nuevo-mov': dialogoMovimiento(); break;
    case 'editar-mov': dialogoMovimiento(datos.movimientos.find((m) => m.id === id)); break;
    case 'filtro':
      estado.filtro = b.dataset.valor;
      document.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c.dataset.valor === estado.filtro));
      $('#lista-movs').innerHTML = listaAgrupada();
      break;
    case 'editar-presupuestos': dialogoPresupuestos(); break;
    case 'nueva-meta': dialogoMeta(); break;
    case 'editar-meta': dialogoMeta(datos.metas.find((m) => m.id === id)); break;
    case 'aportar-meta': dialogoAporte(datos.metas.find((m) => m.id === id)); break;
    case 'nueva-deuda': dialogoDeuda(); break;
    case 'editar-deuda': dialogoDeuda(datos.deudas.find((d) => d.id === id)); break;
    case 'abonar-deuda': dialogoAbono(datos.deudas.find((d) => d.id === id)); break;
    case 'pagar-todo': formDlg.elements.monto.value = numeroCampo(Number(b.dataset.valor)); break;
    case 'cerrar-dialogo': dlg.close(); break;
    case 'agregar-categoria': {
      const input = $(`#nueva-cat-${tipo}`);
      const nombre = input.value.trim().replace(/\s+/g, ' ');
      if (!nombre) { input.focus(); return; }
      if (datos.categorias[tipo].some((c) => c.toLocaleLowerCase('es') === nombre.toLocaleLowerCase('es'))) { aviso('Esa categoría ya existe'); return; }
      datos.categorias[tipo].push(nombre);
      guardar();
      render();
      aviso('Categoría agregada');
      break;
    }
    case 'borrar-categoria': {
      const nombre = b.dataset.nombre;
      if (datos.categorias[tipo].length <= 1) { aviso('Debe quedar al menos una categoría'); return; }
      if (!confirm(`¿Quitar la categoría "${nombre}"?`)) return;
      datos.categorias[tipo] = datos.categorias[tipo].filter((c) => c !== nombre);
      if (tipo === 'gasto') delete datos.presupuestos[nombre];
      guardar();
      render();
      break;
    }
    case 'exportar-json': exportarJSON(); break;
    case 'exportar-csv': exportarCSV(); break;
    case 'importar-json': $('#archivo-importar').click(); break;
    case 'borrar-todo': {
      const r = prompt('Esto borrará TODOS tus datos de este dispositivo y no se puede deshacer.\n\nEscribe BORRAR para confirmar:');
      if (r?.trim().toUpperCase() !== 'BORRAR') return;
      datos = normalizar();
      guardar();
      render();
      aviso('Datos borrados');
      break;
    }
  }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.matches('input[data-monto]')) {
    const digitos = el.value.replace(/\D/g, '').slice(0, 13);
    el.value = digitos ? Number(digitos).toLocaleString('es-CO') : '';
    el.setCustomValidity('');
  } else if (el.id === 'buscar') {
    estado.busqueda = el.value;
    $('#lista-movs').innerHTML = listaAgrupada();
  } else if (el.setCustomValidity) {
    el.setCustomValidity('');
  }
});

document.addEventListener('change', (e) => {
  // Al cambiar entre gasto e ingreso, actualizar las categorías del formulario.
  if (e.target.name === 'tipo' && formDlg.contains(e.target) && formDlg.elements.categoria) {
    formDlg.elements.categoria.innerHTML = opcionesCategoria(e.target.value);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.closest?.('.agregar-cat input')) {
    e.preventDefault();
    e.target.parentElement.querySelector('button').click();
  }
});

let temporizadorResize;
addEventListener('resize', () => {
  clearTimeout(temporizadorResize);
  temporizadorResize = setTimeout(() => { if (estado.vista === 'inicio') dibujarGraficaMeses(); }, 150);
});

// Si los datos cambian en otra pestaña, recargar.
addEventListener('storage', (e) => {
  if (e.key === CLAVE) { datos = cargar(); render(); }
});

render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Sin modo offline:', err));
}
