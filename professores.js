
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://kdaesgzbshbriuirtuvw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WMNvgjggOH1uRTJCrpf4Bg_F2HKyIKr";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const tbody = document.querySelector("#body");
const msg = document.querySelector("#msg");
const modal = document.querySelector("#modal");
const form = document.querySelector("#teacher-form");
const formMessage = document.querySelector("#form-message");
const saveButton = document.querySelector("#save-teacher");
const modalTitle = modal.querySelector("h2");
const modalDescription = modal.querySelector(".dialog > p");

const nameInput = document.querySelector("#full-name");
const emailInput = document.querySelector("#email");
const codeInput = document.querySelector("#employee-code");

let rows = [];
let mode = "create";
let editingId = null;
let busy = false;

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[c]);

function showMessage(text, success = false) {
  msg.textContent = text;
  msg.style.color = success ? "#027a48" : "#b42318";
}

async function getAdminSession() {
  const { data: { session }, error } = await supabase.auth.getSession();

  if (error || !session) {
    location.replace("./index.html");
    return null;
  }

  const { data: me, error: meError } = await supabase
    .from("profiles")
    .select("role,active")
    .eq("id", session.user.id)
    .maybeSingle();

  if (meError || !me || me.role !== "admin" || me.active !== true) {
    await supabase.auth.signOut();
    location.replace("./index.html");
    return null;
  }

  return session;
}

async function invokeAdmin(payload) {
  const session = await getAdminSession();

  if (!session) {
    throw new Error("Sessão administrativa não encontrada.");
  }

  const { data, error } = await supabase.functions.invoke(
    "gerenciar-professores",
    { body: payload }
  );

  if (error) {
    let detail = error.message;

    if (error.context && typeof error.context.json === "function") {
      try {
        const body = await error.context.json();
        detail = body.error || body.message || detail;
        if (body.details) detail += "\n" + body.details;
      } catch {}
    }

    throw new Error(detail);
  }

  if (!data?.success) {
    throw new Error(data?.error || "A operação não foi concluída.");
  }

  return data;
}

async function load() {
  tbody.innerHTML =
    '<tr><td colspan="5" class="empty">Carregando...</td></tr>';

  showMessage("");

  const session = await getAdminSession();
  if (!session) return;

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id,full_name,email,active")
    .eq("role", "teacher")
    .order("full_name");

  if (error) {
    tbody.innerHTML =
      '<tr><td colspan="5" class="empty">Falha ao carregar professores.</td></tr>';
    showMessage(error.message);
    return;
  }

  const ids = (profiles || []).map(p => p.id);
  let teachers = [];

  if (ids.length) {
    const result = await supabase
      .from("teachers")
      .select("id,employee_code")
      .in("id", ids);

    if (result.error) {
      showMessage(result.error.message);
      return;
    }

    teachers = result.data || [];
  }

  const codes = new Map(
    teachers.map(t => [t.id, t.employee_code || ""])
  );

  rows = (profiles || []).map(p => ({
    ...p,
    employee_code: codes.get(p.id) || ""
  }));

  render();
}

