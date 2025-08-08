// --- Initialisation de la carte ---
const map = L.map('map').setView([6.229494, 1.188708], 16);
let selectedParcelLayer = null; // Pour surligner la parcelle cliquée
let searchResultLayer = null; // Pour les résultats de recherche

// --- Couches de base ---
const baseLayers = {
    "OpenStreetMap": L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 22, attribution: '© OpenStreetMap' } ).addTo(map),
    "Satellite": L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 22, attribution: '© Esri' } ),
    "Hybride": L.tileLayer('http://mt0.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}', { maxZoom: 22, attribution: '© Google' } )
};

// --- Couches WMS (métier) ---
const wmsLayers = {
    "Parcelles": L.tileLayer.wms("http://localhost:8089/geoserver/cadastre/wms", { layers: "parcelle_agoe1", format: "image/png", transparent: true, attribution: "GeoServer" } ).addTo(map),
    "Parcelles Titrées": L.tileLayer.wms("http://localhost:8089/geoserver/cadastre/wms", { layers: "parcelle_itre_agoe", format: "image/png", transparent: true, attribution: "GeoServer" } ).addTo(map),
    "Parcelles Sécurisées": L.tileLayer.wms("http://localhost:8089/geoserver/cadastre/wms", { layers: "vw_parcelle_securise_proprio", format: "image/png", transparent: true, attribution: "GeoServer" } ).addTo(map),
    "Oppositions": L.tileLayer.wms("http://localhost:8089/geoserver/cadastre/wms", { layers: "opposition_v", format: "image/png", transparent: true, attribution: "GeoServer" } ).addTo(map)
};

// --- Contrôle des couches ---
L.control.layers(baseLayers, wmsLayers).addTo(map);

L.control.scale({ imperial: false }).addTo(map);

// --- Outils de Mesure (Leaflet.draw) ---
const drawnItems = new L.FeatureGroup().addTo(map);
const drawControl = new L.Control.Draw({
    edit: { featureGroup: drawnItems, remove: true },
    draw: {
        polygon: {
            allowIntersection: false,
            showArea: true,
            shapeOptions: { color: '#e67e22' }
        },
        polyline: {
            shapeOptions: { color: '#3498db' }
        },
        rectangle: {
            showArea: true,
            shapeOptions: { color: '#e67e22' }
        },
        circle: false,
        marker: false,
        circlemarker: false
    }
});
map.addControl(drawControl);

map.on(L.Draw.Event.CREATED, function (event) {
    const layer = event.layer;
    drawnItems.addLayer(layer);
});

// --- Gestion des panneaux UI ---
const searchPanel = document.getElementById('search-panel');
const parcelInfoPanel = document.getElementById('parcel-info');
const toggleSearchBtn = document.getElementById('toggle-search-btn');

toggleSearchBtn.addEventListener('click', () => {
    searchPanel.classList.toggle('hidden');
    parcelInfoPanel.classList.add('hidden'); // Cache le panneau info si on ouvre la recherche
    toggleSearchBtn.textContent = searchPanel.classList.contains('hidden') ? '🔍 Rechercher une parcelle' : ' Fermer la recherche';
});

function closeInfoPanel() {
    parcelInfoPanel.classList.add('hidden');
    if (selectedParcelLayer) {
        map.removeLayer(selectedParcelLayer);
        selectedParcelLayer = null;
    }
}

