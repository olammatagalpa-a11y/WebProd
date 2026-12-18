function getApiUrl(path = '') {
  const cleanPath = String(path).replace(/^\/+/, '');
  const base = (typeof window.API_BASE === 'string' ? window.API_BASE : '').trim().replace(/\/+$/, '');

  if (!base) {
    return `/api/${cleanPath}`;
  }

  // Si la base ya incluye /api/produccion o /api
  if (/\/api(\/.*)?$/i.test(base)) {
    return `${base}/${cleanPath}`;
  }

  // Si la base es un host como http://localhost:3002
  return `${base}/api/${cleanPath}`;
}

const defaultApiHeaders = {
  'ngrok-skip-browser-warning': 'true'
};

const importTemplate = document.getElementById('import-template');
if (importTemplate) importTemplate.href = getApiUrl('importar-excel/plantilla');
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const loadingOverlay = $('#global-loading');
let loadingSequence = 0;
const loadingTasks = new Map();
let loadingHideTimer = null;
function paintLoadingState() {
  if (loadingTasks.size) {
    clearTimeout(loadingHideTimer);
    loadingOverlay.classList.remove('hidden');
    loadingOverlay.setAttribute('aria-hidden', 'false');
    $('#global-loading-message').textContent = [...loadingTasks.values()].at(-1);
    document.body.setAttribute('aria-busy', 'true');
    for (const element of document.body.children) if (element !== loadingOverlay && !['SCRIPT','STYLE'].includes(element.tagName)) element.inert = true;
    return;
  }
  loadingHideTimer = setTimeout(() => {
    if (loadingTasks.size) return;
    loadingOverlay.classList.add('hidden');
    loadingOverlay.setAttribute('aria-hidden', 'true');
    document.body.removeAttribute('aria-busy');
    for (const element of document.body.children) if (element !== loadingOverlay && !['SCRIPT','STYLE'].includes(element.tagName)) element.inert = false;
  }, 140);
}
function beginLoading(message = 'Cargando…') {
  const task = ++loadingSequence;
  loadingTasks.set(task, message);
  paintLoadingState();
  return () => { loadingTasks.delete(task); paintLoadingState(); };
}
async function withLoading(message, action) {
  const finish = beginLoading(message);
  try { return await action(); }
  finally { finish(); }
}
let currentUser = null;
let reportRows = [];
let reportFilteredRows = [];
let ticketSummary = null;
let salidaDetail = [];
let selectedSalidaTicket = '';
let catalogRows = [];
let editingCatalogId = null;
let editingUserId = null;
let importPreviewRows = [];
let roleDefinitions = [];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dateToday = () => new Date().toISOString().slice(0, 10);

function enhanceSearchableSelect(select) {
  if (!select || select.dataset.searchable === 'true') return;
  select.dataset.searchable='true';
  const wasRequired=select.required;
  select.required=false;
  const wrapper=document.createElement('div'); wrapper.className='searchable-select';
  select.parentNode.insertBefore(wrapper,select); wrapper.append(select);
  const input=document.createElement('input'); input.type='search'; input.className='searchable-select-input';
  input.placeholder=select.options[0]?.textContent || 'Buscar o seleccionar...';
  input.autocomplete='off'; input.setAttribute('role','combobox'); input.setAttribute('aria-autocomplete','list'); input.setAttribute('aria-expanded','false');
  if(wasRequired){input.required=true;input.setAttribute('aria-required','true');}
  const toggle=document.createElement('button'); toggle.type='button'; toggle.className='searchable-select-toggle'; toggle.setAttribute('aria-label','Mostrar opciones'); toggle.innerHTML='<span aria-hidden="true">⌄</span>';
  const list=document.createElement('div'); list.className='searchable-select-options'; list.setAttribute('role','listbox');
  input.setAttribute('aria-controls',`search-options-${Math.random().toString(36).slice(2)}`); list.id=input.getAttribute('aria-controls');
  wrapper.append(input,toggle,list);
  select.classList.add('searchable-select-native'); select.hidden=true; select.tabIndex=-1; select.setAttribute('aria-hidden','true');
  let lastCommittedValue=select.value;
  const selectedOption=()=>select.selectedOptions[0];
  const sync=()=>{const option=selectedOption();input.value=option?.value ? option.textContent : ''; input.placeholder=select.options[0]?.textContent || 'Buscar o seleccionar...';input.disabled=select.disabled;input.readOnly=!!select.readOnly;toggle.disabled=select.disabled||!!select.readOnly;input.setCustomValidity('');lastCommittedValue=select.value;};
  const close=()=>{wrapper.classList.remove('is-open');input.setAttribute('aria-expanded','false');};
  const render=()=>{
    const query=input.value.trim().toLocaleLowerCase('es');
    const options=[...select.options].filter(option=>!query||option.textContent.toLocaleLowerCase('es').includes(query));
    list.replaceChildren();
    if(!options.length){const empty=document.createElement('div');empty.className='searchable-select-empty';empty.textContent='Sin resultados';list.append(empty);return;}
    for(const option of options){
      const button=document.createElement('button');button.type='button';button.className='searchable-select-option';button.setAttribute('role','option');button.setAttribute('aria-selected',option.selected?'true':'false');button.textContent=option.textContent;
      button.addEventListener('mousedown',event=>event.preventDefault());
      button.addEventListener('click',()=>{select.value=option.value;input.value=option.value?option.textContent:'';lastCommittedValue=select.value;input.setCustomValidity('');select.dispatchEvent(new Event('change',{bubbles:true}));close();input.focus();});
      list.append(button);
    }
  };
  const open=()=>{if(select.disabled||select.readOnly)return;sync();render();wrapper.classList.add('is-open');input.setAttribute('aria-expanded','true');};
  input.addEventListener('focus',()=>{sync();open();});
  input.addEventListener('input',()=>{const query=input.value;select.value='';input.setCustomValidity(query?'Selecciona una opción de la lista.':'');wrapper.classList.add('is-open');input.setAttribute('aria-expanded','true');render();});
  input.addEventListener('blur',()=>{if(lastCommittedValue!==select.value){lastCommittedValue=select.value;select.dispatchEvent(new Event('change',{bubbles:true}));}});
  input.addEventListener('keydown',event=>{
    if(event.key==='Escape'){close();sync();}
    if(event.key==='ArrowDown'){event.preventDefault();if(!wrapper.classList.contains('is-open'))open();list.querySelector('.searchable-select-option')?.focus();}
    if(event.key==='Enter'&&wrapper.classList.contains('is-open')){event.preventDefault();list.querySelector('.searchable-select-option')?.click();}
  });
  toggle.addEventListener('click',()=>wrapper.classList.contains('is-open')?close():open());
  select.addEventListener('change',sync);
  select.addEventListener('focus',()=>input.focus());
  select.addEventListener('searchable-refresh',()=>{sync();if(wrapper.classList.contains('is-open'))render();});
  select.searchableSync=sync;
  new MutationObserver(()=>select.dispatchEvent(new Event('searchable-refresh'))).observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
  select.form?.addEventListener('reset',()=>setTimeout(()=>{sync();close();},0));
  sync();
}

function initializeSearchableSelects(root=document){
  if(root.matches?.('select'))enhanceSearchableSelect(root);
  root.querySelectorAll?.('select:not([data-searchable="true"])').forEach(enhanceSearchableSelect);
}
initializeSearchableSelects();
new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{if(node.nodeType===1)initializeSearchableSelects(node);}))).observe(document.body,{childList:true,subtree:true});
document.addEventListener('click',event=>{
  if(!event.target.closest('.searchable-select')) document.querySelectorAll('.searchable-select.is-open').forEach(wrapper=>{wrapper.classList.remove('is-open');wrapper.querySelector('input')?.setAttribute('aria-expanded','false');});
});

// Confirma cualquier envío que escriba datos. Al escuchar en captura también
// cubre el envío implícito al presionar Enter en un campo.
const saveConfirmations = {
  'entry-form': '¿Confirmas que deseas guardar esta entrada?',
  'production-form': '¿Confirmas que deseas guardar esta salida?',
  'record-edit-form': '¿Confirmas que deseas guardar los cambios del ticket?',
  'catalog-form': '¿Confirmas que deseas guardar los cambios del catálogo?',
  'role-form': '¿Confirmas que deseas guardar el cargo y sus permisos?',
  'user-form': '¿Confirmas que deseas guardar los cambios del usuario?',
  'password-form': '¿Confirmas que deseas cambiar la contraseña?'
};
let confirmedSubmit = false;
function confirmAction(message, title = '¿Guardar cambios?') {
  const dialog=$('#confirm-dialog');
  if(!dialog)return Promise.resolve(window.confirm(message));
  $('#confirm-title').textContent=title;
  $('#confirm-message').textContent=message;
  dialog.showModal();
  $('#confirm-accept').focus();
  return new Promise(resolve=>{
    let finished=false;
    const finish=value=>{if(finished)return;finished=true;dialog.close();resolve(value);};
    $('#confirm-accept').onclick=()=>finish(true);
    $('#confirm-cancel').onclick=()=>finish(false);
    dialog.oncancel=event=>{event.preventDefault();finish(false);};
  });
}
document.addEventListener('submit', event => {
  const message = saveConfirmations[event.target?.id];
  if (!message) return;
  if (confirmedSubmit) { confirmedSubmit=false; return; }
  event.preventDefault(); event.stopImmediatePropagation();
  const form=event.target, submitter=event.submitter;
  confirmAction(message).then(accepted=>{
    if(!accepted)return;
    confirmedSubmit=true;
    form.requestSubmit(submitter || undefined);
  });
}, true);
// Codifica la contraseña en el formato que espera el backend actual.
function encryptPassword(password) {
  const bytes = new Uint8Array(password.length * 2);
  for (let i = 0; i < password.length; i++) { const code = password.charCodeAt(i); bytes[i * 2] = code & 255; bytes[i * 2 + 1] = code >> 8; }
  const first = btoa(String.fromCharCode(...bytes));
  const second = new Uint8Array(first.length * 2);
  for (let i = 0; i < first.length; i++) second[i * 2] = first.charCodeAt(i);
  return btoa(String.fromCharCode(...second));
}

