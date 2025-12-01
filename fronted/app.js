
// ---------------------------
// Initialisation de la carte
// ---------------------------
//verification connextion 

// Vérification du token avant tout

// ---------------------------
// Variables globales
// ---------------------------
const loginBtnHeader = document.getElementById('loginBtnHeader');
const userDropdown = document.getElementById('userDropdown');
const showLoginForm = document.getElementById('showLoginForm');
const showRegisterForm = document.getElementById('showRegisterForm');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const submitLogin = document.getElementById('submitLogin');
const submitRegister = document.getElementById('submitRegister');

let currentUser = localStorage.getItem('username');
let token = localStorage.getItem('token');

// ---------------------------
// Initialisation du bouton header
// ---------------------------
function updateHeader() {
  if (token && currentUser) {
    // Utilisateur connecté → afficher avatar + nom
    loginBtnHeader.innerHTML = `<i class="fa-solid fa-user"></i> ${currentUser}`;
    userDropdown.innerHTML = `<button id="logoutBtn">Déconnexion</button>`;
    document.getElementById('logoutBtn').addEventListener('click', logout);
  } else {
    // Pas connecté → bouton Connexion
    loginBtnHeader.textContent = 'Connexion';
    userDropdown.innerHTML = `
      <button id="showLoginForm">Se connecter</button>
      <button id="showRegisterForm">S'inscrire</button>
    `;
    document.getElementById('showLoginForm').addEventListener('click', () => toggleForm('login'));
    document.getElementById('showRegisterForm').addEventListener('click', () => toggleForm('register'));
  }
}
updateHeader();

// ---------------------------
// Toggle dropdown
// ---------------------------
loginBtnHeader.addEventListener('click', () => {
  userDropdown.style.display = userDropdown.style.display === 'block' ? 'none' : 'block';
});

// ---------------------------
// Toggle form login / register
// ---------------------------
function toggleForm(formType) {
  loginForm.style.display = 'none';
  registerForm.style.display = 'none';
  if (formType === 'login') loginForm.style.display = 'block';
  if (formType === 'register') registerForm.style.display = 'block';
}

// ---------------------------
// Login
// ---------------------------
submitLogin.addEventListener('click', async () => {
  const username = document.getElementById('loginUsername').value;
  const password = document.getElementById('loginPassword').value;
  if (!username || !password) return alert('Veuillez remplir tous les champs');

  try {
    const res = await axios.post('http://127.0.0.1:8000/auth/login', { username, password });
    token = res.data.access_token;
    currentUser = res.data.username;
    localStorage.setItem('token', token);
    localStorage.setItem('username', currentUser);
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    loginForm.style.display = 'none';
    updateHeader();
    alert(`Connecté: ${currentUser}`);
  } catch (err) {
    console.error(err);
    alert('Identifiants invalides');
  }
});

// ---------------------------
// Register
// ---------------------------
submitRegister.addEventListener('click', async () => {
  const username = document.getElementById('registerUsername').value;
  const email = document.getElementById('registerEmail').value;
  const password = document.getElementById('registerPassword').value;
  if (!username || !email || !password) return alert('Veuillez remplir tous les champs');

  try {
    const res = await axios.post('http://127.0.0.1:8000/auth/register', { username, email, password });
    alert('Inscription réussie: ' + res.data.username);
    registerForm.style.display = 'none';
    toggleForm('login');
  } catch (err) {
    console.error(err);
    alert('Erreur inscription: ' + (err.response?.data?.detail || err.message));
  }
});

// ---------------------------
// Logout
// ---------------------------
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('username');
  token = null;
  currentUser = null;
  axios.defaults.headers.common['Authorization'] = '';
  updateHeader();
  alert('Déconnecté');
}

// ---------------------------
// Fermer dropdown si clic en dehors
// ---------------------------
document.addEventListener('click', (e) => {
  if (!loginBtnHeader.contains(e.target) && !userDropdown.contains(e.target)) {
    userDropdown.style.display = 'none';
  }
});

document.addEventListener("DOMContentLoaded", () => {
  const toggleBtn = document.getElementById("toolsToggle");
  const menu = document.getElementById("toolsMenu");

  if (!toggleBtn) {
    console.error("❌ Pas trouvé #toolsToggle dans le DOM");
    return;
  }

  toggleBtn.addEventListener("click", () => {
    console.log("👉 Clic sur outils");
    if (!menu) {
      console.error("❌ Pas trouvé #toolsMenu");
      return;
    }
    menu.style.display = (menu.style.display === "none" || menu.style.display === "") 
      ? "block" 
      : "none";
  });
});


const map = L.map('map', { preferCanvas: true }).setView([6.229494, 1.188708], 19);



// Fond OpenStreetMap (par défaut)
var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 22,
  attribution: '&copy; OpenStreetMap'
}).addTo(map);