// --- Logique de clic sur la carte (GetFeatureInfo) ---
map.on('click', function (e) {
    if (map.hasLayer(drawnItems) && drawnItems.getLayers().length > 0) return; // Ne pas déclencher si on dessine

    const params = {
        info_format: 'application/json',
        feature_count: 10
    };
    const urlParcelle = getFeatureInfoUrl(map, wmsLayers["Parcelles"], e.latlng, params);
    const urlTitre = getFeatureInfoUrl(map, wmsLayers["Parcelles Titrées"], e.latlng, params);
    const urlSecurise = getFeatureInfoUrl(map, wmsLayers["Parcelles Sécurisées"], e.latlng, params);
    const urlOpposition = getFeatureInfoUrl(map, wmsLayers["Oppositions"], e.latlng, params);

    Promise.all([
        fetch(urlParcelle).then(res => res.json()),
        fetch(urlTitre).then(res => res.json()),
        fetch(urlSecurise).then(res => res.json()),
        fetch(urlOpposition).then(res => res.json())
    ]).then(([dataParcelle, dataTitre, dataSecurise, dataOpposition]) => {
        if (!dataParcelle.features || dataParcelle.features.length === 0) {
            return; // Ne rien faire si on ne clique sur aucune parcelle
        }

        // Afficher le panneau d'information et masquer la recherche
        searchPanel.classList.add('hidden');
        parcelInfoPanel.classList.remove('hidden');
        toggleSearchBtn.textContent = '🔍 Rechercher une parcelle';

        // Réinitialiser l'état du panneau
        document.getElementById('protected-info').classList.add('hidden');
        document.getElementById('auth-btn').classList.remove('hidden');
        document.getElementById('opposition-warning').classList.add('hidden');

        // --- Traitement des données ---
        const propsParcelle = dataParcelle.features[0].properties;
        document.getElementById("commune").innerText = propsParcelle.commune || 'N/A';
        document.getElementById("section").innerText = propsParcelle.nom_sectio || 'N/A';
        document.getElementById("ilot").innerText = propsParcelle.ilot_id || 'N/A';
        document.getElementById("nup").innerText = propsParcelle.nup || 'N/A';

        // Informations sur le titre
        const propsTitre = dataTitre.features?.[0]?.properties;
        document.getElementById("num_tf").innerText = propsTitre?.num_tf || '--';

        // Informations de sécurisation
        const propsSec = dataSecurise.features?.[0]?.properties;
        document.getElementById("num_req").innerText = propsSec?.num_req || '--';
        document.getElementById("nature").innerText = propsSec?.nature || '--';
        document.getElementById("validation").innerText = propsSec?.validation || '--';
        document.getElementById("nom_req").innerText = propsSec?.nom_req || '--';
        document.getElementById("prenom_req").innerText = propsSec?.prenom_req || '--';
        document.getElementById("date_deman").innerText = propsSec?.date_deman ? new Date(propsSec.date_deman).toLocaleDateString() : '--';

        // Vérification de l'opposition
        if (dataOpposition.features?.length > 0) {
            document.getElementById('opposition-warning').classList.remove('hidden');
        }

        // Surligner la parcelle cliquée
        if (selectedParcelLayer) map.removeLayer(selectedParcelLayer);
        selectedParcelLayer = L.geoJSON(dataParcelle.features[0].geometry, {
            style: { color: '#e74c3c', weight: 3, fillOpacity: 0.4 }
        }).addTo(map);
        map.fitBounds(selectedParcelLayer.getBounds(), { padding: [50, 50], maxZoom: 19 });

    }).catch(err => console.error('Erreur GetFeatureInfo:', err));
});

// --- Fonction d'authentification (simulation) ---
function requestAuthentication() {
    // Simule une demande de connexion
    const password = prompt("Pour des raisons de sécurité, veuillez entrer le mot de passe pour voir ces informations :");
    
    if (password === "admin2025") { // Mot de passe simple pour la démo
        alert("Authentification réussie !");
        document.getElementById('protected-info').classList.remove('hidden');
        document.getElementById('auth-btn').classList.add('hidden');
    } else {
        alert("Mot de passe incorrect. Accès refusé.");
    }
}