async function requestDirect(path, body) {
  const headers = {
    ...defaultApiHeaders,
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' })
  };
  let response;
  try {
    response = await fetch(getApiUrl(path), {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch (err) {
    throw new Error('No se pudo conectar con la API (Failed to fetch). Verifica que ngrok y el servidor backend estén iniciados.');
  }

  let rawText = '';
  let result = {};
  try {
    rawText = await response.text();
    result = JSON.parse(rawText);
  } catch (e) {
    result = { message: rawText };
  }

  if (!response.ok || result.success === false) {
    let cleanText = (rawText || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (cleanText.length > 150) cleanText = cleanText.slice(0, 150) + '…';

    if (response.status === 404) {
      const serverMsg = cleanText ? ` [Respuesta: ${cleanText}]` : '';
      throw new Error(`Ruta no encontrada en la API (404 en /${path}).${serverMsg} Verifica que el túnel ngrok apunte al servidor correcto.`);
    }
    if (response.status === 502 || response.status === 504) {
      throw new Error(`Error 502 Bad Gateway: Netlify no pudo comunicarse con el backend (${path}). Asegúrate de que el túnel ngrok y el servidor de la API estén activos.`);
    }
    const errorMsg = result.message || result.error || result.msg || cleanText || `Error HTTP ${response.status}`;
    console.error(`API Error [${response.status}] en /${path}:`, rawText);
    throw new Error(errorMsg);
  }
  return result.data;
}
function requestLoadingMessage(path, body) {
  if (path === 'login') return 'Iniciando sesión…';
  if (path === 'reporte') return 'Cargando reporte…';
  if (path === 'version') return 'Consultando la API…';
  if (path === 'importar-excel/preview') return 'Preparando importación…';
  if (path === 'importar-excel') return 'Importando registros…';
  if (body !== undefined && /^(insertar|editar|eliminar|cambiar|cargos)/.test(path)) return 'Guardando cambios…';
  return 'Cargando información…';
}
function request(path, body) {
  return withLoading(requestLoadingMessage(path, body), () => requestDirect(path, body));
}
async function loadApiVersion() {
  const output = $('#api-version-state');
  if (!output) return;
  output.dataset.state = 'loading';
  output.textContent = 'Consultando API…';
  try {
    const info = await request('version');
    if (!info?.version) throw new Error('La API no devolvió una versión.');
    output.dataset.state = 'connected';
    output.innerHTML = `<span class="api-status-dot" aria-hidden="true"></span><span>API ${esc(info.version)} · ${esc(info.build || 'compilación sin identificar')} · conectada</span>`;
  } catch (error) {
    output.dataset.state = 'unavailable';
    output.innerHTML = `<span class="api-status-dot" aria-hidden="true"></span><span>${error.message.includes('404') ? 'La API aún no publica su versión.' : 'No se pudo consultar la versión de la API.'}</span>`;
  }
}
$('#api-version-refresh')?.addEventListener('click', loadApiVersion);
async function downloadOperationalBackup() {
  return withLoading('Creando respaldo…', async () => {
    const response = await fetch(getApiUrl('importar-excel/respaldo'), {
      headers: defaultApiHeaders
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || `No se pudo crear el respaldo (HTTP ${response.status}).`);
    }
    const blob = await response.blob();
    if (!blob.size) throw new Error('El respaldo llegó vacío; no se borró ningún dato.');
    const name = `respaldo-entradas-salidas-${dateToday()}.xlsx`;
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return name;
  });
}
function toast(message, isError = false) {
  const el = $('#toast'); el.textContent = message; el.classList.toggle('error', isError); el.classList.remove('hidden');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.add('hidden'), 3800);
}
function getUserPermissions() {
  const role = String(currentUser?.Cargo || currentUser?.Rol || '').trim();
  const lowerRole = role.toLowerCase();
  const isAdmin = lowerRole === 'admin';
  const isVista = lowerRole === 'vista' || lowerRole.includes('solo vista');
  const configured = roleDefinitions.find(item => String(item.Cargo || '').trim().toLowerCase() === lowerRole)?.Permisos;

  if (isAdmin) {
    return {
      role,
      isAdmin: true,
      isVista: false,
      canEntry: true,
      canSalida: true,
      canDispatch: true,
      canReport: true,
      canConfig: true,
      canUsers: true,
      canRoles: true,
      canImport: true,
      canEditTicket: true,
      canDeleteTicket: true
    };
  }

  if (isVista) {
    return {
      role,
      isAdmin: false,
      isVista: true,
      canEntry: false,
      canSalida: false,
      canDispatch: false,
      canReport: true,
      canConfig: false,
      canUsers: false,
      canRoles: false,
      canImport: false,
      canEditTicket: false,
      canDeleteTicket: false
    };
  }

  return {
    role,
    isAdmin: false,
    isVista: false,
    canEntry: configured ? !!configured.Entrada : ['almacen','produccion'].includes(lowerRole),
    canSalida: configured ? (!!configured.Salida || !!configured.Despacho) : ['almacen','embarque'].includes(lowerRole),
    canDispatch: configured ? !!configured.Despacho : false,
    canReport: configured ? !!configured.Reporte : true,
    canConfig: configured ? !!configured.Configuracion : false,
    canUsers: false,
    canRoles: false,
    canImport: configured ? !!configured.Configuracion : false,
    canEditTicket: false,
    canDeleteTicket: false
  };
}

function setPage(name) {
  const perms = getUserPermissions();
  if (name === 'entrada' && !perms.canEntry) {
    toast('Tu perfil es de solo lectura y no tiene permiso para registrar entradas.', true);
    return;
  }
  if (name === 'salida' && !perms.canSalida) {
    toast('Tu perfil no tiene permiso para registrar salidas.', true);
    return;
  }
  if (['configuracion','catalogos','usuarios','cargos'].includes(name) && !perms.canConfig && !perms.isAdmin) {
    toast('Tu perfil no tiene permiso para acceder a configuración.', true);
    return;
  }
  if (name === 'cargos' && !perms.canRoles) {
    toast('Solo administradores pueden gestionar cargos y permisos.', true);
    return;
  }
  if (name === 'usuarios' && !perms.canUsers) {
    toast('Solo administradores pueden gestionar usuarios.', true);
    return;
  }

  $$('.page').forEach(p => p.classList.toggle('hidden', p.id !== `page-${name}`));
  document.getElementById('version-stack')?.classList.toggle('hidden', name !== 'configuracion');
  const activeNav = ['usuarios','catalogos'].includes(name) ? 'configuracion' : name;
  $$('.nav[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === activeNav));
  const labels = {inicio:'Resumen',entrada:'Nueva entrada',salida:'Salida',reporte:'Reportes',configuracion:'Configuración',catalogos:'Catálogo',usuarios:'Usuarios',cargos:'Cargos y permisos'};
  $('#page-title').textContent = labels[name] || 'Resumen';
  if (name === 'inicio') loadHome();
  if (name === 'configuracion') loadApiVersion();
  if (name === 'reporte') loadReport();
  if (name === 'catalogos') loadCatalog();
  if (name === 'usuarios') loadUsers();
  if (name === 'cargos') loadRoles();
  if (name === 'entrada') loadEntryCombos();
  $('#app').classList.remove('nav-open'); $('#nav-toggle').setAttribute('aria-expanded','false');
}

function signedIn(user) {
  currentUser = user;
  const perms = getUserPermissions();
  $('#user-name').textContent = `${user.NombreApellidos || user.Login || 'Usuario'}${perms.isVista ? ' (Solo Vista)' : ''}`;
  $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');

  // Menú lateral
  $('[data-page="entrada"]').classList.toggle('hidden', !perms.canEntry);
  $('[data-page="salida"]').classList.toggle('hidden', !perms.canSalida);
  $('[data-page="reporte"]').classList.toggle('hidden', !perms.canReport);
  $('[data-page="configuracion"]').classList.toggle('hidden', !perms.canConfig && !perms.isAdmin);
  const usersNav = $('[data-page="usuarios"]');
  if (usersNav) usersNav.classList.toggle('hidden', !perms.canUsers);
  const rolesLink = $('[data-open-page="cargos"]');
  if (rolesLink) rolesLink.classList.toggle('hidden', !perms.canRoles);

  // Botones de acción directa en las vistas (como "＋ Registrar entrada" en Resumen)
  $$('[data-goto="entrada"]').forEach(el => el.classList.toggle('hidden', !perms.canEntry));
  $$('[data-goto="salida"]').forEach(el => el.classList.toggle('hidden', !perms.canSalida));
  $$('[data-goto="configuracion"]').forEach(el => el.classList.toggle('hidden', !perms.canConfig && !perms.isAdmin));

  setPage('inicio');
}
$('#login-form').addEventListener('submit', async e => {
  e.preventDefault(); $('#login-error').textContent = '';
  const formData = new FormData(e.currentTarget);
  const Login = String(formData.get('Login') || '').trim();
  const rawPass = String(formData.get('Pass') || '');
  if (!Login || !rawPass) {
    $('#login-error').textContent = 'Ingresa usuario y contraseña.';
    return;
  }
  try {
    const result = await request('login', { Login, Pass: encryptPassword(rawPass) });
    const user = Array.isArray(result) ? result[0] : result;
    if (!user || !(user.Login || user.NombreApellidos || user.IdUser)) throw new Error('Usuario o contraseña incorrectos.');
    roleDefinitions = await request('cargos').catch(() => roleDefinitions);
    signedIn({ ...user, Login: user.Login || Login });
  } catch (error) { $('#login-error').textContent = error.message || 'No fue posible iniciar sesión.'; }
});
$('#logout').addEventListener('click', () => { currentUser = null; $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); $('#login-form').reset(); });
$$('.nav[data-page]').forEach(b => b.addEventListener('click', () => setPage(b.dataset.page)));
$$('[data-goto]').forEach(b => b.addEventListener('click', () => setPage(b.dataset.goto)));
$('#nav-toggle').addEventListener('click', () => {
  const open = $('#app').classList.toggle('nav-open');
  $('#nav-toggle').setAttribute('aria-expanded', String(open));
});
$('#nav-backdrop').addEventListener('click', () => { $('#app').classList.remove('nav-open'); $('#nav-toggle').setAttribute('aria-expanded','false'); });
$$('[data-open-catalog]').forEach(button => button.addEventListener('click', () => {
  $('#catalog-select').value = button.dataset.openCatalog;
  $('#catalog-select').searchableSync?.();
  editingCatalogId = null; setPage('catalogos');
}));
$$('[data-open-page]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.openPage)));

if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

const REPORT_PAGE_SIZE = 100;
const REPORT_COLUMNS = [
  {label:'Ticket', keys:['Ticket']},
  {label:'TipoProceso', keys:['TipoProceso','TipoProc']},
  {label:'FechaEntrada', keys:['FechaEntrada','Fecha','FechaTicket']},
  {label:'Material', keys:['Material']},
  {label:'QualityGrade', keys:['QualityGrade','Quality','GradoCalidad']},
  {label:'Taza', keys:['Taza']},
  {label:'Certificacion', keys:['Certificacion','Certificación']},
  {label:'KilosNetos', keys:['KilosNetos']},
  {label:'Sacos', keys:['Sacos']},
  {label:'Bodega', keys:['Bodega']},
  {label:'Ubicacion', keys:['Ubicacion','Ubicación']}
];
let homePage = 0;
let reportPage = 0;

function formatDateValue(value) {
  if (value == null || value === '') return '—';
  const text = String(value);
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return text;
  return new Intl.DateTimeFormat('es-MX', {day:'2-digit', month:'2-digit', year:'numeric'}).format(date);
}
function reportColumnValue(row, column) {
  for (const key of column.keys) if (row[key] !== undefined && row[key] !== null) return row[key];
  return null;
}
function reportDisplayValue(value, column) {
  if (value == null || value === '') return '—';
  if (column.label === 'FechaEntrada') return formatDateValue(value);
  if (['KilosNetos','Sacos'].includes(column.label) && Number.isFinite(Number(value))) return Number(value).toLocaleString('es-MX', {minimumFractionDigits:2, maximumFractionDigits:2});
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
function detailDisplayValue(key, value) {
  if (value == null || value === '') return '—';
  if (/fecha|date/i.test(key) || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value))) return formatDateValue(value);
  if (value instanceof Date) return formatDateValue(value);
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
const ticketEditCatalogs = {
  TipoProceso:'Proceso', Propiedad:'Propiedad', Material:'Material', QualityGrade:'Quality',
  Taza:'Taza', Certificacion:'Certificacion', TipoEmpaque:'TipoEmpaque', Vendor:'Vendor', Bodega:'Bodega'
};
async function ticketEditOptions(field) {
  try {
    let rows;
    if (field === 'Proceso') {
      rows = await request('cargarcombos', {Campo:field});
      return [...new Set((rows || []).map(row => row.Valor ?? row.Proceso).filter(Boolean))];
    }
    if (field === 'Bodega') {
      rows = await request('mostrarbodega');
      return [...new Set((rows || []).map(row => row.Bodega ?? row.Valor ?? Object.values(row)[0]).filter(Boolean))];
    }
    rows = await request('cargarcombos', {Campo:field});
    return [...new Set((rows || []).map(row => row.Valor ?? row[field] ?? Object.values(row)[0]).filter(value => value != null).map(String))];
  } catch { return []; }
}
async function paintRecordDetails(row) {
  const title = row.Ticket != null ? `Ticket ${row.Ticket}` : 'Detalle del registro';
  $('#record-title').textContent = title;
  const fields=['Ticket','Fecha','TipoProceso','Propiedad','Material','QualityGrade','Taza','Certificacion','KilosNetos','Sacos','TipoEmpaque','Vendor','Bodega','Ubicacion','Referencia'];
  const perms = getUserPermissions();
  const editable = perms.canEditTicket && row.Ticket != null;
  const sourceValue = key => {
    if (key === 'Fecha') return row.FechaEntrada ?? row.FechaTicket ?? row.Fecha;
    if (key === 'TipoProceso') return row.TipoProceso ?? row.TipoProc;
    if (key === 'QualityGrade') return row.QualityGrade ?? row.Quality ?? row.GradoCalidad;
    if (key === 'Ubicacion') return row.Ubicacion ?? row['Ubicación'] ?? row.ubicacion;
    if (key === 'Certificacion') return row.Certificacion ?? row['Certificación'];
    return row[key];
  };
  const displayed=new Set(fields);
  const canDelete=perms.canDeleteTicket&&String(row.Estado??'').trim().toLocaleUpperCase('es')==='ACTIVO';
  $('#record-detail').innerHTML = `<form id="record-edit-form" class="record-edit-form">${fields.filter(key=>key in row || (key === 'Ubicacion' && ('Ubicación' in row || 'ubicacion' in row)) || ['Ticket','Fecha','TipoProceso','Bodega','Ubicacion','Referencia'].includes(key)).map(key=>{const value=key==='Fecha'?String(sourceValue(key)??'').slice(0,10):sourceValue(key)??'';const catalog=ticketEditCatalogs[key];if(editable&&catalog)return `<label>${esc(key)}<select name="${esc(key)}" data-ticket-catalog="${esc(catalog)}" data-current="${esc(value)}"><option value="">Selecciona...</option></select></label>`;if(editable&&key==='Ubicacion')return `<label>${esc(key)}<select name="Ubicacion" data-ticket-location data-current="${esc(value)}" required disabled><option value="">Selecciona una bodega...</option></select></label>`;return `<label>${esc(key)}<input name="${esc(key)}" value="${esc(value)}" ${key==='Ticket'?'required pattern="\\S+" title="No se permiten espacios"':''} ${['KilosNetos','Sacos'].includes(key)?'type="number" step="0.01" min="0"':''} ${key==='Fecha'?'type="date"':''}></label>`;}).join('')}${Object.entries(row).filter(([key])=>!displayed.has(key)).map(([key,value])=>`<label>${esc(key)}<input value="${esc(detailDisplayValue(key,value))}" readonly></label>`).join('')}${editable?`<div class="form-actions span-all"><button class="primary">Guardar cambios</button>${canDelete?'<button class="secondary delete-ticket" type="button">Eliminar TK</button>':''}</div>`:''}</form>`;
  if(editable) {
    const form=$('#record-edit-form');
    for(const select of $$('select[data-ticket-catalog]',form)) {
      const catalog=select.dataset.ticketCatalog, current=select.dataset.current;
      const options=await ticketEditOptions(catalog);
      if(current&&!options.some(option=>String(option)===current))options.push(current);
      options.sort((a,b)=>String(a).localeCompare(String(b),'es',{sensitivity:'base'}));
      options.forEach(option=>select.add(new Option(option,option)));
      select.value=current;
      select.searchableSync?.();
    }
    const warehouseSelect = form.elements.Bodega;
    const locationSelect=form.elements.Ubicacion;
    let locationRequest=0;
    const updateLocations = async (preserveCurrent=false) => {
      const warehouseVal = warehouseSelect ? warehouseSelect.value : '';
      const requestId=++locationRequest;
      if (!locationSelect) return;
      locationSelect.replaceChildren(new Option(warehouseVal?'Selecciona una ubicación...':'Selecciona una bodega...',''));
      locationSelect.value=''; locationSelect.disabled=!warehouseVal; locationSelect.searchableSync?.();
      if (!warehouseVal) return;
      try {
        const locRows = await request('mostrarubicacion', { Bodega: warehouseVal });
        if(requestId!==locationRequest||warehouseSelect.value!==warehouseVal)return;
        const locations=[...new Set((locRows||[]).map(r=>String(r.Ubicacion||r.Valor||'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es',{sensitivity:'base'}));
        locations.forEach(value=>locationSelect.add(new Option(value,value)));
        if(preserveCurrent&&locations.includes(locationSelect.dataset.current))locationSelect.value=locationSelect.dataset.current;
        locationSelect.searchableSync?.();
      } catch { }
    };
    if (warehouseSelect) {
      warehouseSelect.addEventListener('change',()=>updateLocations(false));
      updateLocations(true);
    }
  }
  if(editable) $('#record-edit-form').addEventListener('submit',async event=>{event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget));data.TicketAnterior=row.Ticket;if(/\s/.test(data.Ticket||''))return toast('La TK no puede contener espacios.',true);data.TipoProceso=titleCaseProcess(data.TipoProceso);data.Usuario=currentUser?.NombreApellidos||currentUser?.Login||'';for(const k of ['Sacos','KilosNetos'])if(data[k]!==undefined)data[k]=Number(data[k]||0);try{await request('editarticket',data);toast('Datos del lote actualizados.');$('#record-dialog').close();if($('#page-reporte').classList.contains('hidden'))loadHome();else loadReport();}catch(error){toast(error.message,true);}});
  if(canDelete) $('.delete-ticket').addEventListener('click',async()=>{if(!confirm(`¿Eliminar la TK ${row.Ticket}? Solo se pueden eliminar TK con estado ACTIVO.`))return;try{await request('eliminarentrada',{Ticket:row.Ticket,Usuario:currentUser?.NombreApellidos||currentUser?.Login||''});toast('TK eliminada.');$('#record-dialog').close();if($('#page-reporte').classList.contains('hidden'))loadHome();else loadReport();}catch(error){toast(error.message,true);}});
}
async function openRecordDetails(row) {
  $('#record-title').textContent = row.Ticket != null ? `Ticket ${row.Ticket}` : 'Detalle del registro';
  $('#record-detail').innerHTML = '<div class="empty">Cargando detalles del ticket…</div>';
  $('#record-dialog').showModal();
  if (!row.Ticket) return paintRecordDetails(row);
  try {
    const results = await request('buscartk', {Ticket:row.Ticket});
    const exact = (results || []).find(item => String(item.Ticket || '').trim().toLocaleLowerCase() === String(row.Ticket).trim().toLocaleLowerCase());
    if (exact) {
      const details = {...row};
      for (const [key,value] of Object.entries(exact)) if (value !== undefined && value !== null && value !== '') details[key] = value;
      return paintRecordDetails(details);
    }
  } catch { /* Show the full set of fields returned in the report if detail lookup fails. */ }
  paintRecordDetails(row);
}
$('#record-close').addEventListener('click', () => $('#record-dialog').close());
$('#record-dialog').addEventListener('click', event => { if (event.target === $('#record-dialog')) $('#record-dialog').close(); });

function renderTable(container, rows, columns) {
  if (!rows?.length) { container.innerHTML = '<div class="empty">No hay registros para mostrar.</div>'; return; }
  const keys = columns || Object.keys(rows[0]);
  container.innerHTML = `<table><thead><tr>${keys.map(k => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${keys.map(k => `<td>${esc(row[k] instanceof Object ? JSON.stringify(row[k]) : row[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function renderReportTable(container, rows, pageNumber, paginationId, pageSetter) {
  if (!rows.length) {
    container.innerHTML = '<div class="empty">No hay registros para mostrar.</div>';
    $(`#${paginationId}`).innerHTML = '';
    return;
  }
  const pageCount = Math.ceil(rows.length / REPORT_PAGE_SIZE);
  const page = Math.max(0, Math.min(pageNumber, pageCount - 1));
  const start = page * REPORT_PAGE_SIZE;
  const pageRows = rows.slice(start, start + REPORT_PAGE_SIZE);
  container.innerHTML = `<table><thead><tr>${REPORT_COLUMNS.map(c => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${pageRows.map((row,index) => `<tr class="report-row" data-record-index="${index}" tabindex="0" aria-label="Ver detalles de ${esc(row.Ticket ?? 'registro')}">${REPORT_COLUMNS.map(column => `<td data-label="${esc(column.label)}">${esc(reportDisplayValue(reportColumnValue(row,column),column))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const pagination = $(`#${paginationId}`);
  pagination.innerHTML = `<span>Mostrando ${start + 1}–${start + pageRows.length} de ${rows.length}</span><div class="pagination-buttons"><button class="secondary" data-page-step="-1" ${page===0?'disabled':''}>← Anterior</button><b>Página ${page + 1} de ${pageCount}</b><button class="secondary" data-page-step="1" ${page===pageCount-1?'disabled':''}>Siguiente →</button></div>`;
  pagination.querySelectorAll('[data-page-step]').forEach(button => button.addEventListener('click', () => pageSetter(page + Number(button.dataset.pageStep))));
  container.querySelectorAll('.report-row').forEach(rowElement => {
    const show = () => openRecordDetails(pageRows[Number(rowElement.dataset.recordIndex)]);
    rowElement.addEventListener('dblclick', show);
    rowElement.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show(); } });
    if (matchMedia('(pointer: coarse)').matches) rowElement.addEventListener('click', show);
  });
}
function changeHomePage(nextPage) {
  homePage = nextPage;
  renderReportTable($('#home-table'), reportRows, homePage, 'home-pagination', changeHomePage);
}
async function loadHome() {
  try {
    reportRows = await request('reporte') || [];
    $('#stat-tickets').textContent = reportRows.length;
    $('#stat-process').textContent = reportRows.filter(r => /proceso|pendiente/i.test(`${r.Estado || ''} ${r.EstadoProduccion || ''}`)).length;
    $('#stat-date').textContent = new Date().toLocaleDateString('es-MX');
    homePage = 0;
    renderReportTable($('#home-table'), reportRows, homePage, 'home-pagination', changeHomePage);
  } catch (error) { $('#home-table').innerHTML = `<div class="empty">${esc(error.message)}. Revisa la conexión con la API.</div>`; }
}
async function fillCombo(select, field) {
  try {
    const rows = await request('cargarcombos', {Campo:field});
    for (const row of rows || []) {
      const value = row.Valor ?? row[field] ?? Object.values(row)[0];
      if (value == null) continue;
      const option = document.createElement('option'); option.value = value; option.textContent = value; select.append(option);
    }
  } catch { /* A manual value can still be entered in related fields. */ }
}
function titleCaseProcess(value) { return String(value ?? '').trim().toLocaleLowerCase('es').replace(/^\p{L}/u, c => c.toLocaleUpperCase('es')); }
function blankOption(label='Selecciona...') { return new Option(label,'',true,true); }
function sortOptions(select) {
  const first = select.options[0];
  const rest = [...select.options].slice(1).sort((a,b)=>a.text.localeCompare(b.text,'es',{sensitivity:'base'}));
  select.replaceChildren(first, ...rest);
}
async function loadEntryCombos() {
  $('#entry-form [name="Vendor"]').disabled = false;
  const form=$('#entry-form');
  const process = $('#entry-process');
  process.replaceChildren(blankOption());
  const role = currentUser?.Cargo || '';
  let processOptions = role === 'Almacen'
    ? ['Compra oro','Obtenido de Secado','Compra seco','Consolidación']
    : role === 'Produccion'
      ? ['Obtenido de Trilla','Obtenido de reproceso','Obtenido de mezcla']
      : ['Compra oro','Obtenido de Secado','Compra seco','Obtenido de Trilla','Obtenido de reproceso','Obtenido de mezcla','Consolidación'];
  try {
    const catalogProcesses = await request('cargarcombos', {Campo:'Proceso'});
    const values = (catalogProcesses || []).map(row => row.Valor ?? row.Proceso).filter(Boolean);
    processOptions = [...new Set([...processOptions, ...values])];
  } catch { }
  processOptions.map(titleCaseProcess).forEach(value => process.add(new Option(value, value)));
  sortOptions(process);
  for (const select of $$('select[data-catalog]')) {
    select.replaceChildren(blankOption());
    if (select.dataset.catalog === 'Propiedad') {
      ['Ofi','Tolling'].forEach(value=>select.add(new Option(value,value)));
    } else if (select.dataset.catalog === 'Vendor') {
      const vendors=await request('cargarcombos',{Campo:'Vendor'}).catch(()=>[]);
      vendors.map(row=>String(row.Valor??row.Vendor??Object.values(row)[0]??'')).filter(v=>v && v.toLocaleLowerCase('es')!=='ofi').sort((a,b)=>a.localeCompare(b,'es',{sensitivity:'base'})).forEach(v=>select.add(new Option(v,v)));
      select.add(new Option('Ofi','Ofi'));
    } else await fillCombo(select, select.dataset.catalog);
    sortOptions(select);
  }
  const warehouse = $('#entry-warehouse');
  warehouse.replaceChildren(blankOption());
  try { const rows = await request('mostrarbodega'); rows.forEach(row => { const value = row.Bodega || row.Valor || Object.values(row)[0]; if (value) warehouse.add(new Option(value, value)); }); } catch { }
  sortOptions(warehouse);
  for(const select of [process,...$$('select[data-catalog]'),warehouse]){
    select.value=''; select.searchableSync?.();
  }
  form.elements.Fecha.value='';
}
$('#entry-warehouse').addEventListener('change', async e => {
  const warehouseVal = e.target.value;
  const location=$('#entry-location');
  location.replaceChildren(blankOption(warehouseVal?'Selecciona una ubicación...':'Selecciona primero una bodega...'));
  location.value=''; location.disabled=!warehouseVal; location.searchableSync?.();
  if (!warehouseVal) return;
  try {
    const locRows = await request('mostrarubicacion', { Bodega: warehouseVal });
    if($('#entry-warehouse').value!==warehouseVal)return;
    const locations=[...new Set((locRows||[]).map(r=>String(r.Ubicacion||r.Valor||'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es',{sensitivity:'base'}));
    locations.forEach(value=>location.add(new Option(value,value)));
    location.searchableSync?.();
  } catch { }
});
$('#entry-form').addEventListener('reset',()=>setTimeout(()=>{
  const location=$('#entry-location');
  location.replaceChildren(blankOption('Selecciona primero una bodega...'));
  location.disabled=true; location.searchableSync?.();
},0));
$('#entry-form [name="Propiedad"]').addEventListener('change', e=>{
  const vendor=$('#entry-form [name="Vendor"]');
  if(e.target.value==='Ofi'){vendor.value='Ofi';vendor.disabled=true;}
  else {vendor.disabled=false;if(vendor.value==='Ofi')vendor.value='';}
  vendor.searchableSync?.();
});
$('#entry-form [name="Ticket"]').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\s/g,'');});
$('#entry-form').addEventListener('submit', async e => {
  e.preventDefault();
  const perms = getUserPermissions();
  if (!perms.canEntry) return toast('Tu perfil es de solo lectura y no tiene permiso para guardar entradas.', true);
  const form = e.currentTarget; const data = Object.fromEntries(new FormData(form));
  const property=form.elements.Propiedad.value;
  if(!['Ofi','Tolling'].includes(property))return toast('Propiedad debe ser Ofi o Tolling.',true);
  if(property==='Ofi')data.Vendor='Ofi';
  if(!data.Ticket||/\s/.test(data.Ticket))return toast('La TK es obligatoria y no puede contener espacios.',true);
  data.TipoProceso=titleCaseProcess(data.TipoProceso);
  data.Usuario = currentUser?.Login || '';
  for (const k of ['Sacos','KilosNetos']) data[k] = Number(data[k] || 0);
  try { await request('insertarticket', data); toast('Entrada guardada correctamente.'); form.reset(); }
  catch (error) { toast(error.message, true); }
});
$('#search-ticket').addEventListener('submit', async e => {
  e.preventDefault(); const ticket = new FormData(e.currentTarget).get('Ticket');
  const searchForm=e.currentTarget;
  const explicitSelection = selectedSalidaTicket;
  selectedSalidaTicket = '';
  $('#ticket-result').innerHTML = '<article class="panel"><div class="empty">Buscando ticket…</div></article>';
  $('#production-form').classList.add('hidden');
  try {
    const result = await request('buscarticketproduccion', {Ticket:ticket});
    const candidates = result?.registros || [];
    if (candidates.length > 1 && explicitSelection !== String(ticket)) {
      $('#ticket-result').innerHTML = `<article class="panel"><h2>Selecciona la TK correcta</h2><p class="muted">Se encontraron ${candidates.length} coincidencias. Elige una para consultar su saldo.</p><div class="ticket-matches">${candidates.map((item,index)=>`<button type="button" class="secondary ticket-match" data-ticket-index="${index}">${esc(item.Ticket)}${String(item.Ticket).trim().toLocaleLowerCase('es')===String(ticket).trim().toLocaleLowerCase('es')?' · coincidencia exacta':''}</button>`).join('')}</div></article>`;
      $$('.ticket-match',$('#ticket-result')).forEach(button=>button.addEventListener('click',()=>{selectedSalidaTicket=String(candidates[Number(button.dataset.ticketIndex)].Ticket);searchForm.elements.Ticket.value=selectedSalidaTicket;searchForm.requestSubmit();}));
      $('#production-form').classList.add('hidden'); return;
    }
    selectedSalidaTicket = '';
    ticketSummary = result?.resumen || result?.registros?.[0] || null;
    const isAdmin = currentUser?.Cargo === 'Admin';
    if (!ticketSummary || (!isAdmin && /completado/i.test(ticketSummary.EstadoProduccion || ''))) { $('#ticket-result').innerHTML = '<article class="panel"><div class="empty">No se encontró un ticket disponible para salida.</div></article>'; return; }
    const kilosPendientes=Number(ticketSummary.KilosPendientes)||0;
    const detail = (result.detalle || []).filter(item=>String(item.Ticket).trim()===String(ticketSummary.Ticket).trim());
    salidaDetail = detail;
    const sacosEntrada=Number(ticketSummary.SacosEntrada ?? ticketSummary.Sacos ?? 0);
    const sacosPendientes=Math.max(0,sacosEntrada-detail.reduce((sum,item)=>sum+(Number(item.SacosSometidos)||0),0));
    const fields = [['Ticket',ticketSummary.Ticket],['Estado',ticketSummary.EstadoProduccion || ticketSummary.Estado],['Material',ticketSummary.Material],['Stock de entrada',`${sacosEntrada} sacos / ${ticketSummary.KilosEntrada ?? ticketSummary.KilosNetos ?? 0} kg`],['Sacos pendientes',sacosPendientes],['Kilos pendientes',ticketSummary.KilosPendientes],['Proceso de entrada',ticketSummary.TipoProceso],['Referencia',ticketSummary.Referencia]];
    const history = detail.length ? `<h2 style="margin-top:20px">Historial de salidas</h2><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Proceso</th><th>Sacos</th><th>Kilos</th><th>Observación</th>${isAdmin?'<th>Acciones</th>':''}</tr></thead><tbody>${detail.map(x=>`<tr><td>${esc(formatDateValue(x.FechaProd))}</td><td>${esc(x.TipoProc)}</td><td>${esc(x.SacosSometidos)}</td><td>${esc(x.KilosSometidos)}</td><td>${esc(x.Observacion)}</td>${isAdmin?`<td><button class="text-button edit-partition" data-id="${esc(x.IdProduccion)}">Editar</button> <button class="text-button delete-partition" data-id="${esc(x.IdProduccion)}">Eliminar</button></td>`:''}</tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin-top:16px">Sin salidas registradas.</p>';
    $('#ticket-result').innerHTML = `<article class="panel"><div class="panel-heading"><div><h2>Inventario de entrada · Ticket ${esc(ticketSummary.Ticket)}</h2><p class="muted">Datos de origen y saldo disponible</p></div></div><div class="ticket-summary">${fields.map(([k,v])=>`<div><small>${esc(k)}</small><b>${esc(v ?? '—')}</b></div>`).join('')}</div>${history}</article>`;
    if (isAdmin) $$('.delete-partition', $('#ticket-result')).forEach(button => button.addEventListener('click', deletePartition));
    if (isAdmin) $$('.edit-partition', $('#ticket-result')).forEach(button => button.addEventListener('click', () => {
      const movement=detail.find(item=>String(item.IdProduccion)===button.dataset.id); if(!movement)return;
      const form=$('#production-edit-form'); form.elements.IdProduccion.value=movement.IdProduccion;
      form.elements.FechaProd.value=String(movement.FechaProd||'').slice(0,10);
      form.elements.TipoProc.value=movement.TipoProc||''; form.elements.KilosSometidos.value=movement.KilosSometidos??'';
      form.elements.SacosSometidos.value=movement.SacosSometidos??''; form.elements.Observacion.value=movement.Observacion||'';
      $('#production-edit-dialog').showModal();
    }));
    const canInsert = kilosPendientes > 0;
    if (canInsert) {
      $('#production-form').classList.remove('hidden');
      const form = $('#production-form'); form.reset();
      form.elements.Ticket.value = ticketSummary.Ticket;
      form.elements.SacosSometidos.max = sacosPendientes;
      form.elements.SacosSometidos.value = sacosPendientes;
      form.elements.SacosSometidos.readOnly = false;
      form.elements.KilosSometidos.max = ticketSummary.KilosPendientes;
      const role = currentUser?.Cargo || '';
      const rolePermissions=roleDefinitions.find(item=>item.Cargo===role)?.Permisos;
      const canDispatch=rolePermissions?.Despacho===true;
      const processes = [...(role==='Embarque'?[]:['Devolucion','Ingreso a Trillo','Ingreso a Mezcla','Ingreso a Reproceso','Consolidación']),...(canDispatch?['Despacho']:[])];
      const process = $('#exit-process'); process.replaceChildren(new Option('Selecciona...', ''));
      processes.forEach(value => process.add(new Option(value, value)));
      $('#ticket-result').scrollIntoView({behavior:'smooth', block:'start'});
    }
  } catch (error) { $('#ticket-result').innerHTML = `<article class="panel"><div class="empty">${esc(error.message)}</div></article>`; }
});
$('#exit-mode').addEventListener('change', e => {
  const total = e.target.value === 'Total';
  const sacks = $('#production-form').elements.SacosSometidos;
  const kilos = $('#production-form').elements.KilosSometidos;
  sacks.readOnly = total; kilos.readOnly = total;
  const sacosEntrada=Number(ticketSummary?.SacosEntrada ?? ticketSummary?.Sacos ?? 0);
  const sacosPendientes=Math.max(0,sacosEntrada-salidaDetail.reduce((sum,item)=>sum+(Number(item.SacosSometidos)||0),0));
  sacks.max = sacosPendientes;
  sacks.value = sacosPendientes;
  sacks.readOnly = total;
  kilos.value = total ? Number(ticketSummary?.KilosPendientes || 0) : '';
});
$('#exit-process').addEventListener('change', e => {
  const isDispatch = e.target.value.trim().toLocaleLowerCase('es') === 'despacho';
  $('#exit-ico-label').classList.toggle('hidden', !isDispatch);
  if (!isDispatch) $('#production-form').elements.ICO.value = '';
});
async function deletePartition(e) {
  const id = Number(e.currentTarget.dataset.id);
  if (!id || !confirm(`¿Eliminar la partición #${id}?`)) return;
  try {
    await request('eliminarparticionprod', {IdProd:id, Usuario:currentUser?.NombreApellidos || currentUser?.Login || ''});
    toast('Salida eliminada.'); $('#search-ticket').requestSubmit();
  } catch (error) { toast(error.message, true); }
}
$('#production-edit-close').addEventListener('click',()=>$('#production-edit-dialog').close());
$('#production-edit-cancel').addEventListener('click',()=>$('#production-edit-dialog').close());
$('#production-edit-form').addEventListener('submit',async event=>{
  event.preventDefault(); const data=Object.fromEntries(new FormData(event.currentTarget));
  data.IdProduccion=Number(data.IdProduccion); data.KilosSometidos=Number(data.KilosSometidos); data.SacosSometidos=Number(data.SacosSometidos);
  const old=salidaDetail.find(item=>Number(item.IdProduccion)===data.IdProduccion);
  const sacosEntrada=Number(ticketSummary?.SacosEntrada ?? ticketSummary?.Sacos ?? 0);
  const sacosPendientes=Math.max(0,sacosEntrada-salidaDetail.reduce((sum,item)=>sum+(Number(item.SacosSometidos)||0),0));
  const kilosEditables=Number(ticketSummary?.KilosPendientes||0)+(Number(old?.KilosSometidos)||0);
  const sacosEditables=sacosPendientes+(Number(old?.SacosSometidos)||0);
  if(data.SacosSometidos<0||data.SacosSometidos>sacosEditables||data.KilosSometidos<=0||data.KilosSometidos>kilosEditables)return toast('Las cantidades editadas no pueden superar el saldo disponible del ticket.',true);
  data.Usuario=currentUser?.NombreApellidos||currentUser?.Login||'';
  try{await request('editarproduccion',data);$('#production-edit-dialog').close();toast('Salida actualizada.');$('#search-ticket').requestSubmit();}
  catch(error){toast(error.message,true);}
});
$('#production-form').addEventListener('submit', async e => {
  e.preventDefault();
  const perms = getUserPermissions();
  if (!perms.canSalida) return toast('Tu perfil es de solo lectura y no tiene permiso para registrar salidas.', true);
  const data = Object.fromEntries(new FormData(e.currentTarget));
  for (const k of ['KilosSometidos','SacosSometidos']) data[k] = Number(data[k] || 0); data.Usuario = currentUser?.NombreApellidos || currentUser?.Login || ''; data.Login=currentUser?.Login||'';
  if(data.TipoProc.trim().toLocaleLowerCase('es')==='despacho' && !perms.canDispatch) return toast('Tu cargo no tiene permiso para realizar salidas de tipo Despacho.',true);
  const sacosEntrada=Number(ticketSummary?.SacosEntrada ?? ticketSummary?.Sacos ?? 0);
  const sacosPendientes=Math.max(0,sacosEntrada-salidaDetail.reduce((sum,item)=>sum+(Number(item.SacosSometidos)||0),0));
  if (data.SacosSometidos < 0 || data.SacosSometidos > sacosPendientes || data.KilosSometidos <= 0 || data.KilosSometidos > Number(ticketSummary?.KilosPendientes)) return toast('Los sacos no pueden ser negativos ni superar el saldo pendiente; los kilos deben ser mayores que cero y no superar su saldo pendiente.', true);
  try { await request('insertarproduccion', data); toast('Salida registrada correctamente.'); $('#search-ticket').requestSubmit(); }
  catch (error) { toast(error.message, true); }
});
async function loadReport() {
  const root = $('#report-table'); root.innerHTML = '<div class="empty">Cargando reporte…</div>';
  try {
    reportRows = await request('reporte') || [];
    const processSelect = $('#report-process');
    processSelect.replaceChildren(new Option('Todos', ''));
    [...new Set(reportRows.map(row => reportColumnValue(row, REPORT_COLUMNS[1])).filter(Boolean).map(String))].sort((a,b) => a.localeCompare(b,'es')).forEach(value => processSelect.add(new Option(value,value)));
    for (const [id,keys,empty] of [['report-material',['Material'],'Todos'],['report-quality',['QualityGrade','Quality','GradoCalidad'],'Todos'],['report-certification',['Certificacion','Certificación'],'Todas'],['report-warehouse',['Bodega'],'Todas']]) {
      const select=$(`#${id}`); select.replaceChildren(new Option(empty,''));
      const values=[...new Set(reportRows.map(row=>row[keys.find(key=>row[key]!=null)]).filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b,'es'));
      values.forEach(value=>select.add(new Option(value,value)));
    }
    applyReportFilters();
  }
  catch (error) { root.innerHTML = `<div class="empty">${esc(error.message)}</div>`; }
}
function applyReportFilters() {
  const query = $('#report-search').value.trim().toLocaleLowerCase('es');
  const process = $('#report-process').value;
  const from = $('#report-date-from').value;
  const to = $('#report-date-to').value;
  const dimensions=[['report-material',['Material']],['report-quality',['QualityGrade','Quality','GradoCalidad']],['report-certification',['Certificacion','Certificación']],['report-warehouse',['Bodega']]].map(([id,keys])=>[$(`#${id}`).value,keys]);
  reportFilteredRows = reportRows.filter(row => {
    const matchesQuery = !query || Object.values(row).some(value => String(value ?? '').toLocaleLowerCase('es').includes(query));
    const rowProcess = String(reportColumnValue(row, REPORT_COLUMNS[1]) ?? '');
    const dateValue = reportColumnValue(row, REPORT_COLUMNS[2]);
    const dateKey = String(dateValue ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || '';
    const matchesDimensions=dimensions.every(([selected,keys])=>!selected||String(row[keys.find(key=>row[key]!=null)]??'')===selected);
    return matchesQuery && matchesDimensions && (!process || rowProcess === process) && (!from || (dateKey && dateKey >= from)) && (!to || (dateKey && dateKey <= to));
  });
  reportPage = 0;
  $('#report-filter-count').textContent = `${reportFilteredRows.length} de ${reportRows.length} registros`;
  const balancesByTicket=new Map();
  for(const row of reportFilteredRows){const ticket=String(row.Ticket??'');if(!ticket||balancesByTicket.has(ticket))continue;const remaining=row.KilosPendientes??row.SaldoKilos??row.SaldoRestante;const calculated=Number(row.KilosNetos??0)-Number(row.KilosSometidos??0);balancesByTicket.set(ticket,Math.max(0,Number(remaining??calculated)||0));}
  const kg=[...balancesByTicket.values()].reduce((sum,value)=>sum+value,0);
  $('#report-total-kg').textContent=kg.toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
  $('#report-total-tickets').textContent=new Set(reportFilteredRows.map(row=>String(row.Ticket??'')).filter(Boolean)).size.toLocaleString('es-MX');
  renderReportTable($('#report-table'), reportFilteredRows, reportPage, 'report-pagination', changeReportPage);
}
['report-search','report-process','report-material','report-quality','report-certification','report-warehouse','report-date-from','report-date-to'].forEach(id => $(`#${id}`).addEventListener(id === 'report-search' ? 'input' : 'change', applyReportFilters));
$('#clear-report-filters').addEventListener('click', () => { for(const id of ['report-search','report-process','report-material','report-quality','report-certification','report-warehouse','report-date-from','report-date-to']) $(`#${id}`).value=''; applyReportFilters(); });
function changeReportPage(nextPage) {
  reportPage = nextPage;
  renderReportTable($('#report-table'), reportFilteredRows, reportPage, 'report-pagination', changeReportPage);
}
const exportReportDialog = $('#export-report-dialog');
$('#export-report').innerHTML = '<span aria-hidden="true">↓</span> Descargar Excel';
$('#export-report').addEventListener('click', () => exportReportDialog.showModal());
$('#export-report-cancel').addEventListener('click', () => exportReportDialog.close());
exportReportDialog.querySelectorAll('[data-export-type]').forEach(button => button.addEventListener('click', async () => {
  const type = button.dataset.exportType;
  exportReportDialog.close();
  try {
    await withLoading('Generando archivo Excel…', async () => {
      const params = new URLSearchParams({ tipo: type });
      const response = await fetch(getApiUrl(`reporte/excel?${params.toString()}`), {
        headers: defaultApiHeaders
      });
      if (!response.ok) { const problem = await response.json().catch(() => ({})); throw new Error(problem.message || `Error HTTP ${response.status}`); }
      const blob = await response.blob(); const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `${type === 'inventario' ? 'inventario-actual' : type === 'ubicacion' ? 'reporte-lotes-por-ubicacion' : 'reporte-produccion'}-${dateToday()}.xlsx`; a.click(); URL.revokeObjectURL(a.href);
    });
  } catch (error) { toast(error.message, true); }
}));
function paintCatalog() {
  const field = $('#catalog-select').value, root = $('#catalog-table');
  const search = $('#catalog-search').value.trim().toLocaleLowerCase('es');
  const visible = catalogRows.filter(row => `${row.Valor} ${row.Detalle || ''}`.toLocaleLowerCase('es').includes(search)).sort((a,b)=>String(a.Valor).localeCompare(String(b.Valor),'es',{sensitivity:'base'}));
  $('#catalog-count').textContent = `${visible.length} ${visible.length === 1 ? 'registro' : 'registros'}`;
  if (!visible.length) { root.innerHTML = '<div class="empty">No hay valores para mostrar.</div>'; return; }
  const actions = currentUser?.Cargo === 'Admin';
  root.innerHTML = `<table><thead><tr><th>Valor</th>${field === 'Ubicacion' ? '<th>Bodega</th>' : ''}<th>ID</th>${actions?'<th>Acciones</th>':''}</tr></thead><tbody>${visible.map((r,i)=>`<tr><td>${esc(r.Valor)}</td>${field==='Ubicacion'?`<td>${esc(r.Detalle || '')}</td>`:''}<td>${esc(r.IdValor ?? '')}</td>${actions?`<td class="table-actions"><button class="text-button edit-catalog" data-index="${i}">Editar</button><button class="text-button delete-catalog" data-id="${esc(r.IdValor)}">Eliminar</button></td>`:''}</tr>`).join('')}</tbody></table>`;
  $$('.edit-catalog', root).forEach(button => button.addEventListener('click', () => {
    const row = visible[Number(button.dataset.index)];
    editingCatalogId = row.IdValor;
    $('#catalog-value').value = row.Valor;
    $('#catalog-value-label').firstChild.textContent = 'Editar valor';
    $('#catalog-save').textContent = 'Actualizar';
    $('#catalog-save').classList.remove('hidden');
    $('#catalog-cancel').classList.remove('hidden');
    if (field === 'Ubicacion' && row.IdBodega) {
      $('#location-warehouse').value = row.IdBodega; $('#location-warehouse').searchableSync?.();
    }
    $('#catalog-value').focus();
  }));
  $$('.delete-catalog', root).forEach(button => button.addEventListener('click', async () => {
    const id = Number(button.dataset.id);
    if (!confirm('¿Eliminar este valor del catálogo?')) return;
    try {
      if (field === 'Ubicacion') {
        await request('eliminarubicacion', {IdUbicacion: id});
      } else if (field === 'Bodega') {
        await request('eliminarbodega', {IdBodega: id});
      } else {
        await request('eliminarcatalogo', {IdValor: id, Usuario: currentUser?.NombreApellidos || currentUser?.Login || ''});
      }
      toast('Valor eliminado.');
      await loadCatalog();
    }
    catch(error) { toast(error.message, true); }
  }));
}
function cancelCatalogEdit() {
  editingCatalogId = null;
  $('#catalog-form').reset();
  $('#catalog-value-label').firstChild.textContent = 'Nuevo valor';
  $('#catalog-save').textContent = 'Agregar';
  $('#catalog-save').classList.remove('hidden');
  $('#catalog-cancel').classList.add('hidden');
}
async function loadCatalog() {
  const field = $('#catalog-select').value, root = $('#catalog-table');
  $('#catalog-title').textContent = field === 'Quality' ? 'Administrar calidad' : `Administrar ${field}`;
  $('#catalog-description').textContent = field === 'Ubicacion' ? 'Agrega, edita, filtra o elimina ubicaciones vinculadas a una bodega.' : field === 'Bodega' ? 'Agrega, edita, filtra o elimina bodegas.' : 'Agrega, edita, filtra o elimina valores del catálogo.';
  $('#location-warehouse-wrap').classList.toggle('hidden', field !== 'Ubicacion');
  $('#catalog-table').innerHTML = '<div class="empty">Cargando catálogo…</div>';
  try {
    if (field === 'Ubicacion') {
      const selectedId = $('#location-warehouse').value;
      const bodegas = await request('mostrarbodega') || [];
      const select = $('#location-warehouse');
      select.replaceChildren(new Option('Selecciona una bodega...', ''));
      bodegas.forEach(row => select.add(new Option(row.Bodega || row.Valor, row.IdBodega || row.Id)));
    if (selectedId) select.value = selectedId;
    select.searchableSync?.();
      if (!select.value) { catalogRows = []; paintCatalog(); return; }
      const rows = await request('mostrarubicacion', {IdBodega:Number(select.value)}) || [];
      const warehouseName = select.selectedOptions[0]?.textContent || '';
      catalogRows = rows.map(row => ({
        IdValor: row.IdUbicacion ?? row.IdValor ?? row.Id,
        Valor: row.Ubicacion ?? row.Valor ?? Object.values(row)[0],
        Detalle: warehouseName,
        IdBodega: Number(select.value)
      }));
    } else if (field === 'Bodega') {
      const rows = await request('mostrarbodega') || [];
      catalogRows = rows.map(row => ({IdValor:row.IdBodega ?? row.Id, Valor:row.Bodega ?? row.Valor ?? Object.values(row)[0]}));
    } else {
      const rows = await request('cargarcombos', {Campo:field}) || [];
      catalogRows = rows.map(row => ({IdValor:row.IdValor ?? row.Id, Valor:row.Valor ?? row[field] ?? Object.values(row)[0]}));
    }
    paintCatalog();
  } catch (error) { root.innerHTML = `<div class="empty">${esc(error.message)}</div>`; }
}
$('#catalog-select').addEventListener('change', () => { cancelCatalogEdit(); loadCatalog(); });
$('#location-warehouse').addEventListener('change', loadCatalog);
$('#catalog-search').addEventListener('input', paintCatalog);
$('#catalog-refresh').addEventListener('click', loadCatalog);
$('#catalog-cancel').addEventListener('click', cancelCatalogEdit);
$('#catalog-form').addEventListener('submit', async e => {
  e.preventDefault(); const form = e.currentTarget; const Valor = $('#catalog-value').value.trim(); const Campo = $('#catalog-select').value;
  try {
    if (Campo === 'Ubicacion') {
      const IdBodega = Number($('#location-warehouse').value);
      if (!IdBodega) throw new Error('Selecciona una bodega para esta ubicación.');
      if (editingCatalogId != null) {
        await request('editarubicacion', {IdUbicacion: Number(editingCatalogId), Ubicacion: Valor, IdBodega});
      } else {
        await request('insertarubicacion', {IdBodega, Ubicacion: Valor});
      }
    } else if (Campo === 'Bodega') {
      if (editingCatalogId != null) {
        await request('editarbodega', {IdBodega: Number(editingCatalogId), Bodega: Valor});
      } else {
        await request('insertarbodega', {Bodega: Valor});
      }
    } else if (editingCatalogId != null) {
      await request('editarcatalogo', {Campo, Valor, IdValor: Number(editingCatalogId)});
    } else {
      await request('insertarcatalogo', {Campo, Valor});
    }
    toast(editingCatalogId != null ? 'Valor actualizado.' : 'Valor agregado.'); cancelCatalogEdit(); await loadCatalog();
  } catch(error) { toast(error.message, true); }
});
async function loadUsers() {
  const root = $('#users-table'); root.innerHTML = '<div class="empty">Cargando usuarios…</div>';
  try {
    const users = await request('mostrarusuarios') || [];
    $('#users-count').textContent = `${users.length} usuarios`;
    root.innerHTML = users.length ? `<table><thead><tr><th>Nombre</th><th>Usuario</th><th>Correo</th><th>Cargo</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${users.map((u,i)=>`<tr><td>${esc(u.NombreApellidos)}</td><td>${esc(u.Login)}</td><td>${esc(u.Correo)}</td><td>${esc(u.Cargo)}</td><td>${esc(u.Estado)}</td><td class="table-actions"><button class="text-button user-edit" data-index="${i}">Editar</button><button class="text-button user-password" data-index="${i}">Cambiar contraseña</button><button class="text-button user-delete" data-index="${i}">Eliminar</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">No hay usuarios registrados.</div>';
    $$('.user-edit',root).forEach(button => button.addEventListener('click', () => {
      const user=users[Number(button.dataset.index)], form=$('#user-form'); editingUserId=user.IdUser;
      for (const key of ['NombreApellidos','Login','Correo','Cargo','Estado']) form.elements[key].value=user[key] ?? '';
      form.elements.Cargo.searchableSync?.();
      form.elements.Pass.value=''; form.elements.Pass.required=false;
      $('#user-form-title').textContent='Editar usuario'; $('#user-save').textContent='Guardar cambios'; $('#user-password-label').classList.add('hidden'); $('#user-cancel').classList.remove('hidden'); form.scrollIntoView({behavior:'smooth',block:'start'});
    }));
    $$('.user-password',root).forEach(button => button.addEventListener('click', () => { const user=users[Number(button.dataset.index)], form=$('#password-form'); form.elements.IdUser.value=user.IdUser; form.elements.Pass.value=''; $('#password-dialog').showModal(); }));
    $$('.user-delete',root).forEach(button => button.addEventListener('click', async () => {
      const user=users[Number(button.dataset.index)];
      if (String(user.IdUser)===String(currentUser?.IdUser) || user.Login===currentUser?.Login) return toast('No puedes eliminar la cuenta que está en uso.',true);
      if (!confirm(`¿Eliminar el usuario ${user.Login}? Esta acción no se puede deshacer.`)) return;
      try { await request('eliminarusuario',{IdUser:user.IdUser}); toast('Usuario eliminado.'); await loadUsers(); } catch(error) { toast(error.message,true); }
    }));
  }
  catch (error) { root.innerHTML = `<div class="empty">${esc(error.message)}</div>`; }
}
async function loadRoles(){
  try{roleDefinitions=await request('cargos')||[];const select=$('#user-form').elements.Cargo;const selected=select.value;const names=[...new Set(roleDefinitions.map(item=>item.Cargo))];select.innerHTML='<option value="">Selecciona...</option>'+names.map(name=>`<option>${esc(name)}</option>`).join('');select.value=selected;select.searchableSync?.();$('#roles-list').innerHTML=roleDefinitions.length?`<table><thead><tr><th>Cargo</th><th>Entradas</th><th>Salidas</th><th>Despacho</th><th>Reportes</th><th>Configuración</th><th></th></tr></thead><tbody>${roleDefinitions.map((item,i)=>`<tr><td>${esc(item.Cargo)}${item.Configurado?'':' · predeterminado'}</td>${['Entrada','Salida','Despacho','Reporte','Configuracion'].map(key=>`<td>${item.Permisos?.[key]?'Sí':'No'}</td>`).join('')}<td><button type="button" class="text-button role-edit" data-index="${i}">Editar permisos</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty">Aún no hay cargos configurados.</div>';$$('.role-edit',$('#roles-list')).forEach(button=>button.addEventListener('click',()=>{const item=roleDefinitions[Number(button.dataset.index)],form=$('#role-form');form.elements.Cargo.value=item.Cargo;form.elements.Cargo.readOnly=true;form.elements.Cargo.searchableSync?.();for(const key of ['Entrada','Salida','Despacho','Reporte','Configuracion'])form.elements[key].checked=!!item.Permisos?.[key];form.querySelector('button[type="submit"]').textContent='Guardar permisos';form.scrollIntoView({behavior:'smooth',block:'center'});}));}catch(error){$('#roles-list').innerHTML=`<div class="empty">${esc(error.message)}</div>`;}
}
$('#role-form').addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const Cargo=form.elements.Cargo.value.trim();const Permisos=Object.fromEntries(['Entrada','Salida','Despacho','Reporte','Configuracion'].map(key=>[key,form.elements[key].checked]));try{await request('cargos',{Cargo,Permisos});form.reset();form.elements.Cargo.readOnly=false;form.elements.Cargo.searchableSync?.();form.querySelector('button[type="submit"]').textContent='Guardar cargo';await loadRoles();toast('Cargo y permisos guardados.');}catch(error){toast(error.message,true);}});
$('#user-form').addEventListener('submit', async e => {
  e.preventDefault(); const form = e.currentTarget; const data = Object.fromEntries(new FormData(form));
  try { if (editingUserId != null) { data.IdUser=editingUserId; if (data.Pass) data.Pass=encryptPassword(data.Pass); else delete data.Pass; await request('editarusuario',data); toast('Usuario actualizado.'); cancelUserEdit(); } else { data.Pass=encryptPassword(data.Pass); await request('insertarusuario',data); toast('Usuario creado.'); form.reset(); } await loadUsers(); }
  catch(error) { toast(error.message, true); }
});
function cancelUserEdit() { editingUserId=null; const form=$('#user-form'); form.reset(); form.elements.Pass.required=true; $('#user-form-title').textContent='Nuevo usuario'; $('#user-save').textContent='Crear usuario'; $('#user-password-label').classList.remove('hidden'); $('#user-cancel').classList.add('hidden'); }
$('#user-cancel').addEventListener('click',cancelUserEdit);
$('#password-close').addEventListener('click',()=>$('#password-dialog').close());
$('#password-cancel').addEventListener('click',()=>$('#password-dialog').close());
$('#password-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,data=Object.fromEntries(new FormData(form));data.Pass=encryptPassword(data.Pass);try{await request('cambiarcontrasenausuario',data);$('#password-dialog').close();form.reset();toast('Contraseña actualizada.');}catch(error){toast(error.message,true);}});
$('#users-refresh').addEventListener('click', loadUsers);

function displayImportPreview(rows) {
  const root=$('#import-preview');
  if (!rows.length) { root.innerHTML='<p class="muted">No hay filas para mostrar.</p>'; return; }
  const columns=Object.keys(rows[0].data || {});
  const shown=rows.slice(0,20);
  const validCount=rows.filter(row=>!row.errors?.length).length;
  const invalidCount=rows.length-validCount;
  const counts=['nuevo','modificado','sin cambios'].map(state=>`${rows.filter(row=>row.estadoImportacion===state).length} ${state}`).join(' · ');
  root.innerHTML=`<p class="muted">${rows.length} filas encontradas · ${validCount} válidas · ${counts}${rows.length>20?' · se muestran las primeras 20':''}</p>${invalidCount?`<p class="import-error">${invalidCount} fila(s) inválida(s) se omitirán; puedes importar las filas válidas.</p>`:''}<div class="table-wrap import-table"><table><thead><tr><th>Fila Excel</th><th>Tipo</th>${columns.map(key=>`<th>${esc(key)}</th>`).join('')}<th>Estado</th><th>Validación</th></tr></thead><tbody>${shown.map(row=>`<tr><td>${row.row}</td><td>${row.tipo==='salida'?'Salida':'Entrada'}</td>${columns.map(key=>`<td>${esc(row.data[key])}</td>`).join('')}<td>${esc(row.estadoImportacion||'movimiento')}</td><td>${row.errors?.length?`<span class="import-error">${esc(row.errors.join(' '))}</span>`:'Correcta'}</td></tr>`).join('')}</tbody></table></div>`;
}
$('#import-file').addEventListener('change',()=>{importPreviewRows=[];$('#import-preview').innerHTML='';$('#import-commit').classList.add('hidden');});
$('#import-preview-button').addEventListener('click',async()=>{
  const file=$('#import-file').files[0]; if(!file)return toast('Selecciona un archivo Excel.',true);
  if(file.size>5*1024*1024)return toast('El archivo no debe superar 5 MB.',true);
  try {
    await withLoading('Leyendo archivo Excel…', async () => {
      const bytes=new Uint8Array(await file.arrayBuffer()); let binary='';
      for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,offset+0x8000));
      const result=await request('importar-excel/preview',{archivo:btoa(binary)});
      importPreviewRows=result.rows||[]; displayImportPreview(importPreviewRows);
      const validCount=importPreviewRows.filter(row=>!row.errors?.length).length;
      $('#import-commit').classList.toggle('hidden',validCount===0);
      $('#import-commit').textContent=validCount?`Importar ${validCount} filas válidas`:'Importar registros';
      if(validCount<importPreviewRows.length)toast(`${importPreviewRows.length-validCount} fila(s) se omitirán; puedes importar las válidas.`,true);
    });
  } catch(error){$('#import-preview').innerHTML=`<p class="import-error">${esc(error.message)}</p>`;$('#import-commit').classList.add('hidden');toast(error.message,true);}
});
$('#import-commit').addEventListener('click',async()=>{
  const perms = getUserPermissions();
  if (!perms.canImport) return toast('Tu perfil no tiene permiso para importar datos.', true);
  const valid=importPreviewRows.filter(row=>!row.errors?.length);
  if(!valid.length)return toast('No hay filas válidas para importar.',true);
  const invalidCount=importPreviewRows.length-valid.length;
  const borrarExistentes=await confirmAction(`¿Quieres borrar las entradas y salidas actuales antes de importar? Primero se descargará un respaldo Excel. Las listas y los catálogos se conservarán.${invalidCount?` Se omitirán ${invalidCount} filas inválidas.`:''}`, 'Revisar importación');
  const button=$('#import-commit');button.disabled=true;
  try{
    if(borrarExistentes){
      button.textContent='Descargando respaldo…';
      const backupName=await downloadOperationalBackup();
      if(!await confirmAction(`Se descargó ${backupName}. ¿Borrar las entradas y salidas actuales y continuar con la importación?`, 'Confirmar reemplazo'))return;
    }else if(!await confirmAction(`Se conservarán las entradas y salidas actuales. ¿Importar ${valid.length} filas válidas${invalidCount?` y omitir ${invalidCount} inválidas`:''}?`, 'Confirmar importación'))return;
    // Ordenar para que TODAS las entradas se envíen en los primeros lotes
    // garantizando que existan en la BD antes de que cualquier salida intente procesarse.
    const orderedValid = [...valid].sort((a, b) =>
      a.tipo === b.tipo ? a.row - b.row : (a.tipo === "entrada" ? -1 : 1)
    );

    const BATCH_SIZE = 30;
    const totalBatches = Math.ceil(orderedValid.length / BATCH_SIZE);
    let totalInsertados = 0;
    let totalErrores = 0;
    let totalEliminados = 0;
    const allDetalle = [];
    const allAdvertencias = [];

    for (let i = 0; i < orderedValid.length; i += BATCH_SIZE) {
      const batchRows = orderedValid.slice(i, i + BATCH_SIZE);
      const batchNum = Math.floor(i / BATCH_SIZE) + 1;
      const isFirst = (i === 0);
      const percent = Math.round((i / orderedValid.length) * 100);

      button.textContent = totalBatches > 1
        ? `Importando lote ${batchNum}/${totalBatches} (${percent}%)…`
        : 'Importando…';

      const result = await request('importar-excel', {
        tipo: 'mixto',
        rows: batchRows.map(row => ({ tipo: row.tipo, data: row.data, row: row.row })),
        usuario: currentUser?.NombreApellidos || currentUser?.Login || '',
        borrarExistentes: isFirst ? borrarExistentes : false
      });

      totalInsertados += Number(result?.insertados || 0);
      totalErrores += Number(result?.errores || 0);
      totalEliminados += Number(result?.eliminados || 0);
      if (Array.isArray(result?.detalle)) allDetalle.push(...result.detalle);
      if (Array.isArray(result?.advertencias)) allAdvertencias.push(...result.advertencias);
    }

    const rowErrors = allDetalle.filter(row => !row.success).map(row => `<tr><td>${row.fila}</td><td>${esc(row.ticket)}</td><td>${esc(row.message)}</td></tr>`);
    const skipped = importPreviewRows.filter(row => row.errors?.length).map(row => `<tr><td>${row.row}</td><td>${esc(row.data?.Ticket || '')}</td><td>${esc(row.errors.join(' '))}</td></tr>`);
    const uniqueAdvertencias = [...new Set(allAdvertencias)];

    $('#import-preview').innerHTML = `<p class="import-result">Importación: ${totalInsertados} de ${valid.length} filas válidas guardadas; ${invalidCount} inválidas omitidas${totalEliminados ? `; ${totalEliminados} registros previos eliminados` : ''}.</p>${uniqueAdvertencias.length ? `<p class="import-error">${uniqueAdvertencias.map(esc).join('<br>')}</p>` : ''}${rowErrors.length || skipped.length ? `<div class="table-wrap import-table"><table><thead><tr><th>Fila</th><th>Ticket</th><th>Error</th></tr></thead><tbody>${[...rowErrors, ...skipped].join('')}</tbody></table></div>` : ''}`;
    importPreviewRows = [];
    $('#import-file').value = '';
    button.classList.add('hidden');
    button.textContent = 'Importar registros';
    toast(totalErrores ? `Importación con errores: ${totalInsertados} guardadas, ${totalErrores} fallidas.` : `Importación completada: ${totalInsertados} filas guardadas.`, !!totalErrores);
  }catch(error){toast(error.message,true);}finally{button.disabled=false;if(!button.classList.contains('hidden'))button.textContent=`Importar ${valid.length} filas válidas`;}
});
