import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// Configure estes dois valores antes de publicar no GitHub Pages.
// Use a URL do projeto e a chave PUBLISHABLE (sb_publishable_...) do Supabase.
// Nunca coloque a chave SECRET ou SERVICE_ROLE neste arquivo.
const SUPABASE_URL = "https://kdaesgzbshbriuirtuvw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "Csb_publishable_WMNvgjggOH1uRTJCrpf4Bg_F2HKyIKr";

const statusBox = document.querySelector("#status");
const form = document.querySelector("#login-form");
const loginButton = document.querySelector("#login-button");
const passwordInput = document.querySelector("#password");

function showStatus(message, type = "") {
  statusBox.textContent = message;
  statusBox.className = `status ${type}`;
}

if (SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_WMNvgjggOH1uRTJCrpf4Bg_F2HKyIKr")) {
  showStatus("Configure a chave Publishable do Supabase no arquivo app.js antes de testar.", "error");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

document.querySelector("#toggle-password").addEventListener("click", (event) => {
  const showing = passwordInput.type === "text";
  passwordInput.type = showing ? "password" : "text";
  event.currentTarget.textContent = showing ? "Mostrar" : "Ocultar";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showStatus("");

  const email = document.querySelector("#email").value.trim().toLowerCase();
  const password = passwordInput.value;

  loginButton.disabled = true;
  loginButton.classList.add("loading");

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;

    const userId = data.user.id;
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name, role, active")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile || profile.active !== true) {
      await supabase.auth.signOut();
      throw new Error("Seu perfil não está ativo. Entre em contato com o administrador.");
    }

    if (profile.role !== "admin") {
      await supabase.auth.signOut();
      throw new Error("Esta primeira versão está liberada somente para administradores.");
    }

    // Área administrativa inicial: manteremos a sessão e avançaremos para o painel.
    sessionStorage.setItem("faltei_user_name", profile.full_name || "");
    window.location.href = "./painel.html";
  } catch (error) {
    showStatus(traduzirErro(error.message), "error");
  } finally {
    loginButton.disabled = false;
    loginButton.classList.remove("loading");
  }
});

document.querySelector("#forgot-password").addEventListener("click", async () => {
  const email = document.querySelector("#email").value.trim().toLowerCase();
  if (!email) {
    showStatus("Informe seu e-mail no campo acima para receber as instruções.", "error");
    return;
  }

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${window.location.pathname.replace(/[^/]*$/, "")}redefinir-senha.html`
    });
    if (error) throw error;
    showStatus("Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.", "success");
  } catch (error) {
    showStatus(traduzirErro(error.message), "error");
  }
});

function traduzirErro(message = "") {
  const text = message.toLowerCase();
  if (text.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (text.includes("email not confirmed")) return "Confirme seu e-mail antes de entrar.";
  if (text.includes("fetch")) return "Não foi possível conectar ao Supabase. Verifique sua conexão e configuração.";
  return message || "Não foi possível entrar. Tente novamente.";
}