// Fond Google Satellite
var googleSat = L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
  maxZoom: 22,
  attribution: '&copy; Google'
});

// Fond Google Hybride
var googleHybrid = L.tileLayer('https://mt1.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}', {
  maxZoom: 22,
  attribution: '&copy; Google'
});

// Contrôle pour basculer entre les fonds
var baseMaps = {
  "OpenStreetMap": osm,
  "Google Satellite": googleSat,
  "Google Hybride": googleHybrid
};
// --- Couches WMS (métier) ---
const wmsLayers = {
    //"parcelles": L.tileLayer.wms("http://localhost:8089/geoserver/cadastre/wms", { layers: "parcelle_agoe1", format: "image/png", transparent: true, attribution: "GeoServer" }),
    "titrees": L.tileLayer.wms("http://localhost:8089/geoserver/cadastre/wms", { layers: "parcelle_itre_agoe", format: "image/png", transparent: true, attribution: "GeoServer" }),
    "securisees": L.tileLayer.wms("http://localhost:8089/geoserver/cadastre/wms", { layers: "vw_parcelle_securise_proprio", format: "image/png", transparent: true, attribution: "GeoServer" }),
    //"oppositions": L.tileLayer.wms("http://localhost:8089/geoserver/cadastre/wms", { layers: "opposition_vv", format: "image/png", transparent: true, attribution: "GeoServer" })
};

// Ajouter les couches par défaut


//wmsLayers.parcelles.addTo(map);
L.control.layers(baseMaps,wmsLayers).addTo(map);
L.control.scale({ imperial: false }).addTo(map);


const drawnItems = new L.FeatureGroup();
map.addLayer(drawnItems);

const drawControl = new L.Control.Draw({
  edit: { featureGroup: drawnItems },
  draw: { polygon: true, polyline: true, rectangle: false, circle: false, marker: false }
});
map.addControl(drawControl);

let snappingEnabled = false; // état de l’aimant

// Bouton pour activer/désactiver l’aimant
document.getElementById('toggleSnap').addEventListener('click', () => {
  snappingEnabled = !snappingEnabled;
  document.getElementById('toggleSnap').textContent = snappingEnabled ? "❌ Désactiver Aimant" : "🔗 Activer Aimant";
  alert(snappingEnabled ? "✅ Aimant activé" : "❌ Aimant désactivé");
});

// Lorsqu’on commence à dessiner
map.on(L.Draw.Event.DRAWSTART, function(e) {
  if (!snappingEnabled) return; // rien si l’aimant est désactivé

  const layer = e.layer || e.target;
  if (layer && L.Handler && L.Handler.PolylineSnap) {
    layer.snapediting = new L.Handler.PolylineSnap(map, layer);

    // parcellesLayer = couche contenant toutes les parcelles existantes
    layer.snapediting.addGuideLayer(parcellesLayer);

    layer.snapediting.enable();
  }
});

// ---------------------------
// Variables globales
// ---------------------------
let currentGeom = null;             // géométrie dessinée (ligne ou polygone)
let selectedParcelles = [];         // parcelles sélectionnées pour fusion/division
const API_URL = "http://localhost:8000";
const username = localStorage.getItem("username"); // récupère le user connecté
const email = localStorage.getItem("email");       // si tu stockes l'email à la connexion
const modifie_par = username;  

// ---------------------------
// Événement dessin
// ---------------------------
map.on(L.Draw.Event.CREATED, function(event) {
  const layer = event.layer;
  drawnItems.clearLayers();
  drawnItems.addLayer(layer);
  currentGeom = layer.toGeoJSON().geometry;
});

// ---------------------------
// Formulaire dynamique
// ---------------------------
const formContainer = document.getElementById('form-container');
const operationSelect = document.getElementById('operation');
operationSelect.addEventListener('change', () => renderForm(operationSelect.value));
renderForm(operationSelect.value);

