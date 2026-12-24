/**
 * Mapeadores Supabase (snake_case) → formato do app (camelCase)
 * Para jobs, companies, cities, sectors, positions, applications.
 */

export function mapJobFromSupabase(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    code: row.code,
    company: row.company,
    city: row.city,
    interestArea: row.interest_area,
    sector: row.sector,
    position: row.position,
    function: row.function,
    status: row.status ?? 'Aberta',
    contractType: row.contract_type,
    workModel: row.work_model,
    vacancies: row.vacancies ?? 1,
    priority: row.priority,
    description: row.description,
    requirements: row.requirements,
    benefits: row.benefits,
    salaryRange: row.salary_range,
    workload: row.workload,
    deadline: row.deadline,
    openingDate: row.opening_date ?? null,
    recruiter: row.recruiter,
    hiringManager: row.hiring_manager,
    approvedBy: row.approved_by ?? null,
    requestedByUserId: row.requested_by_user_id ?? null,
    filledByCandidateId: row.filled_by_candidate_id ?? null,
    filledStartDate: row.filled_start_date ?? null,
    filledAt: row.filled_at ?? null,
    postingChannels: row.posting_channels ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at ?? null
  };
}

export function mapCompanyFromSupabase(row) {
  if (!row) return null;
  return { id: row.id, name: row.name, city: row.city };
}

export function mapCityFromSupabase(row) {
  if (!row) return null;
  return { id: row.id, name: row.name };
}

export function mapSectorFromSupabase(row) {
  if (!row) return null;
  return { id: row.id, name: row.name };
}

export function mapPositionFromSupabase(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    level: row.level,
    levelId: row.level_id ?? null,
    activityAreaId: row.activity_area_id ?? null
  };
}

export function mapJobLevelFromSupabase(row) {
  if (!row) return null;
  return { id: row.id, name: row.name };
}

export function mapActivityAreaFromSupabase(row) {
  if (!row) return null;
  return { id: row.id, name: row.name };
}

export function mapApplicationFromSupabase(row) {
  if (!row) return null;
  return {
    id: row.id,
    candidateId: row.candidate_id,
    jobId: row.job_id,
    candidateName: row.candidate_name,
    candidateEmail: row.candidate_email,
    jobTitle: row.job_title,
    jobCompany: row.job_company,
    status: row.status ?? 'Inscrito',
    appliedAt: row.applied_at,
    lastActivity: row.last_activity,
    rating: row.rating ?? 0,
    closedAt: row.closed_at,
    closedReason: row.closed_reason,
    createdBy: row.created_by,
    createdAt: row.created_at,
    notes: Array.isArray(row.notes) ? row.notes : (row.notes ? [row.notes] : [])
  };
}

export function mapJobsFromSupabase(rows) {
  return (rows ?? []).map(mapJobFromSupabase).filter(Boolean);
}
export function mapCompaniesFromSupabase(rows) {
  return (rows ?? []).map(mapCompanyFromSupabase).filter(Boolean);
}
export function mapCitiesFromSupabase(rows) {
  return (rows ?? []).map(mapCityFromSupabase).filter(Boolean);
}
export function mapSectorsFromSupabase(rows) {
  return (rows ?? []).map(mapSectorFromSupabase).filter(Boolean);
}
export function mapPositionsFromSupabase(rows) {
  return (rows ?? []).map(mapPositionFromSupabase).filter(Boolean);
}
export function mapJobLevelsFromSupabase(rows) {
  return (rows ?? []).map(mapJobLevelFromSupabase).filter(Boolean);
}
export function mapActivityAreasFromSupabase(rows) {
  return (rows ?? []).map(mapActivityAreaFromSupabase).filter(Boolean);
}
export function mapApplicationsFromSupabase(rows) {
  return (rows ?? []).map(mapApplicationFromSupabase).filter(Boolean);
}

// --- Mappings ---

