import React, { useState, useEffect, useMemo } from 'react';
import { Check, X, ChevronLeft, ChevronDown, ChevronUp, Plus, Edit3, Trash2, ExternalLink, FileText } from 'lucide-react';
import { JOB_STATUSES, POSTING_CHANNELS } from '../constants';
import InputField from './InputField';
import UrlField from './UrlField';
import { todayISO, isDeadlineLocked, validateJobDates, DEADLINE_OWNER } from '../utils/jobRules';

const JobModal = ({ isOpen, job, onClose, onSave, options, isSaving, candidates = [], isPageMode = false, canChangeDeadline = false, initialStatus = null }) => {
    // Prazo já gravado só é alterado ou retirado por quem o banco autoriza
    // (talents_can_change_job_deadline; a trava de verdade é o gatilho, migrations 073 e 074).
    const deadlineLocked = isDeadlineLocked(job, canChangeDeadline);
    const isNewJob = !job?.id;
    const [d, setD] = useState(() => {
        if (job?.id) {
            return { ...job, ...(initialStatus ? { status: initialStatus } : {}) };
        }
        return {
            title: '',
            code: '',
            company: '',
            city: '',
            interestArea: '',
            sector: '',
            position: '',
            function: '',
            status: 'Aberta',
            contractType: 'CLT',
            workModel: 'Presencial',
            vacancies: 1,
            priority: 'Média',
            description: '',
            requirements: '',
            benefits: '',
            salaryRange: '',
            workload: '',
            openingDate: todayISO(),
            deadline: '',
            recruiter: '',
            hiringManager: '',
            approvedBy: '',
            postingChannels: { selected: [], faculdade: '', agencia: '', outro: '' }
        };
    });
    const [showNewCompany, setShowNewCompany] = useState(false);
    const [newCompanyName, setNewCompanyName] = useState('');
    const [newCompanyCity, setNewCompanyCity] = useState('');
    const [showNewCity, setShowNewCity] = useState(false);
    const [newCityName, setNewCityName] = useState('');
    const [showNewSector, setShowNewSector] = useState(false);
    const [newSectorName, setNewSectorName] = useState('');
    const [showNewPosition, setShowNewPosition] = useState(false);
    const [newPositionName, setNewPositionName] = useState('');
    const [newPositionLevel, setNewPositionLevel] = useState('');
    const [showOptionalFields, setShowOptionalFields] = useState(false);

    // Setores, cargos e funções vêm de options (App já carrega do Supabase)
    const sectors = options?.sectors ?? [];
    const positions = options?.roles ?? [];
    const functions = options?.functions ?? [];

    // Inicialização do formulário apenas quando job ou isOpen mudam (evita reset ao escolher empresa/cidade)
    useEffect(() => {
        if (job?.id) {
            const pc = job.postingChannels;
            const postingChannels = pc && typeof pc === 'object'
                ? {
                    selected: Array.isArray(pc.selected) ? pc.selected : (pc.channels ? [...pc.channels] : []),
                    faculdade: pc.faculdade ?? '',
                    agencia: pc.agencia ?? '',
                    outro: pc.outro ?? ''
                }
                : { selected: [], faculdade: '', agencia: '', outro: '' };
            setD({ ...job, postingChannels, ...(initialStatus ? { status: initialStatus } : {}) });
        } else {
            setD({
                title: '', code: '', company: '', city: '', interestArea: '',
                sector: '', position: '', function: '',
                status: 'Aberta', contractType: 'CLT', workModel: 'Presencial',
                vacancies: 1, priority: 'Média',
                description: '', requirements: '', benefits: '', salaryRange: '',
                workload: '', openingDate: todayISO(), deadline: '', recruiter: '', hiringManager: '', approvedBy: '',
                postingChannels: { selected: [], faculdade: '', agencia: '', outro: '' }
            });
        }
        setShowNewCompany(false);
        setShowNewCity(false);
        setShowNewSector(false);
        setShowNewPosition(false);
        // Veio do seletor de status do cartão para marcar "Preenchida": já abre a seção onde ficam candidato e data de início.
        setShowOptionalFields(Boolean(job?.id && initialStatus));
    }, [job, isOpen, initialStatus]);

    const handleCreateCompany = async () => {
        if (!newCompanyName.trim()) {
            alert('Digite o nome da empresa');
            return;
        }
        try {
            const newCompany = {
                name: newCompanyName.trim(),
                city: newCompanyCity || '',
                createdAt: new Date().toISOString(),
                createdBy: options.user?.email || 'system'
            };
            // TODO: Migrar para Supabase
            console.log('Create company:', newCompany);
            setD({ ...d, company: newCompanyName.trim(), city: newCompanyCity || d.city });
            setShowNewCompany(false);
            setNewCompanyName('');
            setNewCompanyCity('');
            alert('Empresa criada com sucesso!');
        } catch (error) {
            console.error('Erro ao criar empresa:', error);
            alert('Erro ao criar empresa');
        }
    };

    const handleCreateCity = async () => {
        if (!newCityName.trim()) {
            alert('Digite o nome da cidade');
            return;
        }
        try {
            const newCity = {
                name: newCityName.trim(),
                createdAt: new Date().toISOString(),
                createdBy: options.user?.email || 'system'
            };
            // TODO: Migrar para Supabase
            console.log('Create city:', newCity);
            setD({ ...d, city: newCityName.trim() });
            setShowNewCity(false);
            setNewCityName('');
            alert('Cidade criada com sucesso!');
        } catch (error) {
            console.error('Erro ao criar cidade:', error);
            alert('Erro ao criar cidade');
        }
    };

    const handleCreateSector = async () => {
        if (!newSectorName.trim()) {
            alert('Digite o nome do setor');
            return;
        }
        const ok = options.onCreateSector ? await options.onCreateSector({ name: newSectorName.trim() }) : false;
        if (ok) {
            const current = (d.sector || '').split(',').map(x => x.trim()).filter(Boolean);
            const next = current.includes(newSectorName.trim()) ? current : [...current, newSectorName.trim()];
            setD({ ...d, sector: next.join(', ') });
            setShowNewSector(false);
            setNewSectorName('');
        }
    };

    const handleCreatePosition = async () => {
        if (!newPositionName.trim()) {
            alert('Digite o nome do cargo');
            return;
        }
        const ok = options.onCreatePosition ? await options.onCreatePosition({ name: newPositionName.trim(), level: newPositionLevel?.trim() || null }) : false;
        if (ok) {
            const current = (d.position || '').split(',').map(x => x.trim()).filter(Boolean);
            const next = current.includes(newPositionName.trim()) ? current : [...current, newPositionName.trim()];
            setD({ ...d, position: next.join(', ') });
            setShowNewPosition(false);
            setNewPositionName('');
            setNewPositionLevel('');
        }
    };

    // Auto-preenche cidade quando empresa muda
    useEffect(() => {
        if (d.company && !d.city) {
            const selectedCompany = (options?.companies ?? []).find(c => c.name === d.company);
            if (selectedCompany?.city) {
                setD(prev => ({ ...prev, city: selectedCompany.city }));
            }
        }
    }, [d.company, options?.companies]);

    // Buscar cidades únicas dos candidatos cadastrados
    const candidateCities = useMemo(() => {
        const citiesSet = new Set();
        candidates.forEach(c => {
            if (c.city && c.city.trim()) {
                citiesSet.add(c.city.trim());
            }
        });
        return Array.from(citiesSet).sort();
    }, [candidates]);

    // Buscar áreas de interesse únicas dos candidatos cadastrados
    const candidateInterestAreas = useMemo(() => {
        const areasSet = new Set();
        candidates.forEach(c => {
            if (c.interestAreas) {
                // interestAreas pode ser string separada por vírgula ou array
                const areas = typeof c.interestAreas === 'string'
                    ? c.interestAreas.split(',').map(a => a.trim()).filter(Boolean)
                    : Array.isArray(c.interestAreas) ? c.interestAreas : [];
                areas.forEach(area => {
                    if (area && area.trim()) {
                        areasSet.add(area.trim());
                    }
                });
            }
        });
        return Array.from(areasSet).sort();
    }, [candidates]);

    // Picker do candidato que preencheu a vaga (busca no banco)
    const [candSearch, setCandSearch] = useState('');
    const fillCandidates = useMemo(() => {
        const list = candidates.filter(c => !c.deletedAt);
        if (!candSearch.trim()) return list.slice(0, 50);
        const s = candSearch.toLowerCase();
        return list.filter(c => (c.fullName || '').toLowerCase().includes(s) || (c.email || '').toLowerCase().includes(s)).slice(0, 50);
    }, [candidates, candSearch]);

    if (!isOpen && !isPageMode) return null;

    // Lista de usuários para seleção de recrutador
    const availableRecruiters = options?.userRoles ?? [];

    const formContent = (
        <>
            <div className={`px-6 py-4 border-b border-border flex justify-between items-center bg-gray-50 dark:bg-gray-900/50 ${isPageMode ? 'rounded-t-xl' : ''}`}>
                <h3 className="font-bold text-xl text-foreground">{d.id ? 'Editar' : 'Nova'} Vaga</h3>
                <button onClick={onClose} className="text-muted-foreground hover:text-gray-700 dark:hover:text-white flex items-center gap-2">
                    {isPageMode ? <><ChevronLeft size={20} /> Voltar</> : <X size={20} />}
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
                {/* Campos Principais em Destaque */}
                <div className="space-y-4">
                    <h4 className="text-sm font-semibold text-muted-foreground border-b border-border pb-2">Informações Principais</h4>

                    {/* Título / Nome da vaga */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Título da vaga</label>
                        <input
                            type="text"
                            className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            placeholder="Ex.: Cargo - Empresa"
                            value={d.title || ''}
                            onChange={e => setD({ ...d, title: e.target.value })}
                        />
                        <p className="text-xs text-muted-foreground mt-1">Nome exibido na lista de vagas. Se vazio, será gerado a partir do cargo e empresa ao salvar.</p>
                    </div>

                    {/* Empresa */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Empresa *</label>
                        <div className="flex gap-2">
                            <select
                                className="flex-1 bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                value={d.company || ''}
                                onChange={e => setD({ ...d, company: e.target.value })}
                            >
                                <option value="">Selecione uma empresa...</option>
                                {(options?.companies ?? []).map(c => (
                                    <option key={c.id} value={c.name}>{c.name} {c.city ? `- ${c.city}` : ''}</option>
                                ))}
                            </select>
                            <button
                                onClick={() => setShowNewCompany(!showNewCompany)}
                                className="px-3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
                            >
                                <Plus size={16} className="inline mr-1" /> Nova
                            </button>
                        </div>
                        {showNewCompany && (
                            <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-900 border border-border rounded-lg space-y-2">
                                <input
                                    type="text"
                                    className="w-full bg-card border border-border p-2 rounded text-sm text-foreground outline-none focus:border-blue-500"
                                    placeholder="Nome da empresa/unidade"
                                    value={newCompanyName}
                                    onChange={e => setNewCompanyName(e.target.value)}
                                />
                                <select
                                    className="w-full bg-card border border-border p-2 rounded text-sm text-foreground outline-none focus:border-blue-500"
                                    value={newCompanyCity}
                                    onChange={e => setNewCompanyCity(e.target.value)}
                                >
                                    <option value="">Cidade (opcional)</option>
                                    {(options?.cities ?? []).map(c => (
                                        <option key={c.id} value={c.name}>{c.name}</option>
                                    ))}
                                </select>
                                <div className="flex gap-2">
                                    <button onClick={handleCreateCompany} className="flex-1 bg-blue-600 text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-blue-700">Criar</button>
                                    <button onClick={() => setShowNewCompany(false)} className="px-3 py-1.5 text-muted-foreground text-sm hover:text-gray-700 dark:hover:text-gray-200">Cancelar</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Cidade (auto-preenchida da empresa) */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Cidade *</label>
                        <div className="flex gap-2">
                            <select
                                className="flex-1 bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                value={d.city || ''}
                                onChange={e => setD({ ...d, city: e.target.value })}
                            >
                                <option value="">Selecione...</option>
                                {candidateCities.length > 0 && (
                                    <optgroup label="Cidades dos Candidatos">
                                        {candidateCities.map(city => (
                                            <option key={city} value={city}>{city}</option>
                                        ))}
                                    </optgroup>
                                )}
                                {(options?.cities ?? []).length > 0 && (
                                    <optgroup label="Cidades Cadastradas">
                                        {(options?.cities ?? []).map(c => (
                                            <option key={c.id} value={c.name}>{c.name}</option>
                                        ))}
                                    </optgroup>
                                )}
                            </select>
                            <button
                                onClick={() => setShowNewCity(!showNewCity)}
                                className="px-3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
                            >
                                <Plus size={16} className="inline mr-1" /> Nova
                            </button>
                        </div>
                        {showNewCity && (
                            <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-900 border border-border rounded-lg space-y-2">
                                <input
                                    type="text"
                                    className="w-full bg-card border border-border p-2 rounded text-sm text-foreground outline-none focus:border-blue-500"
                                    placeholder="Nome da cidade"
                                    value={newCityName}
                                    onChange={e => setNewCityName(e.target.value)}
                                />
                                <div className="flex gap-2">
                                    <button onClick={handleCreateCity} className="flex-1 bg-blue-600 text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-blue-700">Criar</button>
                                    <button onClick={() => setShowNewCity(false)} className="px-3 py-1.5 text-muted-foreground text-sm hover:text-gray-700 dark:hover:text-gray-200">Cancelar</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Setor (multi-seleção) */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Setor</label>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 items-center">
                            {sectors.map(s => {
                                const selectedNames = (d.sector || '').split(',').map(x => x.trim()).filter(Boolean);
                                const isChecked = selectedNames.includes(s.name);
                                return (
                                    <label key={s.id} className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => {
                                                const next = isChecked ? selectedNames.filter(n => n !== s.name) : [...selectedNames, s.name];
                                                setD({ ...d, sector: next.join(', ') });
                                            }}
                                            className="rounded border-input text-blue-600 focus:ring-blue-500"
                                        />
                                        <span>{s.name}</span>
                                    </label>
                                );
                            })}
                            <button
                                type="button"
                                onClick={() => setShowNewSector(!showNewSector)}
                                className="px-2 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-medium transition-colors whitespace-nowrap"
                            >
                                <Plus size={14} className="inline mr-1" /> Novo
                            </button>
                        </div>
                        {showNewSector && (
                            <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-900 border border-border rounded-lg space-y-2">
                                <input
                                    type="text"
                                    className="w-full bg-card border border-border p-2 rounded text-sm text-foreground outline-none focus:border-blue-500"
                                    placeholder="Nome do setor"
                                    value={newSectorName}
                                    onChange={e => setNewSectorName(e.target.value)}
                                />
                                <div className="flex gap-2">
                                    <button onClick={handleCreateSector} className="flex-1 bg-blue-600 text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-blue-700">Criar</button>
                                    <button onClick={() => setShowNewSector(false)} className="px-3 py-1.5 text-muted-foreground text-sm hover:text-gray-700 dark:hover:text-gray-200">Cancelar</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Cargo (multi-seleção) */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Cargo</label>
                        <div className="flex flex-wrap gap-x-4 gap-y-2 items-center">
                            {positions.map(p => {
                                const selectedNames = (d.position || '').split(',').map(x => x.trim()).filter(Boolean);
                                const isChecked = selectedNames.includes(p.name);
                                return (
                                    <label key={p.id} className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={isChecked}
                                            onChange={() => {
                                                const next = isChecked ? selectedNames.filter(n => n !== p.name) : [...selectedNames, p.name];
                                                setD({ ...d, position: next.join(', ') });
                                            }}
                                            className="rounded border-input text-blue-600 focus:ring-blue-500"
                                        />
                                        <span>{p.name}{p.level ? ` (${p.level})` : ''}</span>
                                    </label>
                                );
                            })}
                            <button
                                type="button"
                                onClick={() => setShowNewPosition(!showNewPosition)}
                                className="px-2 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-sm font-medium transition-colors whitespace-nowrap"
                            >
                                <Plus size={14} className="inline mr-1" /> Novo
                            </button>
                        </div>
                        {showNewPosition && (
                            <div className="mt-2 p-3 bg-gray-50 dark:bg-gray-900 border border-border rounded-lg space-y-2">
                                <input
                                    type="text"
                                    className="w-full bg-card border border-border p-2 rounded text-sm text-foreground outline-none focus:border-blue-500"
                                    placeholder="Nome do cargo"
                                    value={newPositionName}
                                    onChange={e => setNewPositionName(e.target.value)}
                                />
                                <input
                                    type="text"
                                    className="w-full bg-card border border-border p-2 rounded text-sm text-foreground outline-none focus:border-blue-500"
                                    placeholder="Nível (opcional, ex: Júnior, Pleno, Sênior)"
                                    value={newPositionLevel}
                                    onChange={e => setNewPositionLevel(e.target.value)}
                                />
                                <div className="flex gap-2">
                                    <button onClick={handleCreatePosition} className="flex-1 bg-blue-600 text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-blue-700">Criar</button>
                                    <button onClick={() => setShowNewPosition(false)} className="px-3 py-1.5 text-muted-foreground text-sm hover:text-gray-700 dark:hover:text-gray-200">Cancelar</button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Data de abertura e Prazo */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="job-opening-date" className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Data de Abertura *</label>
                            <input
                                id="job-opening-date"
                                type="date"
                                className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                value={d.openingDate || ''}
                                onChange={e => setD({ ...d, openingDate: e.target.value })}
                            />
                        </div>
                        <div>
                            <label htmlFor="job-deadline" className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Prazo para Preenchimento{isNewJob ? ' *' : ''}</label>
                            <input
                                id="job-deadline"
                                type="date"
                                className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:opacity-60 disabled:cursor-not-allowed"
                                value={d.deadline || ''}
                                onChange={e => setD({ ...d, deadline: e.target.value })}
                                disabled={deadlineLocked}
                                aria-describedby="job-deadline-help"
                            />
                            <p id="job-deadline-help" className="mt-1.5 text-xs text-muted-foreground">
                                {deadlineLocked
                                    ? `Só ${DEADLINE_OWNER} pode alterar ou retirar o prazo.`
                                    : canChangeDeadline
                                        ? 'Depois de gravado, só você altera ou retira o prazo.'
                                        : `Confira antes de salvar: depois de gravado, só ${DEADLINE_OWNER} altera ou retira o prazo.`}
                            </p>
                        </div>
                    </div>

                    {/* Observações */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Observações</label>
                        <textarea
                            className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 h-24 resize-none"
                            placeholder="Informações adicionais sobre a vaga..."
                            value={d.description || ''}
                            onChange={e => setD({ ...d, description: e.target.value })}
                        />
                    </div>

                    {/* Recrutador Responsável */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Recrutador Responsável</label>
                        <select
                            className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            value={d.recruiter || ''}
                            onChange={e => setD({ ...d, recruiter: e.target.value })}
                        >
                            <option value="">Selecione um recrutador...</option>
                            {availableRecruiters.map(u => (
                                <option key={u.email || u.id} value={u.email || ''}>{u.name || u.email || '—'}</option>
                            ))}
                        </select>
                    </div>

                    {/* Quem solicitou a abertura (somente leitura; preenchido ao criar a vaga) */}
                    {(d.id && d.requestedByUserId) && (
                        <div>
                            <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Quem solicitou a abertura</label>
                            <p className="text-sm text-muted-foreground bg-muted/50/50 border border-border rounded-lg px-2.5 py-2">
                                {(() => {
                                    const u = availableRecruiters.find(r => r.user_id === d.requestedByUserId);
                                    return u ? (u.name || u.email || '—') : (d.requestedByUserId ? 'Usuário do sistema' : '—');
                                })()}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">Usuário que criou a abertura da vaga no sistema (registrado automaticamente).</p>
                        </div>
                    )}

                    {/* Quem autorizou a abertura */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Quem autorizou a abertura</label>
                        <select
                            className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                            value={d.approvedBy || ''}
                            onChange={e => setD({ ...d, approvedBy: e.target.value })}
                        >
                            <option value="">Selecione quem autorizou...</option>
                            {availableRecruiters.map(u => (
                                <option key={u.email || u.id} value={u.email || ''}>{u.name || u.email || '—'}</option>
                            ))}
                        </select>
                        <p className="text-xs text-muted-foreground mt-1">Responsável pela solicitação e aprovação da vaga (não quem abre no sistema).</p>
                    </div>

                    {/* Onde a vaga será divulgada */}
                    <div>
                        <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Onde a vaga será divulgada</label>
                        <div className="flex flex-wrap gap-x-4 gap-y-2">
                            {POSTING_CHANNELS.map(ch => {
                                const selected = Array.isArray(d.postingChannels?.selected) ? d.postingChannels.selected : [];
                                const isChecked = selected.includes(ch.id);
                                return (
                                    <div key={ch.id} className="flex items-center gap-2 flex-wrap">
                                        <label className="flex items-center gap-1.5 text-sm text-muted-foreground cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => {
                                                    const next = isChecked ? selected.filter(x => x !== ch.id) : [...selected, ch.id];
                                                    setD({ ...d, postingChannels: { ...d.postingChannels, selected: next } });
                                                }}
                                                className="rounded border-input text-blue-600 focus:ring-blue-500"
                                            />
                                            <span>{ch.label}</span>
                                        </label>
                                        {ch.hasCustomText && isChecked && (
                                            <input
                                                type="text"
                                                placeholder={ch.customKey === 'faculdade' ? 'Ex: USP' : ch.customKey === 'agencia' ? 'Ex: Nome da agência' : 'Especifique'}
                                                className="ml-1 w-32 bg-background border border-border px-2 py-1 rounded text-sm text-foreground outline-none focus:border-blue-500"
                                                value={(d.postingChannels && d.postingChannels[ch.customKey]) || ''}
                                                onChange={e => setD({ ...d, postingChannels: { ...d.postingChannels, [ch.customKey]: e.target.value } })}
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Campos Opcionais Colapsados */}
                <div className="border-t border-border pt-4">
                    <button
                        onClick={() => setShowOptionalFields(!showOptionalFields)}
                        className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-gray-900 dark:hover:text-white transition-colors"
                    >
                        {showOptionalFields ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        Campos Opcionais
                    </button>

                    {showOptionalFields && (
                        <div className="mt-4 space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Código da Vaga</label>
                                    <input
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        placeholder="Ex: VAG-2024-001"
                                        value={d.code || ''}
                                        onChange={e => setD({ ...d, code: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Status</label>
                                    <select
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        value={d.status || 'Aberta'}
                                        onChange={e => setD({ ...d, status: e.target.value })}
                                    >
                                        {JOB_STATUSES.map(status => (
                                            <option key={status} value={status}>{status}</option>
                                        ))}
                                    </select>
                                </div>
                                {d.status === 'Preenchida' && (
                                    <div className="col-span-full bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 space-y-3">
                                        <p className="text-xs font-bold text-green-700 dark:text-green-400 uppercase">Preenchimento da vaga</p>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Candidato que preencheu *</label>
                                                <input
                                                    type="text"
                                                    placeholder="Buscar candidato no banco..."
                                                    value={candSearch}
                                                    onChange={e => setCandSearch(e.target.value)}
                                                    className="w-full bg-background border border-border p-2 rounded-lg text-sm text-foreground outline-none focus:border-green-500 mb-1.5"
                                                />
                                                <select
                                                    className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-green-500"
                                                    value={d.filledByCandidateId || ''}
                                                    onChange={e => setD({ ...d, filledByCandidateId: e.target.value })}
                                                >
                                                    <option value="">Selecione...</option>
                                                    {d.filledByCandidateId && !fillCandidates.find(c => c.id === d.filledByCandidateId) && (
                                                        <option value={d.filledByCandidateId}>{candidates.find(c => c.id === d.filledByCandidateId)?.fullName || 'Candidato selecionado'}</option>
                                                    )}
                                                    {fillCandidates.map(c => (
                                                        <option key={c.id} value={c.id}>{c.fullName}{c.email ? ` — ${c.email}` : ''}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Data de início *</label>
                                                <input
                                                    type="date"
                                                    className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-green-500"
                                                    value={d.filledStartDate || ''}
                                                    onChange={e => setD({ ...d, filledStartDate: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Área de Interesse</label>
                                    <select
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        value={d.interestArea || ''}
                                        onChange={e => setD({ ...d, interestArea: e.target.value })}
                                    >
                                        <option value="">Selecione...</option>
                                        {candidateInterestAreas.length > 0 && (
                                            <optgroup label="Áreas dos Candidatos">
                                                {candidateInterestAreas.map(area => (
                                                    <option key={area} value={area}>{area}</option>
                                                ))}
                                            </optgroup>
                                        )}
                                        {(options?.interestAreas ?? []).length > 0 && (
                                            <optgroup label="Áreas Cadastradas">
                                                {(options?.interestAreas ?? []).map(area => (
                                                    <option key={area.id} value={area.name}>{area.name}</option>
                                                ))}
                                            </optgroup>
                                        )}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Função</label>
                                    <select
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        value={d.function || ''}
                                        onChange={e => setD({ ...d, function: e.target.value })}
                                    >
                                        <option value="">Selecione...</option>
                                        {functions.map(f => (
                                            <option key={f.id} value={f.name}>{f.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Nº de Vagas</label>
                                    <input
                                        type="number"
                                        min="1"
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        value={d.vacancies || 1}
                                        onChange={e => setD({ ...d, vacancies: parseInt(e.target.value) || 1 })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Prioridade</label>
                                    <select
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        value={d.priority || 'Média'}
                                        onChange={e => setD({ ...d, priority: e.target.value })}
                                    >
                                        <option value="Alta">🔴 Alta</option>
                                        <option value="Média">🟡 Média</option>
                                        <option value="Baixa">🟢 Baixa</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Tipo de Contrato</label>
                                    <select
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        value={d.contractType || 'CLT'}
                                        onChange={e => setD({ ...d, contractType: e.target.value })}
                                    >
                                        <option value="CLT">CLT</option>
                                        <option value="PJ">PJ</option>
                                        <option value="Estágio">Estágio</option>
                                        <option value="Temporário">Temporário</option>
                                        <option value="Trainee">Trainee</option>
                                        <option value="Freelancer">Freelancer</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Modelo de Trabalho</label>
                                    <select
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        value={d.workModel || 'Presencial'}
                                        onChange={e => setD({ ...d, workModel: e.target.value })}
                                    >
                                        <option value="Presencial">Presencial</option>
                                        <option value="Híbrido">Híbrido</option>
                                        <option value="Remoto">Remoto</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Carga Horária</label>
                                    <input
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        placeholder="Ex: 44h semanais"
                                        value={d.workload || ''}
                                        onChange={e => setD({ ...d, workload: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Faixa Salarial</label>
                                    <input
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        placeholder="Ex: R$ 3.000 - R$ 5.000"
                                        value={d.salaryRange || ''}
                                        onChange={e => setD({ ...d, salaryRange: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Gestor Contratante</label>
                                    <input
                                        className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                                        placeholder="Nome do gestor"
                                        value={d.hiringManager || ''}
                                        onChange={e => setD({ ...d, hiringManager: e.target.value })}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Requisitos</label>
                                <textarea
                                    className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 h-24 resize-none"
                                    placeholder="Requisitos e qualificações..."
                                    value={d.requirements || ''}
                                    onChange={e => setD({ ...d, requirements: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1.5">Benefícios</label>
                                <textarea
                                    className="w-full bg-background border border-border p-2.5 rounded-lg text-sm text-foreground outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 h-20 resize-none"
                                    placeholder="VT, VR, Plano de Saúde..."
                                    value={d.benefits || ''}
                                    onChange={e => setD({ ...d, benefits: e.target.value })}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <div className="px-6 py-4 border-t border-border flex justify-end gap-2 bg-gray-50 dark:bg-gray-900/50">
                <button onClick={onClose} className="px-6 py-2 text-muted-foreground hover:text-gray-900 dark:hover:text-white transition-colors">Cancelar</button>
                <button
                    onClick={() => {
                        const company = (d.company || '').toString().trim();
                        const city = (d.city || '').toString().trim();
                        if (!company || !city) {
                            alert('Preencha os campos obrigatórios: Empresa e Cidade');
                            return;
                        }
                        const isFilled = (d.status || 'Aberta') === 'Preenchida';
                        if (isFilled && !d.filledByCandidateId) {
                            alert('Selecione o candidato do banco que preencheu a vaga.');
                            return;
                        }
                        if (isFilled && !d.filledStartDate) {
                            alert('Informe a data de início do candidato.');
                            return;
                        }
                        const dateError = validateJobDates(d, job);
                        if (dateError) {
                            alert(dateError);
                            return;
                        }
                        const toSave = { ...d, company, city };
                        // Prazo travado: grava sempre o que já está no banco, nunca o que veio do formulário.
                        if (deadlineLocked) toSave.deadline = job.deadline;
                        if (isFilled) {
                            toSave.filledAt = d.filledAt || new Date().toISOString();
                        } else {
                            toSave.filledByCandidateId = null;
                            toSave.filledStartDate = null;
                            toSave.filledAt = null;
                        }
                        if (!toSave.title && toSave.position && toSave.company) {
                            toSave.title = `${toSave.position} - ${toSave.company}`;
                        } else if (!toSave.title) {
                            toSave.title = `Vaga - ${toSave.company}`;
                        }
                        onSave(toSave);
                    }}
                    disabled={isSaving}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                    {isSaving ? 'Salvando...' : 'Salvar'}
                </button>
            </div>
        </>
    );

    if (isPageMode) {
        return (
            <div className="p-6 bg-background min-h-full">
                <div className="max-w-2xl mx-auto bg-card rounded-lg border border-border flex flex-col shadow-sm">
                    {formContent}
                </div>
            </div>
        );
    }
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="bg-card rounded-lg w-full max-w-2xl max-h-[90vh] border border-border flex flex-col shadow-2xl">
                {formContent}
            </div>
        </div>
    );
};

export default JobModal;