// --- Logique de Recherche (WFS) ---
document.getElementById("search-btn").addEventListener("click", () => {
    const filterXML = buildFilter();
    if (!filterXML) {
        alert("Veuillez renseigner au moins un critère de recherche.");
        return;
    }

    const url = `http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=cadastre:parcelle_f&outputFormat=application/json&srsName=EPSG:4326&filter=${encodeURIComponent(filterXML )}`;

    fetch(url)
        .then(res => res.json())
        .then(data => {
            if (searchResultLayer) map.removeLayer(searchResultLayer);
            if (!data.features || data.features.length === 0) {
                alert("Aucune parcelle trouvée pour les critères saisis.");
                return;
            }

            searchResultLayer = L.geoJSON(data, {
                style: { color: '#27ae60', weight: 4, fillOpacity: 0.5 },
                onEachFeature: (feature, layer) => {
                    const p = feature.properties;
                    layer.bindPopup(`<b>NUP:</b> ${p.nup || '-'}  
<b>Propriétaire:</b> ${p.nom_req || ''} ${p.prenom_req || ''}`);
                }
            }).addTo(map);
            map.fitBounds(searchResultLayer.getBounds(), { padding: [50, 50] });
        })
        .catch(err => alert(`Erreur lors de la recherche: ${err}`));
});

document.getElementById("reset-btn").addEventListener("click", () => {
    document.getElementById("search-panel").querySelectorAll("input, select").forEach(el => el.value = "");
    if (searchResultLayer) {
        map.removeLayer(searchResultLayer);
        searchResultLayer = null;
    }
});

// --- Fonctions utilitaires ---
function getFeatureInfoUrl(map, layer, latlng, params = {}) {
    const point = map.latLngToContainerPoint(latlng, map.getZoom());
    const size = map.getSize();
    const defaultParams = {
        request: 'GetFeatureInfo',
        service: 'WMS',
        srs: 'EPSG:4326',
        styles: '',
        version: '1.1.1',
        bbox: map.getBounds().toBBoxString(),
        height: size.y,
        width: size.x,
        layers: layer.wmsParams.layers,
        query_layers: layer.wmsParams.layers
    };
    const allParams = { ...defaultParams, ...params, x: Math.round(point.x), y: Math.round(point.y) };
    return `${layer._url}?${new URLSearchParams(allParams).toString()}`;
}

function buildFilter() {
    const conditions = [
        { prop: 'commune', value: document.getElementById("commune-select").value, type: 'exact' },
        { prop: 'quartier_1', value: document.getElementById("quartier-select").value, type: 'exact' },
        { prop: 'nup', value: document.getElementById("nup-input").value, type: 'like' },
        { prop: 'num_tf', value: document.getElementById("tf-input").value, type: 'like' },
        { prop: 'nom_req', value: document.getElementById("nom-input").value, type: 'like' },
        { prop: 'ilot_id', value: document.getElementById("ilot-input").value, type: 'exact' },
        { prop: 'nom_sectio', value: document.getElementById("section-input").value, type: 'like' }
    ].filter(c => c.value.trim() !== "");

    if (conditions.length === 0) return null;

    const filterParts = conditions.map(c => {
        if (c.type === 'like') {
            return `<PropertyIsLike wildCard="*" singleChar="." escapeChar="!"><PropertyName>${c.prop}</PropertyName><Literal>*${c.value}*</Literal></PropertyIsLike>`;
        }
        return `<PropertyIsEqualTo><PropertyName>${c.prop}</PropertyName><Literal>${c.value}</Literal></PropertyIsEqualTo>`;
    });

    const logic = filterParts.length > 1 ? `<And>${filterParts.join('')}</And>` : filterParts[0];
    return `<Filter xmlns="http://www.opengis.net/ogc">${logic}</Filter>`;
}

// --- Chargement initial des données (ex: listes déroulantes ) ---
function populateSelect(url, selectId, propName, defaultValue) {
    const select = document.getElementById(selectId);
    fetch(url)
        .then(res => res.json())
        .then(data => {
            const values = new Set(data.features.map(f => f.properties[propName]).filter(Boolean));
            values.forEach(val => {
                const option = document.createElement("option");
                option.value = val;
                option.textContent = val;
                select.appendChild(option);
            });
        });
}

populateSelect("http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=cadastre:commune_agoe&outputFormat=application/json", "commune-select", "commune" );
populateSelect("http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=cadastre:quartier_agoe1&outputFormat=application/json", "quartier-select", "quartier_1" );
