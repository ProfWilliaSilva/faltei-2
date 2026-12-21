import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://kdaesgzbshbriuirtuvw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WMNvgjggOH1uRTJCrpf4Bg_F2HKyIKr";

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: "pkce"
    }
  }
);

const form = document.querySelector("#password-form");
const password = document.querySelector("#password");
const confirmation = document.querySelector("#confirm-password");
const button = document.querySelector("#save-button");
const status = document.querySelector("#status");

let sessionReady = false;
let initializing = false;

function showMessage(message, type = "") {
  status.textContent = message;
  status.className = type;
}

async function initialize() {
  if (initializing) return;
  initializing = true;

  try {
    const url = new URL(window.location.href);
    const params = url.searchParams;

    // Erros enviados diretamente pelo Supabase.
    const authError = params.get("error_description") ||
      params.get("error");

    if (authError) {
      throw new Error(
        params.get("error_code") === "otp_expired"
          ? "Este link expirou ou já foi utilizado. Solicite um novo link."
          : decodeURIComponent(authError.replace(/\+/g, " "))
      );
    }

    // Formato PKCE: ?code=...
    const code = params.get("code");

    if (code) {
      const { error } =
        await supabase.auth.exchangeCodeForSession(code);

      if (error) throw error;

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );
    }

    // Formato token_hash: ?token_hash=...&type=recovery
    const tokenHash = params.get("token_hash");
    const type = params.get("type");

    if (tokenHash && type) {
      const allowedTypes = ["recovery", "invite", "signup", "email"];

      if (!allowedTypes.includes(type)) {
        throw new Error("Tipo de link de autenticação inválido.");
      }

      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type
      });

      if (error) throw error;

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );
    }

    // Formato com tokens no fragmento da URL.
    const hashParams = new URLSearchParams(
      window.location.hash.substring(1)
    );

    const accessToken = hashParams.get("access_token");
    const refreshToken = hashParams.get("refresh_token");

    if (accessToken && refreshToken) {
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken
      });

      if (error) throw error;

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );
    }

    // Conferir a sessão final.
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (!data.session) {
      throw new Error(
        "Não foi possível validar o link. Solicite um novo e-mail."
      );
    }

    sessionReady = true;

    showMessage(
      "Link validado. Agora você pode cadastrar sua senha.",
      "success"
    );

  } catch (error) {
    console.error("Erro ao validar link:", error);

    showMessage(
      error.message ||
      "Link inválido ou expirado. Solicite um novo link.",
      "error"
    );

  } finally {
    initializing = false;
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (!sessionReady) {
    showMessage(
      "Não há uma sessão válida. Solicite um novo link.",
      "error"
    );
    return;
  }

  if (password.value.length < 8) {
    showMessage(
      "A senha deve possuir pelo menos 8 caracteres.",
      "error"
    );
    return;
  }

  if (password.value !== confirmation.value) {
    showMessage("As senhas não são iguais.", "error");
    return;
  }

  button.disabled = true;
  button.textContent = "Salvando...";

  try {
    const { error } = await supabase.auth.updateUser({
      password: password.value
    });

    if (error) throw error;

    showMessage(
      "Senha cadastrada com sucesso! Redirecionando para o login...",
      "success"
    );

    await supabase.auth.signOut();

    setTimeout(() => {
      window.location.replace("./index.html");
    }, 2000);

  } catch (error) {
    console.error("Erro ao atualizar senha:", error);

    showMessage(
      error.message || "Não foi possível atualizar a senha.",
      "error"
    );

    button.disabled = false;
    button.textContent = "Salvar nova senha";
  }
});

initialize();