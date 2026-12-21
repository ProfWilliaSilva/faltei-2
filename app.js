import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// ======================================================
// CONFIGURAÇÃO SUPABASE
// ======================================================

const SUPABASE_URL = "https://kdaesgzbshbriuirtuvw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WMNvgjggOH1uRTJCrpf4Bg_F2HKyIKr";

const BASE_URL = "https://profwilliasilva.github.io/faltei-2/";
const RESET_PASSWORD_URL = `${BASE_URL}redefinir-senha.html`;

// ======================================================
// ELEMENTOS DA TELA
// ======================================================

const statusBox = document.querySelector("#status");
const form = document.querySelector("#login-form");
const loginButton = document.querySelector("#login-button");
const passwordInput = document.querySelector("#password");
const emailInput = document.querySelector("#email");
const togglePassword = document.querySelector("#toggle-password");
const forgotPassword = document.querySelector("#forgot-password");

// ======================================================
// MENSAGENS
// ======================================================

function showStatus(message, type = "") {
  if (!statusBox) return;

  statusBox.textContent = message;
  statusBox.className = `status ${type}`;
}

function traduzirErro(message = "") {
  const text = message.toLowerCase();

  if (text.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos.";
  }

  if (text.includes("email not confirmed")) {
    return "Confirme seu e-mail antes de entrar.";
  }

  if (text.includes("user not found")) {
    return "Usuário não encontrado.";
  }

  if (text.includes("too many requests")) {
    return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
  }

  if (text.includes("fetch")) {
    return "Não foi possível conectar ao Supabase. Verifique sua conexão.";
  }

  return message || "Não foi possível concluir a operação.";
}

// ======================================================
// CLIENTE SUPABASE
// ======================================================

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce"
    }
  }
);

// ======================================================
// MOSTRAR / OCULTAR SENHA
// ======================================================

if (togglePassword) {
  togglePassword.addEventListener("click", event => {
    const showing = passwordInput.type === "text";

    passwordInput.type = showing ? "password" : "text";

    event.currentTarget.textContent =
      showing ? "Mostrar" : "Ocultar";
  });
}

// ======================================================
// LOGIN
// ======================================================

if (form) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    showStatus("");

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
      showStatus("Informe seu e-mail e sua senha.", "error");
      return;
    }

    loginButton.disabled = true;
    loginButton.classList.add("loading");

    try {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      const userId = data.user.id;

      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("id, full_name, role, active")
          .eq("id", userId)
          .maybeSingle();

      if (profileError) throw profileError;

      if (!profile) {
        await supabase.auth.signOut();

        throw new Error(
          "Perfil não encontrado. Entre em contato com o administrador."
        );
      }

      if (profile.active !== true) {
        await supabase.auth.signOut();

        throw new Error(
          "Seu acesso está bloqueado. Entre em contato com o administrador."
        );
      }

      // Administrador
      if (profile.role === "admin") {
        sessionStorage.setItem(
          "faltei_user_name",
          profile.full_name || ""
        );

        window.location.href = "./painel.html";
        return;
      }

      // Professor
      if (profile.role === "teacher") {
        sessionStorage.setItem(
          "faltei_user_name",
          profile.full_name || ""
        );

        window.location.href = "./professor.html";
        return;
      }

      // Outros perfis não autorizados nesta versão.
      await supabase.auth.signOut();

      throw new Error(
        "Seu perfil não possui acesso a esta versão do portal."
      );

    } catch (error) {
      console.error("Erro no login:", error);

      showStatus(
        traduzirErro(error.message),
        "error"
      );

    } finally {
      loginButton.disabled = false;
      loginButton.classList.remove("loading");
    }
  });
}

// ======================================================
// RECUPERAÇÃO DE SENHA
// ======================================================

if (forgotPassword) {
  forgotPassword.addEventListener("click", async () => {
    const email = emailInput.value.trim().toLowerCase();

    if (!email) {
      showStatus(
        "Informe seu e-mail no campo acima para receber as instruções.",
        "error"
      );

      emailInput.focus();
      return;
    }

    forgotPassword.disabled = true;

    try {
      const { error } =
        await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: RESET_PASSWORD_URL
        });

      if (error) throw error;

      showStatus(
        "Se o e-mail estiver cadastrado, você receberá as instruções para redefinir sua senha. Verifique também a caixa de spam.",
        "success"
      );

    } catch (error) {
      console.error("Erro ao solicitar recuperação:", error);

      showStatus(
        traduzirErro(error.message),
        "error"
      );

    } finally {
      forgotPassword.disabled = false;
    }
  });
}