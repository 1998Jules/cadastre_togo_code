// --- Initialisation de la carte ---

let selectedParcelLayer = null; // Pour surligner la parcelle cliquée
let searchResultLayer = null; // Pour les résultats de recherche
let selectedParcelData = null; // Pour stocker les données de la parcelle sélectionnée




// --- Gestion des panneaux UI ---
const layersPanel = document.getElementById('layers-panel');
const searchPanel = document.getElementById('search-panel');
const parcelInfoPanel = document.getElementById('parcel-info');
const dashboardPanel = document.getElementById('dashboard-panel');
const toggleLayersBtn = document.getElementById('toggle-layers-btn');
const toggleSearchBtn = document.getElementById('toggle-search-btn');
const toggleDashboardBtn = document.getElementById('toggle-dashboard-btn');

// Fonction pour fermer tous les panneaux
function closeAllPanels() {
    layersPanel.classList.add('hidden');
    searchPanel.classList.add('hidden');
    dashboardPanel.classList.add('hidden');
    parcelInfoPanel.classList.add('hidden');
    
    // Réinitialiser les textes des boutons
    toggleLayersBtn.textContent = '🗂️ Contrôle des Couches';
    toggleSearchBtn.textContent = '🔍 Rechercher une parcelle';
    toggleDashboardBtn.textContent = '📊 Dashboard';
}

// Clic sur le bouton Contrôle des Couches
toggleLayersBtn.addEventListener('click', () => {
    const isHidden = layersPanel.classList.contains('hidden');
    closeAllPanels();
    
    if (isHidden) {
        layersPanel.classList.remove('hidden');
        toggleLayersBtn.textContent = '🗂️ Fermer les Couches';
    }
});

// Clic sur le bouton Dashboard
toggleDashboardBtn.addEventListener('click', () => {
    const isHidden = dashboardPanel.classList.contains('hidden');
    closeAllPanels();
    
    if (isHidden) {
        dashboardPanel.classList.remove('hidden');
        toggleDashboardBtn.textContent = '📊 Fermer le Dashboard';
        updateDashboardStats(); // Charger les stats
    }
});

// Clic sur le bouton Recherche
toggleSearchBtn.addEventListener('click', () => {
    const isHidden = searchPanel.classList.contains('hidden');
    closeAllPanels();
    
    if (isHidden) {
        searchPanel.classList.remove('hidden');
        toggleSearchBtn.textContent = '🔍 Fermer la recherche';
    }
});

// --- Gestion du contrôle des couches personnalisé ---

// Gestion des couches de base (radio buttons)
document.querySelectorAll('input[name="base-layer"]').forEach(radio => {
    radio.addEventListener('change', function() {
        // Retirer toutes les couches de base
        Object.values(baseLayers).forEach(layer => {
            if (map.hasLayer(layer)) {
                map.removeLayer(layer);
            }
        });
        
        // Ajouter la couche sélectionnée
        if (baseLayers[this.value]) {
            baseLayers[this.value].addTo(map);
        }
    });
});

// Gestion des couches métier (checkboxes)
document.getElementById('layer-parcelles').addEventListener('change', function() {
    if (this.checked) {
        wmsLayers.parcelles.addTo(map);
    } else {
        map.removeLayer(wmsLayers.parcelles);
    }
});

document.getElementById('layer-titrees').addEventListener('change', function() {
    if (this.checked) {
        wmsLayers.titrees.addTo(map);
    } else {
        map.removeLayer(wmsLayers.titrees);
    }
});

document.getElementById('layer-securisees').addEventListener('change', function() {
    if (this.checked) {
        wmsLayers.securisees.addTo(map);
    } else {
        map.removeLayer(wmsLayers.securisees);
    }
});

document.getElementById('layer-oppositions').addEventListener('change', function() {
    if (this.checked) {
        wmsLayers.oppositions.addTo(map);
    } else {
        map.removeLayer(wmsLayers.oppositions);
    }
});

// Gestion de l'opacité des couches
document.querySelectorAll('.opacity-slider').forEach(slider => {
    slider.addEventListener('input', function() {
        const layerName = this.dataset.layer;
        const opacity = this.value / 100;
        
        if (wmsLayers[layerName] && map.hasLayer(wmsLayers[layerName])) {
            wmsLayers[layerName].setOpacity(opacity);
        }
    });
});

function closeInfoPanel() {
    parcelInfoPanel.classList.add('hidden');
    if (selectedParcelLayer) {
        map.removeLayer(selectedParcelLayer);
        selectedParcelLayer = null;
    }
    selectedParcelData = null;
}

// --- Fonction utilitaire pour GetFeatureInfo ---
function getFeatureInfoUrl(map, layer, latlng, params = {}) {
    const point = map.latLngToContainerPoint(latlng, map.getZoom());
    const size = map.getSize();
    const bbox = map.getBounds();
    const sw = bbox.getSouthWest();
    const ne = bbox.getNorthEast();
    const bboxString = `${sw.lng},${sw.lat},${ne.lng},${ne.lat}`;
    
    const defaultParams = {
        request: 'GetFeatureInfo',
        service: 'WMS',
        srs: 'EPSG:4326',
        styles: '',
        version: '1.1.1',
        bbox: bboxString,
        height: size.y,
        width: size.x,
        layers: layer.wmsParams.layers,
        query_layers: layer.wmsParams.layers,
        info_format: 'application/json',
        feature_count: 10,
        x: Math.round(point.x),
        y: Math.round(point.y)
    };
    
    const allParams = { ...defaultParams, ...params };
    return `${layer._url}?${new URLSearchParams(allParams).toString()}`;
}

