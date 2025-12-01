// login
async function doLogin(username, password) {
  try {
    const res = await axios.post('http://localhost:8000/auth/login', { username, password });
    const token = res.data.access_token;
    localStorage.setItem('token', token);
    localStorage.setItem('username', res.data.username);
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    alert('connecté: ' + res.data.username);
  } catch (e) {
    console.error(e);
    alert('Erreur login');
  }
}

// Sur le chargement de l'app (si token déjà présent)
const token = localStorage.getItem('token');
if (token) {
  axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}


document.getElementById("loginBtn").addEventListener("click", () => {
  const form = document.getElementById("loginForm");
  form.style.display = form.style.display === "none" ? "block" : "none";
});

document.getElementById("submitLogin").addEventListener("click", async () => {
  const username = document.getElementById("loginUsername").value;
  const password = document.getElementById("loginPassword").value;

  try {
    const res = await axios.post("http://127.0.0.1:8000/auth/login", {
      username,
      password
    });
    localStorage.setItem("token", res.data.access_token);
    alert("Connexion réussie !");
    document.getElementById("loginForm").style.display = "none";
  } catch (err) {
    alert("Identifiants invalides");
  }
});

document.getElementById("registerBtn").addEventListener("click", () => {
  const form = document.getElementById("registerForm");
  form.style.display = form.style.display === "none" ? "block" : "none";
});

document.getElementById("submitRegister").addEventListener("click", async () => {
  const username = document.getElementById("registerUsername").value;
  const email = document.getElementById("registerEmail").value;
  const password = document.getElementById("registerPassword").value;

  try {
    const res = await axios.post("http://127.0.0.1:8000/auth/register", {
      username,
      email,
      password
    });
    alert("Inscription réussie pour " + res.data.username);
    window.location.href = "index.html";
    document.getElementById("registerForm").style.display = "none";
  } catch (err) {
    alert("Erreur inscription: " + (err.response?.data?.detail || err.message));
  }
});
document.getElementById("submitLogin").addEventListener("click", async () => {
  const username = document.getElementById("loginUsername").value;
  const password = document.getElementById("loginPassword").value;

  try {
    const res = await axios.post("http://127.0.0.1:8000/auth/login", {
      username,
      password
    });
    
    // Stockage du token
    localStorage.setItem("token", res.data.access_token);
    localStorage.setItem("username", res.data.username);
    axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.access_token}`;
    
    alert("Connexion réussie !");
    
    // Redirection vers la page principale
    window.location.href = "index.html";
    
  } catch (err) {
    alert("Identifiants invalides");
  }
});


