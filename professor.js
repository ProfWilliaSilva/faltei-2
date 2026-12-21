
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// CONFIGURAÇÃO SUPABASE
const SUPABASE_URL = "https://kdaesgzbshbriuirtuvw.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_WMNvgjggOH1uRTJCrpf4Bg_F2HKyIKr";

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

// ELEMENTOS DA PÁGINA
const welcomeName = document.querySelector("#welcome-name");
const totalClasses = document.querySelector("#total-classes");
const totalUCs = document.querySelector("#total-ucs");
const totalStudents = document.querySelector("#total-students");

const classesContent = document.querySelector("#classes-content");
const unitsContent = document.querySelector("#units-content");
const statusBox = document.querySelector("#status");
const logoutButton = document.querySelector("#logout-button");

let currentTeacherId = null;

// PROTEÇÃO CONTRA HTML INDESEJADO
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// MENSAGENS
function showStatus(message, type = "") {
  statusBox.textContent = message;
  statusBox.className = type;
}

// VALIDAR SESSÃO E PERFIL
async function checkTeacher() {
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
    .select("id, full_name, role, active")
    .eq("id", session.user.id)
    .maybeSingle();

  if (
    error ||
    !profile ||
    profile.role !== "teacher" ||
    profile.active !== true
  ) {
    await supabase.auth.signOut();
    location.replace("./index.html");
    return false;
  }

  currentTeacherId = profile.id;

  welcomeName.textContent =
    `Olá, ${profile.full_name || "Professor(a)"}!`;

  return true;
}

// CARREGAR TURMAS E UNIDADES CURRICULARES
async function loadTeacherData() {
  classesContent.textContent = "Carregando turmas...";
  unitsContent.textContent = "Carregando unidades curriculares...";

  const { data, error } = await supabase
    .from("course_offerings")
    .select(`
      id,
      start_date,
      end_date,
      active,
      classes (
        id,
        name,
        start_date,
        end_date,
        active
      ),
      curricular_units (
        id,
        code,
        name,
        workload_hours,
        active
      )
    `)
    .eq("teacher_id", currentTeacherId)
    .order("start_date", { ascending: false });

  if (error) {
    console.error("Erro ao carregar ofertas:", error);

    classesContent.textContent =
      "Não foi possível carregar suas turmas.";

    unitsContent.textContent =
      "Não foi possível carregar as unidades curriculares.";

    showStatus(
      "Erro ao consultar os dados: " + error.message,
      "error"
    );

    return;
  }

  const offerings = data || [];

  // REMOVER RELACIONAMENTOS NULOS
  const validOfferings = offerings.filter(item =>
    item.classes && item.curricular_units
  );

  // TURMAS ÚNICAS
  const classesMap = new Map();

  validOfferings.forEach(item => {
    if (item.classes) {
      classesMap.set(item.classes.id, item.classes);
    }
  });

  const classes = Array.from(classesMap.values());

  // UNIDADES CURRICULARES ÚNICAS
  const unitsMap = new Map();

  validOfferings.forEach(item => {
    if (item.curricular_units) {
      unitsMap.set(
        item.curricular_units.id,
        item.curricular_units
      );
    }
  });

  const units = Array.from(unitsMap.values());

  // ATUALIZAR INDICADORES
  totalClasses.textContent = classes.length;
  totalUCs.textContent = units.length;

  // A contagem de alunos será implementada após validar
  // o acesso às matrículas no banco.
  totalStudents.textContent = "—";

  renderClasses(classes);
  renderUnits(validOfferings);

  showStatus("Dados carregados com sucesso.", "success");
}

// EXIBIR TURMAS
function renderClasses(classes) {
  if (!classes.length) {
    classesContent.textContent =
      "Nenhuma turma vinculada ao seu cadastro.";
    return;
  }

  classesContent.innerHTML = classes.map(item => `
    <div style="
      padding:15px;
      margin:12px 0;
      border:1px solid #e8edf4;
      border-radius:10px;
    ">
      <strong>${esc(item.name)}</strong>
      <p style="margin-bottom:0">
        Situação:
        ${item.active ? "Ativa" : "Inativa"}
      </p>
    </div>
  `).join("");
}

// EXIBIR UNIDADES CURRICULARES
function renderUnits(offerings) {
  if (!offerings.length) {
    unitsContent.textContent =
      "Nenhuma unidade curricular vinculada ao seu cadastro.";
    return;
  }

  unitsContent.innerHTML = offerings.map(item => {
    const uc = item.curricular_units;
    const turma = item.classes;

    return `
      <div style="
        padding:15px;
        margin:12px 0;
        border:1px solid #e8edf4;
        border-radius:10px;
      ">
        <strong>${esc(uc.name)}</strong>

        <p>
          Código: ${esc(uc.code || "Não informado")}
        </p>

        <p>
          Turma: ${esc(turma.name)}
        </p>

        <p>
          Carga horária: ${esc(uc.workload_hours ?? "—")} horas
        </p>

        <p>
          Oferta: ${item.active ? "Ativa" : "Inativa"}
        </p>
      </div>
    `;
  }).join("");
}

// ENCERRAR SESSÃO
logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;

  await supabase.auth.signOut();

  location.replace("./index.html");
});

// INICIALIZAÇÃO
async function init() {
  showStatus("");

  const authorized = await checkTeacher();

  if (!authorized) return;

  await loadTeacherData();
}

init();
