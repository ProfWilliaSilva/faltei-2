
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
      detectSessionInUrl: true
    }
  }
);

const form = document.querySelector("#password-form");
const password = document.querySelector("#password");
const confirmation = document.querySelector("#confirm-password");
const button = document.querySelector("#save-button");
const status = document.querySelector("#status");

function showMessage(message, type = "") {
  status.textContent = message;
  status.className = type;
}

let sessionReady = false;

async function initialize() {
  // Aguarda o Supabase processar o link de convite
  // ou recuperação de senha presente na URL.
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    showMessage(
      "Não foi possível validar o link. Solicite um novo e-mail de acesso.",
      "error"
    );
    return;
  }

  if (!data.session) {
    showMessage(
      "Link inválido ou expirado. Solicite um novo link de recuperação.",
      "error"
    );
    return;
  }

  sessionReady = true;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  showMessage("");

  if (!sessionReady) {
    showMessage(
      "Não há uma sessão válida. Solicite um novo link.",
      "error"
    );
    return;
  }

  if (password.value.length < 8) {
    showMessage("A senha deve possuir pelo menos 8 caracteres.", "error");
    return;
  }

  if (password.value !== confirmation.value) {
    showMessage("As senhas informadas não são iguais.", "error");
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
      "Senha cadastrada com sucesso! Você será direcionado ao login.",
      "success"
    );

    await supabase.auth.signOut();

    setTimeout(() => {
      window.location.replace("./index.html");
    }, 2000);

  } catch (error) {
    showMessage(
      error.message || "Não foi possível atualizar a senha.",
      "error"
    );

    button.disabled = false;
    button.textContent = "Salvar nova senha";
  }
});

initialize();
