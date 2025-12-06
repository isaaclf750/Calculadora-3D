/*
  app.js
  - manejo UI (menú, formularios, historial)
  - cálculos de volumen
  - render 3D con Three.js y actualización según parámetros
*/

/* ------------- Volumen: definiciones y lógica ------------- */
const formulas = {
  cubo: {
    title: 'Cubo',
    fields: [{id:'a', label:'Arista (a) [m]', min:0, step:'any'}],
    compute: ({a}) => ({V: Math.pow(a,3), steps:`V = a³ = ${a}³ = ${Math.pow(a,3)} m³`})
  },
  esfera: {
    title: 'Esfera',
    fields: [{id:'r', label:'Radio (r) [m]', min:0, step:'any'}],
    compute: ({r}) => ({V: (4/3)*Math.PI*Math.pow(r,3), steps:`V = (4/3)·π·r³ = (4/3)π·${r}³`})
  },
  cilindro: {
    title: 'Cilindro',
    fields: [
      {id:'r', label:'Radio (r) [m]', min:0, step:'any'},
      {id:'h', label:'Altura (h) [m]', min:0, step:'any'}
    ],
    compute: ({r,h}) => ({V: Math.PI*Math.pow(r,2)*h, steps:`V = π·r²·h = π·${r}²·${h}`})
  },
  cono: {
    title: 'Cono',
    fields: [
      {id:'r', label:'Radio (r) [m]', min:0, step:'any'},
      {id:'h', label:'Altura (h) [m]', min:0, step:'any'}
    ],
    compute: ({r,h}) => ({V: (1/3)*Math.PI*Math.pow(r,2)*h, steps:`V = (1/3)·π·r²·h = (1/3)π·${r}²·${h}`})
  },
  prisma: {
    title: 'Prisma Rectangular',
    fields: [
      {id:'a', label:'Base a [m]', min:0, step:'any'},
      {id:'b', label:'Base b [m]', min:0, step:'any'},
      {id:'h', label:'Altura h [m]', min:0, step:'any'}
    ],
    compute: ({a,b,h}) => ({V: a*b*h, steps:`V = a·b·h = ${a}·${b}·${h}`})
  }
};

const HISTORY_KEY = 'volumen_historial_v1';
const round = (n, places=6) => {
  if (!isFinite(n)) return n;
  const f = Math.pow(10, places);
  return Math.round((n + Number.EPSILON) * f) / f;
};

/* ------------- Elementos DOM ------------- */
const container = document.getElementById('shape-form');
const titleEl = document.getElementById('shape-title');
const resultBox = document.getElementById('result');
const cards = document.querySelectorAll('.card');
const historyListEl = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history');
const calcMassCheckbox = document.getElementById('calc-mass');
const viewerEl = document.getElementById('viewer');

/* ------------- Historial ------------- */
const loadHistory = () => {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch(e){ return []; }
};
const saveHistory = (arr)=> localStorage.setItem(HISTORY_KEY, JSON.stringify(arr));
const renderHistory = () => {
  const hist = loadHistory();
  historyListEl.innerHTML = '';
  if (!hist.length) {
    historyListEl.innerHTML = '<li style="color:var(--muted)">Sin cálculos aún.</li>';
    return;
  }
  hist.slice().reverse().forEach(h => {
    const li = document.createElement('li');
    li.textContent = `${h.shape} — V=${h.V} m³ — ${new Date(h.t).toLocaleString()}`;
    historyListEl.appendChild(li);
  });
};
clearHistoryBtn.addEventListener('click', () => {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

/* ------------- UI: construir formulario según figura ------------- */
function showForm(shapeKey) {
  const def = formulas[shapeKey];
  if (!def) return;
  cards.forEach(c => c.classList.toggle('active', c.dataset.shape === shapeKey));
  titleEl.textContent = def.title;
  resultBox.innerHTML = '';

  const form = document.createElement('form');
  form.id = 'calcForm';

  def.fields.forEach(f => {
    const div = document.createElement('div');
    div.className = 'row';
    const wrap = document.createElement('div');
    wrap.className = 'input';
    const label = document.createElement('label');
    label.setAttribute('for', f.id);
    label.textContent = f.label;
    const input = document.createElement('input');
    input.type = 'number';
    input.id = f.id;
    input.name = f.id;
    input.required = true;
    input.min = (typeof f.min !== 'undefined') ? f.min : '';
    input.step = f.step || 'any';
    input.value = '';
    wrap.appendChild(label);
    wrap.appendChild(input);
    div.appendChild(wrap);
    form.appendChild(div);
  });

  // densidad opcional
  const densDiv = document.createElement('div');
  densDiv.className = 'row';
  densDiv.innerHTML = `
    <div class="input" style="flex:1">
      <label for="density">Densidad (kg/m³) — opcional</label>
      <input type="number" id="density" name="density" placeholder="Ej: 7850 para acero" step="any" />
    </div>
  `;
  form.appendChild(densDiv);

  const btn = document.createElement('button');
  btn.type = 'submit';
  btn.className = 'btn';
  btn.textContent = 'Calcular Volumen';
  form.appendChild(btn);

  // submit -> calcular y actualizar 3D
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const data = {};
    def.fields.forEach(f => {
      const val = parseFloat(form[f.id].value);
      data[f.id] = val;
    });
    for (const k in data) {
      if (!isFinite(data[k]) || data[k] < 0) {
        showResult({error: `El valor ${k} no es válido. Ingresa número >= 0.`});
        return;
      }
    }
    try {
      const {V, steps} = def.compute(data);
      const Vround = round(V,6);
      // masa opcional
      const density = parseFloat(form.density.value);
      let massText = '';
      if (calcMassCheckbox.checked && isFinite(density)) {
        if (density < 0) { showResult({error: 'Densidad no válida (negativa).'}); return; }
        const mass = V * density;
        massText = `<p><strong>Masa:</strong> ${round(mass,6)} kg (densidad ${density} kg/m³)</p>`;
      }
      // guardar historial
      const hist = loadHistory();
      hist.push({shape:def.title, V: Vround, t: Date.now(), inputs: data});
      saveHistory(hist);
      renderHistory();
      showResult({ok:true, title:def.title, V: Vround, steps, massText});
      // actualizar figura 3D con parámetros (intenta escalar en metros)
      update3DFigure(shapeKey, data);
    } catch (e) {
      showResult({error: 'Error en el cálculo.'});
    }
  });

  container.innerHTML = '';
  container.appendChild(form);
}

