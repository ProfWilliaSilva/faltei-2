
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
const importForm = document.querySelector("#diary-import-form");
const offeringSelect = document.querySelector("#offering-select");
const diaryFileInput = document.querySelector("#diary-file");
const diaryUploadButton = document.querySelector("#diary-upload-button");
const importStatus = document.querySelector("#import-status");

let currentTeacherId = null;
let teacherOfferings = [];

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
      teacher_id,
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
  teacherOfferings = offerings;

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
  renderOfferingOptions(validOfferings);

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


// =====================================================
// IMPORTAÇÃO DE DIÁRIO PDF
// =====================================================

function showImportStatus(message, type = "") {
  importStatus.textContent = message;
  importStatus.className = type;
}

function renderOfferingOptions(offerings) {
  const activeOfferings = offerings.filter(item => item.active === true);

  if (!activeOfferings.length) {
    offeringSelect.innerHTML =
      '<option value="">Nenhuma oferta ativa disponível</option>';
    offeringSelect.disabled = true;
    diaryUploadButton.disabled = true;
    return;
  }

  offeringSelect.disabled = false;
  diaryUploadButton.disabled = false;

  offeringSelect.innerHTML = `
    <option value="">Selecione uma unidade curricular</option>
    ${activeOfferings.map(item => {
      const ucName = item.curricular_units?.name || "UC sem nome";
      const className = item.classes?.name || "Turma sem nome";
      const code = item.curricular_units?.code
        ? ` (${item.curricular_units.code})`
        : "";
      return `<option value="${esc(item.id)}">${esc(ucName + code + " — " + className)}</option>`;
    }).join("")}
  `;
}

async function submitDiaryImport(event) {
  event.preventDefault();
  showImportStatus("");

  const offeringId = offeringSelect.value;
  const file = diaryFileInput.files?.[0];

  if (!offeringId) {
    showImportStatus("Selecione uma unidade curricular.", "error");
    return;
  }

  if (!file) {
    showImportStatus("Selecione um arquivo PDF.", "error");
    return;
  }

  if (!file.name.toLowerCase().endsWith(".pdf") ||
      (file.type && file.type !== "application/pdf")) {
    showImportStatus("Selecione um arquivo PDF válido.", "error");
    return;
  }

  if (file.size < 1 || file.size > 20 * 1024 * 1024) {
    showImportStatus("O arquivo deve ter até 20 MB e não pode estar vazio.", "error");
    return;
  }

  const {
    data: { session },
    error: sessionError
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    showImportStatus("Sua sessão expirou. Entre novamente no sistema.", "error");
    return;
  }

  const selectedOffering = teacherOfferings.find(item => item.id === offeringId);
  if (!selectedOffering ||
      selectedOffering.teacher_id !== currentTeacherId ||
      selectedOffering.active !== true) {
    showImportStatus("A oferta selecionada não está vinculada ao seu usuário.", "error");
    return;
  }

  const formData = new FormData();
  formData.append("offering_id", offeringId);
  formData.append("file", file);

  diaryUploadButton.disabled = true;
  diaryUploadButton.textContent = "Enviando...";
  showImportStatus("Enviando PDF ao Supabase...");

  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/diary-import`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${session.access_token}`,
          "apikey": SUPABASE_PUBLISHABLE_KEY
        },
        body: formData
      }
    );

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error || `Falha no envio (HTTP ${response.status}).`);
    }

    showImportStatus(
      `PDF enviado e registrado com sucesso.\n` +
      `Importação: ${result.import?.id || "não informado"}\n` +
      `Situação: ${result.import?.status || "não informada"}\n\n` +
      `Nenhuma frequência foi alterada.`,
      "success"
    );
    importForm.reset();
  } catch (error) {
    console.error("Erro ao enviar diário:", error);
    showImportStatus(error.message || "Não foi possível enviar o diário.", "error");
  } finally {
    diaryUploadButton.disabled = false;
    diaryUploadButton.textContent = "Enviar diário";
  }
}

importForm.addEventListener("submit", submitDiaryImport);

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