function render() {
  const q = document.querySelector("#search")
    .value.trim().toLowerCase();

  const found = rows.filter(p =>
    [p.full_name, p.email, p.employee_code]
      .some(v => String(v || "").toLowerCase().includes(q))
  );

  if (!found.length) {
    tbody.innerHTML =
      '<tr><td colspan="5" class="empty">Nenhum professor encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = found.map(p => `
    <tr>
      <td><strong>${esc(p.full_name)}</strong></td>
      <td>${esc(p.email)}</td>
      <td>${esc(p.employee_code || "—")}</td>
      <td>
        <span class="pill ${p.active ? "on" : "off"}">
          ${p.active ? "Ativo" : "Bloqueado"}
        </span>
      </td>
      <td>
        <div class="row-actions">
          <button type="button"
            class="btn-small btn-edit"
            data-action="edit"
            data-id="${esc(p.id)}">
            Editar
          </button>

          <button type="button"
            class="btn-small ${p.active ? "btn-block" : "btn-activate"}"
            data-action="toggle"
            data-id="${esc(p.id)}">
            ${p.active ? "Bloquear" : "Reativar"}
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

function openCreate() {
  mode = "create";
  editingId = null;
  form.reset();

  modalTitle.textContent = "Cadastrar professor";
  modalDescription.textContent =
    "Informe os dados do professor. Um convite de acesso será enviado para o e-mail cadastrado.";

  emailInput.readOnly = false;
  emailInput.classList.remove("readonly");

  nameInput.required = true;
  emailInput.required = true;

  saveButton.textContent = "Cadastrar e enviar convite";

  formMessage.textContent = "";
  formMessage.style.color = "#667085";

  modal.classList.add("open");
}

function openEdit(p) {
  mode = "edit";
  editingId = p.id;
  form.reset();

  nameInput.value = p.full_name || "";
  emailInput.value = p.email || "";
  codeInput.value = p.employee_code || "";

  // O administrador pode alterar o e-mail.
  emailInput.readOnly = false;
  emailInput.classList.remove("readonly");

  nameInput.required = true;
  emailInput.required = true;

  modalTitle.textContent = "Editar professor";
  modalDescription.textContent =
    "Atualize o nome, o e-mail de acesso e o código funcional do professor.";

  saveButton.textContent = "Salvar alterações";

  formMessage.textContent = "";
  formMessage.style.color = "#667085";

  modal.classList.add("open");
}

function closeModal() {
  if (!busy) {
    modal.classList.remove("open");
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const full_name = nameInput.value.trim();
  const email = emailInput.value.trim().toLowerCase();
  const employee_code = codeInput.value.trim() || null;

  formMessage.textContent = "";

  // Validações específicas do cadastro e da edição.
  if (!full_name || full_name.length > 150) {
    formMessage.textContent =
      "Informe um nome válido de até 150 caracteres.";
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    formMessage.textContent = "Informe um e-mail válido.";
    return;
  }

  if (employee_code && employee_code.length > 50) {
    formMessage.textContent = "Código funcional inválido.";
    return;
  }

  busy = true;
  saveButton.disabled = true;
  saveButton.textContent =
    mode === "edit" ? "Salvando..." : "Cadastrando...";

  try {
    let result;

    if (mode === "edit") {
      result = await invokeAdmin({
        action: "update",
        teacher_id: editingId,
        full_name,
        email,
        employee_code
      });
    } else {
      result = await invokeAdmin({
        action: "create",
        full_name,
        email,
        employee_code
      });
    }

    formMessage.style.color = "#166534";
    formMessage.textContent =
      result.message || "Operação concluída com sucesso.";

    await load();

    setTimeout(() => {
      modal.classList.remove("open");
      formMessage.textContent = "";
    }, 1500);

  } catch (err) {
    formMessage.style.color = "#b42318";
    formMessage.textContent =
      err.message || "Erro ao salvar os dados.";

  } finally {
    busy = false;
    saveButton.disabled = false;
    saveButton.textContent =
      mode === "edit" ? "Salvar alterações" : "Cadastrar e enviar convite";
  }
});

tbody.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");

  if (!button || busy) return;

  const p = rows.find(item => item.id === button.dataset.id);
  if (!p) return;

  if (button.dataset.action === "edit") {
    openEdit(p);
    return;
  }

  const activate = !p.active;
  const verb = activate ? "reativar" : "bloquear";

  if (!confirm(
    `Confirma ${verb} o acesso de ${p.full_name}? O histórico acadêmico será preservado.`
  )) {
    return;
  }

  busy = true;
  button.disabled = true;

  try {
    const result = await invokeAdmin({
      action: "set_active",
      teacher_id: p.id,
      active: activate
    });

    showMessage(result.message || "Situação atualizada.", true);
    await load();

  } catch (err) {
    showMessage(err.message || "Não foi possível alterar a situação.");

  } finally {
    busy = false;
  }
});

document.querySelector("#search").addEventListener("input", render);
document.querySelector("#refresh").addEventListener("click", load);
document.querySelector("#new").addEventListener("click", openCreate);
document.querySelector("#close").addEventListener("click", closeModal);

load();