export function mapMappingFromSupabase(row) {
  if (!row) return null;
  return {
    id: row.id,
    candidateId: row.candidate_id,
    // Nome/e-mail vindos do join (loadMappings) — fallback quando a lista global
    // de candidatos ainda nao carregou.
    candidateName: row.candidate?.full_name ?? null,
    candidateEmail: row.candidate?.email ?? null,
    funcaoId: row.funcao_id ?? null,
    equipeId: row.equipe_id ?? null,
    especificacao: row.especificacao ?? null,
    nivel: row.nivel ?? 'interessante',
    cidadeIbge: row.cidade_ibge ?? null,
    // Legado (cargo = função + nível + pacote): só para exibir registros antigos.
    positionId: row.position_id,
    positionName: row.position_name,
    city: row.city,
    notes: row.notes,
    status: row.status ?? 'Ativo',
    mappedBy: row.mapped_by,
    mappedByName: row.mapped_by_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapMappingsFromSupabase(rows) {
  return (rows ?? []).map(mapMappingFromSupabase).filter(Boolean);
}

export function mappingToSupabase(d) {
  if (!d) return null;
  // "alternativa" não é valor de talents_mappings.nivel (ver utils/mappings.js):
  // o mapeamento fica "forte" e o marcador vai para rh_sucessao_externos.
  const row = {
    candidate_id: d.candidateId,
    funcao_id: d.funcaoId || null,
    equipe_id: d.equipeId || null,
    especificacao: d.especificacao?.trim() || null,
    nivel: d.nivel === 'alternativa' ? 'forte' : (d.nivel || 'interessante'),
    // Texto legível para quem ainda lê a coluna antiga.
    position_name: d.positionName ?? null,
    // Cidade estruturada (IBGE); vazia = qualquer cidade. city guarda "Nome/UF".
    cidade_ibge: d.cidadeIbge || null,
    city: d.cidadeIbge ? (d.city?.trim() || null) : null,
    notes: d.notes?.trim() || null,
    status: d.status ?? 'Ativo',
    mapped_by: d.mappedBy ?? null,
    mapped_by_name: d.mappedByName ?? null,
  };
  if (d.id) row.id = d.id;
  return row;
}

// --- Payloads app (camelCase) → Supabase (snake_case) para INSERT/UPDATE ---

export function jobToSupabase(d) {
  if (!d) return null;
  const row = {
    title: d.title,
    code: d.code ?? null,
    company: d.company,
    city: d.city ?? null,
    interest_area: d.interestArea ?? null,
    sector: d.sector ?? null,
    position: d.position ?? null,
    function: d.function ?? null,
    status: d.status ?? 'Aberta',
    contract_type: d.contractType ?? null,
    work_model: d.workModel ?? null,
    vacancies: d.vacancies ?? 1,
    priority: d.priority ?? null,
    description: d.description ?? null,
    requirements: d.requirements ?? null,
    benefits: d.benefits ?? null,
    salary_range: d.salaryRange ?? null,
    workload: d.workload ?? null,
    deadline: d.deadline || null,
    recruiter: d.recruiter ?? null,
    hiring_manager: d.hiringManager ?? null,
    approved_by: d.approvedBy ?? null,
    posting_channels: d.postingChannels ?? null,
    filled_by_candidate_id: d.filledByCandidateId ?? null,
    filled_start_date: d.filledStartDate || null,
    filled_at: d.filledAt ?? null
  };
  // Data de abertura é obrigatória no banco (não aceita vazio). Só vai no payload
  // quando preenchida: sem ela, o INSERT usa a data de hoje e o UPDATE não mexe.
  if (d.openingDate) row.opening_date = d.openingDate;
  if (d.id) row.id = d.id;
  // requested_by_user_id é preenchido pelo trigger no INSERT; não enviar no payload
  return row;
}

/**
 * Payload para trocar SÓ o status da vaga (seletor do cartão na lista).
 * Nunca passar um objeto parcial por jobToSupabase: ele manda null em todo campo
 * ausente e apaga o resto da vaga (prazo, cidade, descrição...).
 * Fora de "Preenchida", os campos de preenchimento são limpos, como no formulário.
 */
export function jobStatusPatch(status) {
  const patch = { status };
  if (status !== 'Preenchida') {
    patch.filled_by_candidate_id = null;
    patch.filled_start_date = null;
    patch.filled_at = null;
  }
  return patch;
}