function renderForm(op) {
  formContainer.innerHTML = '';
  if(op === 'creation') {
    formContainer.innerHTML = `
      NUP: <input id="nup"><br>
      Section: <input id="section"><br>
      Ilot: <input id="ilot"><br>
      Parc Num: <input id="parc_num"><br>
    `;
  } else if(op === 'fusion') {
    formContainer.innerHTML = `
      Mode: 
      <select id="fusionMode">
        <option value="manuel">Manuel</option>
        <option value="auto">Automatique (sélection carte)</option>
      </select>
      <div id="fusionForm">
        IDs à fusionner (séparés par ,): <input id="ids"><br>
        Nouveau NUP: <input id="new_nup"><br>
      </div>
    `;
    document.getElementById('fusionMode').addEventListener('change', e => {
      const mode = e.target.value;
      document.getElementById('fusionForm').style.display = (mode === 'manuel') ? 'block' : 'none';
      if(mode === 'auto') selectedParcelles = [];
    });
  } else if(op === 'division') {
    formContainer.innerHTML = `
      Mode: 
      <select id="divisionMode">
        <option value="manuel">Manuel</option>
        <option value="auto">Automatique (sélection carte)</option>
      </select>
      <div id="divisionForm">
        ID parcelle à diviser: <input id="parcelle_id"><br>
        NUPs des nouvelles parcelles (séparés par ,): <input id="nups"><br>
        <small>Dessinez la ligne de division sur la carte</small>
      </div>
    `;
    document.getElementById('divisionMode').addEventListener('change', e => {
      const mode = e.target.value;
      document.getElementById('divisionForm').style.display = (mode === 'manuel') ? 'block' : 'none';
      if(mode === 'auto') { currentGeom = null; selectedParcelles = []; }
    });
  }
}

// ---------------------------
// Fonction pour générer NUP automatique
// ---------------------------
function genererNUP(parcellesMere, index = 1) {
  if(parcellesMere.length === 0) return '00000AA0000';
  const codeCommune = parcellesMere[0].nup.slice(0,5);
  const section = parcellesMere[0].nup.slice(5,7);
  const numeros = parcellesMere.map(p => parseInt(p.nup.slice(7)));
  const maxNum = Math.max(...numeros);
  return `${codeCommune}${section}${(maxNum+index).toString().padStart(4,'0')}`;
}

// ---------------------------
// Gestion du clic sur "Exécuter"
// ---------------------------
document.getElementById('submitBtn').addEventListener('click', async () => {
  const op = operationSelect.value;

  try {
    // Création
    if(op === 'creation') {
      if(!currentGeom) { alert('Dessinez la parcelle !'); return; }
      const data = {
        nup: document.getElementById('nup').value,
        nom_section: document.getElementById('section').value,
        ilot_id: parseInt(document.getElementById('ilot').value),
        parc_num: parseInt(document.getElementById('parc_num').value),
        geom: currentGeom,
        modifie_par
      };
      const res = await axios.post(`${API_URL}/parcelles`, data);
      alert('✅ Parcelle créée: ' + JSON.stringify(res.data));
      drawnItems.clearLayers(); currentGeom = null; loadParcelles();

    // Fusion
    } else if(op === 'fusion') {
      const mode = document.getElementById('fusionMode').value;
      if(mode === 'manuel') {
        const ids = document.getElementById('ids').value.split(',').map(x => parseInt(x.trim()));
        const new_nup = document.getElementById('new_nup').value;
        const res = await axios.post(`${API_URL}/parcelles/fusion`, { parcelle_ids: ids, new_nup, modifie_par });
        alert('✅ Fusion réussie: ' + JSON.stringify(res.data));
      } else {
        if(selectedParcelles.length < 2) { alert('Sélectionnez au moins 2 parcelles !'); return; }
        const nupAuto = genererNUP(selectedParcelles);
        const ids = selectedParcelles.map(p => p.id);
        const res = await axios.post(`${API_URL}/parcelles/fusion`, { parcelle_ids: ids, new_nup: nupAuto, modifie_par });
        alert('✅ Fusion automatique: ' + JSON.stringify(res.data));
        selectedParcelles = [];
      }
      if (token) {
  loadParcelles();
};

// Division automatique
} else {
    if(selectedParcelles.length !== 1) { 
        alert('Sélectionnez une parcelle à diviser !'); 
        return; 
    }
    const parcelleMere = selectedParcelles[0];
    if(!currentGeom) { 
        alert('Dessinez la ligne de division !'); 
        return; 
    }
    
    try {
        // ⭐⭐⭐ UTILISEZ LA NOUVELLE API ⭐⭐⭐
        const res = await axios.post(`${API_URL}/parcelles/division-automatique`, { 
            parcelle_id: parcelleMere.id,
            modifie_par: modifie_par,
            division_line: currentGeom
        });
        
        alert('✅ Division automatique réussie: ' + res.data.length + ' nouvelles parcelles créées');
        drawnItems.clearLayers(); 
        currentGeom = null; 
        selectedParcelles = [];
        loadParcelles();
        
    } catch (error) {
        console.error("Erreur division automatique:", error);
        alert('❌ Erreur lors de la division: ' + (error.response?.data?.detail || error.message));
    }
}
  } catch(err) {
    console.error(err);
    alert('❌ Erreur: ' + (err.response?.data?.detail || err.message));
  }
});

// ---------------------------
// Chargement des parcelles existantes
// ---------------------------
const parcellesLayer = new L.FeatureGroup();
map.addLayer(parcellesLayer);
let allParcelleLayers = [];