/* ------------- Mostrar resultado ------------- */
function showResult({error, ok, title, V, steps, massText}) {
  if (error) {
    resultBox.innerHTML = `<p style="color:#ff8a8a"><strong>Error:</strong> ${error}</p>`;
    return;
  }
  resultBox.innerHTML = `
    <p><strong>${title}</strong></p>
    <div class="formula"><code>${steps}</code></div>
    <p><strong>Resultado:</strong> ${V} m³</p>
    ${massText || ''}
  `;
}

/* ------------- activar botones del menú ------------- */
cards.forEach(c => {
  c.addEventListener('click', () => {
    const shape = c.dataset.shape;
    cards.forEach(x => x.setAttribute('aria-pressed', 'false'));
    c.setAttribute('aria-pressed', 'true');
    showForm(shape);
    // inicializa figura 3D con medidas por defecto (si no hay inputs)
    // usamos dimensiones por defecto en metros
    const defaults = {
      cubo: {a:1},
      esfera: {r:0.8},
      cilindro: {r:0.6,h:1.5},
      cono: {r:0.6,h:1.5},
      prisma: {a:1.5,b:0.8,h:1}
    };
    update3DFigure(shape, defaults[shape]);
  });
});

/* ------------- Inicializar historial ------------- */
renderHistory();

/* ------------- Three.js: escena, cámara, renderizador ------------- */
let scene, camera, renderer, mesh, controls;
let currentShapeKey = null;

function init3D() {
  // si ya existe renderer, solo ajustar tamaño
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio ? window.devicePixelRatio : 1);
    viewerEl.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071021);

    camera = new THREE.PerspectiveCamera(45, viewerEl.clientWidth / viewerEl.clientHeight, 0.1, 100);
    camera.position.set(2.5, 2.0, 3.5);

    // luz
    const amb = new THREE.AmbientLight(0xffffff, 0.35);
    scene.add(amb);
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(5, 10, 7);
    scene.add(dir);

    // controls simples (rotación automática)
    // animación
    animate3D();
    window.addEventListener('resize', onWindowResize);
    onWindowResize();
  } else {
    onWindowResize();
  }
}

function onWindowResize(){
  if (!renderer || !camera) return;
  const w = viewerEl.clientWidth;
  const h = viewerEl.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
}

function animate3D() {
  requestAnimationFrame(animate3D);
  if (mesh) {
    mesh.rotation.y += 0.007;
    mesh.rotation.x += 0.004;
  }
  if (renderer && scene && camera) renderer.render(scene, camera);
}

/* ------------- Crear/actualizar geometría 3D según figura y parámetros ------------- */
function clearMesh(){
  if (mesh) {
    scene.remove(mesh);
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) mesh.material.dispose();
    mesh = null;
  }
}

function update3DFigure(shapeKey, params={}){
  init3D();
  currentShapeKey = shapeKey;
  clearMesh();

  // material visual
  const mat = new THREE.MeshPhongMaterial({ color: 0x00d4ff, shininess:60, side: THREE.DoubleSide });

  // crear geometría con escalado según parámetros (todas las medidas en metros)
  let geom;
  switch(shapeKey){
    case 'cubo': {
      const a = params.a || 1;
      geom = new THREE.BoxGeometry(a, a, a);
      break;
    }
    case 'esfera': {
      const r = params.r || 0.8;
      geom = new THREE.SphereGeometry(r, 36, 24);
      break;
    }
    case 'cilindro': {
      const r = params.r || 0.6;
      const h = params.h || 1.5;
      geom = new THREE.CylinderGeometry(r, r, h, 36);
      break;
    }
    case 'cono': {
      const r = params.r || 0.6;
      const h = params.h || 1.5;
      geom = new THREE.ConeGeometry(r, h, 36);
      break;
    }
    case 'prisma': {
      // prisma rectangular: caja con dimensiones a x b x h
      const a = params.a || 1.5;
      const b = params.b || 0.8;
      const h = params.h || 1;
      geom = new THREE.BoxGeometry(a, h, b); // uso (width= a, height = h, depth = b)
      break;
    }
    default:
      geom = new THREE.BoxGeometry(1,1,1);
  }

  mesh = new THREE.Mesh(geom, mat);
  // centrar
  mesh.position.set(0,0,0);
  scene.add(mesh);

  // ajustar cámara cerca de la figura
  const bbox = new THREE.Box3().setFromObject(mesh);
  const size = bbox.getSize(new THREE.Vector3()).length();
  const center = bbox.getCenter(new THREE.Vector3());
  // colocar cámara en función del tamaño
  const distance = Math.max(size * 1.5, 2.5);
  camera.position.set(center.x + distance, center.y + distance*0.6, center.z + distance);
  camera.lookAt(center);
}

/* ------------- Inicialización básica ------------- */
(function init(){
  // iniciar escena 3D vacía
  init3D();

  // opcional: mostrar cubo por defecto
  // find first card and simulate click
  const first = document.querySelector('.card[data-shape="cubo"]');
  if (first) first.click();
})();