// --- Logique de clic sur la carte (GetFeatureInfo) ---
map.on('click', function (e) {
    if (map.hasLayer(drawnItems) && drawnItems.getLayers().length > 0) return; // Ne pas déclencher si on dessine

    const params = {
        info_format: 'application/json',
        feature_count: 10
    };
    
    const urlParcelle = getFeatureInfoUrl(map, wmsLayers["parcelles"], e.latlng, params);
    const urlTitre = getFeatureInfoUrl(map, wmsLayers["titrees"], e.latlng, params);
    const urlSecurise = getFeatureInfoUrl(map, wmsLayers["securisees"], e.latlng, params);
    const urlOpposition = getFeatureInfoUrl(map, wmsLayers["oppositions"], e.latlng, params);

    Promise.all([
        fetch(urlParcelle).then(res => res.json()).catch(() => ({ features: [] })),
        fetch(urlTitre).then(res => res.json()).catch(() => ({ features: [] })),
        fetch(urlSecurise).then(res => res.json()).catch(() => ({ features: [] })),
        fetch(urlOpposition).then(res => res.json()).catch(() => ({ features: [] }))
    ]).then(([dataParcelle, dataTitre, dataSecurise, dataOpposition]) => {
        if (!dataParcelle.features || dataParcelle.features.length === 0) {
            return; // Ne rien faire si on ne clique sur aucune parcelle
        }

        // Afficher le panneau d'information et masquer les autres
        closeAllPanels();
        parcelInfoPanel.classList.remove('hidden');

        // Réinitialiser l'état du panneau
        document.getElementById('protected-info').classList.add('hidden');
        document.getElementById('auth-btn').classList.remove('hidden');
        document.getElementById('opposition-warning').classList.add('hidden');

        // --- Traitement des données ---
        const propsParcelle = dataParcelle.features[0].properties;
        selectedParcelData = {
            geometry: dataParcelle.features[0].geometry,
            properties: propsParcelle,
            titre: dataTitre.features?.[0]?.properties,
            securise: dataSecurise.features?.[0]?.properties,
            opposition: dataOpposition.features?.length > 0
        };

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

    const url = `http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=cadastre:parcelle_f&outputFormat=application/json&srsName=EPSG:4326&filter=${encodeURIComponent(filterXML)}`;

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
                    layer.bindPopup(`<b>NUP:</b> ${p.nup || '-'}<br><b>Propriétaire:</b> ${p.nom_req || ''} ${p.prenom_req || ''}`);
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

// --- Chargement initial des données (ex: listes déroulantes) ---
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
        })
        .catch(err => console.error(`Erreur lors du chargement de ${selectId}:`, err));
}

populateSelect("http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=cadastre:commune_agoe&outputFormat=application/json", "commune-select", "commune");
populateSelect("http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=cadastre:quartier_agoe1&outputFormat=application/json", "quartier-select", "quartier_1");

/**
 * Récupère le nombre d'entités pour une couche avec un filtre optionnel.
 * @param {string} layerName - Le nom de la couche GeoServer.
 * @param {string} [communeName=''] - Le nom de la commune pour filtrer (optionnel).
 * @returns {Promise<number|string>} - Le nombre d'entités.
 */
function getLayerFeatureCount(layerName, communeName = '') {
    const propertyToRequest = 'id';
    let cqlFilterParam = '';

    if (communeName) {
        const filterCondition = `commune='${communeName}'`;
        cqlFilterParam = `&cql_filter=${encodeURIComponent(filterCondition)}`;
    }

    const url = `http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=${layerName}&outputFormat=application/json&propertyName=${propertyToRequest}${cqlFilterParam}`;

    return fetch(url)
        .then(response => {
            const contentType = response.headers.get("content-type");
            if (contentType && contentType.includes("application/json")) {
                return response.json();
            }
            return response.text().then(text => {
                throw new Error(`Erreur XML de GeoServer pour la couche '${layerName}' avec le filtre '${communeName}': ${text}`);
            });
        })
        .then(data => (data && data.features) ? data.features.length : 0)
        .catch(error => {
            console.error(`Erreur de comptage pour ${layerName} avec filtre '${communeName}':`, error.message);
            return 'Erreur';
        });
}

/**
 * Met à jour les statistiques sur le tableau de bord en fonction de la commune sélectionnée.
 */
async function updateDashboardStats() {
    const selectedCommune = document.getElementById('stats-commune-select').value;
    
    // Affiche un indicateur de chargement
    document.getElementById('stat-titrees').textContent = '...';
    document.getElementById('stat-securisees').textContent = '...';
    document.getElementById('stat-oppositions').textContent = '...';

    // Lance les requêtes de comptage avec le filtre de commune
    const [countTitrées, countSecurisées, countOppositions] = await Promise.all([
        getLayerFeatureCount("cadastre:parcelle_itre_agoe", selectedCommune),
        getLayerFeatureCount("cadastre:vw_parcelle_securise_proprio", selectedCommune),
        getLayerFeatureCount("cadastre:opposition_vv", selectedCommune)
    ]);

    // Met à jour l'affichage
    document.getElementById('stat-titrees').textContent = countTitrées.toLocaleString('fr-FR');
    document.getElementById('stat-securisees').textContent = countSecurisées.toLocaleString('fr-FR');
    document.getElementById('stat-oppositions').textContent = countOppositions.toLocaleString('fr-FR');
}

// --- Lancement au chargement de la page ---
document.addEventListener('DOMContentLoaded', () => {
    // Peuple la liste déroulante des communes pour les stats
    populateSelect("http://localhost:8089/geoserver/cadastre/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=cadastre:commune_agoe&outputFormat=application/json", "stats-commune-select", "commune");
    
    // Écoute les changements de sélection de commune pour les stats
    document.getElementById('stats-commune-select').addEventListener('change', updateDashboardStats);
    
    // Charge les statistiques initiales
    updateDashboardStats();
});