async function loadParcelles() {
  try {
    const res = await axios.get(`${API_URL}/parcelles/all`);
    //console.log("👉 Parcelles API:", res.data); // DEBUG
    parcellesLayer.clearLayers();
    allParcelleLayers = []; // réinitialise

    res.data.forEach(p => {
      const geojsonLayer = L.geoJSON(p.geom, {
        style: { color: 'black', weight: 1, fillColor: '#deb887', fillOpacity: 0.5 }
      });

      geojsonLayer.eachLayer(l => {
        // 🔑 Ajout des propriétés pour recherche et sélection
        l.feature = l.feature || {};
        l.feature.properties = {
          id: p.id,
          nup: p.nup,
          nom_section: p.nom_section,
          ilot_id: p.ilot_id,
          parc_num: p.parc_num
        };

        // Gestion du clic pour fusion/division
        l.on('click', () => {
          if (operationSelect.value === 'fusion' || operationSelect.value === 'division') {
            const exists = selectedParcelles.find(sp => sp.id === p.id);
            if (!exists) {
              selectedParcelles.push(p);
              l.setStyle({ color: 'green', weight: 3 });
            } else {
              selectedParcelles = selectedParcelles.filter(sp => sp.id !== p.id);
              l.setStyle({ color: 'black', weight: 1, fillOpacity: 0.1 });
            }
          }
        });

        allParcelleLayers.push(l);
      });

      geojsonLayer.bindPopup(`
        <b>id:</b> ${p.id}<br>
        <b>NUP:</b> ${p.nup}<br>
        <b>Section:</b> ${p.nom_section || '-'}<br>
        <b>Ilot:</b> ${p.ilot_id || '-'}<br>
        <b>Parc Num:</b> ${p.parc_num || '-'}
      `);

      parcellesLayer.addLayer(geojsonLayer);
    });

    console.log("✅ Parcelles chargées:", allParcelleLayers.length);

  } catch(err) {
    console.error("Erreur chargement parcelles:", err);
  }
}


// Charger au démarrage



loadParcelles();
// ---------------------------
// Recherche WFS num_req
// ---------------------------
document.getElementById('searchBtn').addEventListener('click', async () => {
  const query = document.getElementById('searchInput').value.trim();
  const resultsContainer = document.getElementById('searchResults');
  resultsContainer.innerHTML = '';

  if (!query) return;

  // WFS GetFeature
  const url = `http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=cadastre:vw_parcelle_securise_proprio&outputFormat=application/json&CQL_FILTER=num_req='${query}'&srsName=EPSG:4326`;

  try {
    const res = await axios.get(url);
    const features = res.data.features;

    if (features.length === 0) {
      const li = document.createElement('li');
      li.textContent = "Aucune parcelle trouvée";
      resultsContainer.appendChild(li);
      return;
    }

    features.forEach(f => {
      const li = document.createElement('li');
      li.textContent = f.properties.num_req;
      li.addEventListener('click', () => {
        const layer = L.geoJSON(f, {
          style: { color: 'red', weight: 3, fillOpacity: 0.5 }
        }).addTo(map);
        map.fitBounds(layer.getBounds());
        setTimeout(() => map.removeLayer(layer), 5000); // surbrillance temporaire
      });
      resultsContainer.appendChild(li);
    });

  } catch (err) {
    console.error("Erreur recherche num_req:", err);
    alert('Erreur lors de la recherche');
  }
});

document.getElementById('searchBtn').addEventListener('click', () => {
  const query = document.getElementById('searchInput').value.trim().toLowerCase();
  const resultsContainer = document.getElementById('searchResults');
  resultsContainer.innerHTML = '';
  if (!query) return;

  const matches = allParcelleLayers.filter(layer => {
    if (!layer.feature || !layer.feature.properties) return false;
    const props = layer.feature.properties;
    return (props.nup && props.nup.toLowerCase().includes(query)) ||
           (props.nom_section && props.nom_section.toLowerCase().includes(query)) ||
           (props.ilot_id && props.ilot_id.toString().includes(query));
  });

  if (matches.length === 0) {
    const li = document.createElement('li');
    li.textContent = "Aucune parcelle trouvée";
    resultsContainer.appendChild(li);
    return;
  }

  matches.forEach(layer => {
    const li = document.createElement('li');
    li.textContent = layer.feature.properties.nup;
    li.addEventListener('click', () => {
      if (layer.getBounds) map.fitBounds(layer.getBounds(), { maxZoom: 22 });
      if (layer.openPopup) layer.openPopup();

      // 🔴 surbrillance temporaire      layer.setStyle({ color: 'red', weight: 3, fillOpacity: 0.5 });
      setTimeout(() => layer.setStyle({ color: 'blue', weight: 2,fillColor: 'green', fillOpacity: 0.3 }), 3000);
    });
    resultsContainer.appendChild(li);
  });
});


//deconnexion


