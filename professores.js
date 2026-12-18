
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// CONFIGURAÇÃO SUPABASE
const SUPABASE_URL = "https://kdaesgzbshbriuirtuvw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WMNvgjggOH1uRTJCrpf4Bg_F2HKyIKr";

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

const tbody = document.querySelector("#body");
const msg = document.querySelector("#msg");
const modal = document.querySelector("#modal");

let rows = [];
let submitting = false;

// PROTEÇÃO CONTRA HTML INDESEJADO
const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

// MENSAGENS
function showMessage(text, success = false) {
  msg.textContent = text;
  msg.style.color = success ? "#027a48" : "#b42318";
}

// VERIFICAR ADMINISTRADOR
async function checkAdmin() {
  const {
    data: { session },
    error: sessionError
  } = await supabase.auth.getSession();

  if (sessionError || !session) {
    location.replace("./index.html");
    return false;
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, active")
    .eq("id", session.user.id)
    .maybeSingle();

  if (
    error ||
    !profile ||
    profile.role !== "admin" ||
    profile.active !== true
  ) {
    await supabase.auth.signOut();
    location.replace("./index.html");
    return false;
  }

  return true;
}

// CARREGAR PROFESSORES
async function load() {
  tbody.innerHTML =
    '<tr><td colspan="4" class="empty">Carregando...</td></tr>';

  showMessage("");

  if (!(await checkAdmin())) return;

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, active")
    .eq("role", "teacher")
    .order("full_name");

  if (error) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="empty">Falha ao carregar professores.</td></tr>';

    showMessage(error.message);
    return;
  }

  const ids = (profiles || []).map(item => item.id);

  let teachers = [];

  if (ids.length > 0) {
    const { data, error: teacherError } = await supabase
      .from("teachers")
      .select("id, employee_code")
      .in("id", ids);

    if (teacherError) {
      showMessage(teacherError.message);
      return;
    }

    teachers = data || [];
  }

  const codes = new Map(
    teachers.map(item => [item.id, item.employee_code])
  );

  rows = (profiles || []).map(profile => ({
    ...profile,
    employee_code: codes.get(profile.id) || ""
  }));

  render();
}

// EXIBIR LISTAGEM
function render() {
  const search = document
    .querySelector("#search")
    .value.trim()
    .toLowerCase();

  const filtered = rows.filter(item =>
    [
      item.full_name,
      item.email,
      item.employee_code
    ].some(value =>
      String(value || "").toLowerCase().includes(search)
    )
  );

  if (!filtered.length) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="empty">Nenhum professor encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(item => `
    <tr>
      <td><b>${esc(item.full_name)}</b></td>
      <td>${esc(item.email)}</td>
      <td>${esc(item.employee_code || "—")}</td>
      <td>
        <span class="pill ${item.active ? "on" : "off"}">
          ${item.active ? "Ativo" : "Inativo"}
        </span>
      </td>
    </tr>
  `).join("");
}

// ABRIR FORMULÁRIO
function openModal() {
  document.querySelector("#teacher-form").reset();
  showMessage("");
  modal.classList.add("open");
}

// FECHAR FORMULÁRIO
function closeModal() {
  if (submitting) return;
  modal.classList.remove("open");
}

// CADASTRAR PROFESSOR
async function registerTeacher(event) {
  event.preventDefault();

  if (submitting) return;

  const fullName = document
    .querySelector("#full-name")
    .value.trim();

  const email = document
    .querySelector("#email")
    .value.trim()
    .toLowerCase();

  const employeeCode = document
    .querySelector("#employee-code")
    .value.trim();

  const button = document.querySelector("#save-teacher");
  const feedback = document.querySelector("#form-message");

  feedback.textContent = "";

  if (!fullName || !email) {
    feedback.textContent = "Preencha o nome e o e-mail.";
    return;
  }

  submitting = true;
  button.disabled = true;
  button.textContent = "Enviando convite...";

  try {
    // Confirma a sessão antes de chamar a Edge Function.
    const {
      data: { session },
      error: sessionError
    } = await supabase.auth.getSession();

    if (sessionError || !session) {
      throw new Error("Sua sessão expirou. Entre novamente no portal.");
    }

    // Chamada autenticada: o SDK envia o JWT da sessão.
    const { data, error } = await supabase.functions.invoke(
      "gerenciar-professores",
      {
        body: {
          full_name: fullName,
          email: email,
          employee_code: employeeCode || null
        }
      }
    );

    if (error) {
      let details = error.message;

      if (error.context) {
        try {
          const response = await error.context.json();
          details = response.error || response.message || details;
        } catch {
          // Mantém a mensagem original.
        }
      }

      throw new Error(details);
    }

    if (!data || data.success !== true) {
      throw new Error(data?.error || "Não foi possível cadastrar o professor.");
    }

    feedback.style.color = "#027a48";
    feedback.textContent =
      data.message || "Professor cadastrado com sucesso!";

    document.querySelector("#teacher-form").reset();

    await load();

    setTimeout(() => {
      modal.classList.remove("open");
      feedback.textContent = "";
    }, 1800);

  } catch (error) {
    console.error("Erro no cadastro:", error);

    feedback.style.color = "#b42318";
    feedback.textContent = error.message ||
      "Erro ao cadastrar professor.";

  } finally {
    submitting = false;
    button.disabled = false;
    button.textContent = "Cadastrar e enviar convite";
  }
}

// EVENTOS
document.querySelector("#search").addEventListener("input", render);

document.querySelector("#refresh").addEventListener("click", load);

document.querySelector("#new").addEventListener("click", openModal);

document.querySelector("#close").addEventListener("click", closeModal);

document
  .querySelector("#teacher-form")
  .addEventListener("submit", registerTeacher);

// INICIALIZAÇÃO
load();
