// Modo demonstracao (?demo=especialista ou ?demo=gerente): dados de mentira em
// memoria, para testar as telas sem conta e sem gravar nada no banco.
// Imita as regras do banco: especialista so ve o que e dele.
(function () {
  const p = new URLSearchParams(location.search).get("demo");
  if (!p) return;

  const hoje = new Date();
  const d = (dias) => {
    const x = new Date(hoje); x.setDate(x.getDate() - dias);
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  };
  const agora = (min) => new Date(Date.now() - min * 60000).toISOString();
  const mes = d(0).slice(0, 7);

  const perfis = [
    { user_id: "u-ana", email: "ana@exemplo.test", nome: "Especialista Ana", nome_planilha: "ANA", nome_deep: "Especialista Ana", pasta_drive_id: "pasta-ana", papel: "especialista", ativo: true },
    { user_id: "u-bia", email: "bia@exemplo.test", nome: "Especialista Bia", nome_planilha: "BIA", nome_deep: "Especialista Bia", pasta_drive_id: "pasta-bia", papel: "especialista", ativo: true },
    { user_id: "u-caio", email: "caio@exemplo.test", nome: "Especialista Caio", nome_planilha: "CAIO", nome_deep: "Especialista Caio", pasta_drive_id: null, papel: "especialista", ativo: true },
    { user_id: "u-duda", email: "duda@exemplo.test", nome: "Especialista Duda", nome_planilha: "DUDA", nome_deep: "Especialista Duda", pasta_drive_id: "pasta-duda", papel: "especialista", ativo: true },
    { user_id: "u-eva", email: "eva@exemplo.test", nome: "Especialista Eva", nome_planilha: "EVA", nome_deep: "Especialista Eva", pasta_drive_id: "pasta-eva", papel: "especialista", ativo: true },
    { user_id: "u-gerente", email: "gerente@exemplo.test", nome: "Gerente Online", nome_planilha: null, nome_deep: null, pasta_drive_id: null, papel: "gerente", ativo: true },
  ];
  const eu = p === "gerente" || p === "admin" ? perfis[5] : perfis[0];
  if (p === "admin") eu.papel = "admin"; // ?demo=admin: visao da adm (Login do Deep em Pessoas e convites)

  const nomesLeads = ["Ana Souza", "Bruno Lima", "Carla Mendes", "Diego Rocha", "Elisa Prado", "Fabio Nunes", "Gabriela Reis", "Henrique Alves", "Isabela Costa", "Joao Pedro Martins", "Karen Duarte", "Leonardo Pires"];
  const etapas = ["Primeiro contato", "Em atendimento", "Reunião agendada", "Reunião realizada"];
  let pid = 1;
  const pendencias = [];
  const qtd = { "Especialista Ana": 7, "Especialista Bia": 3, "Especialista Caio": 12, "Especialista Duda": 0, "Especialista Eva": 5 };
  Object.entries(qtd).forEach(([resp, n], k) => {
    for (let i = 0; i < n; i++) {
      pendencias.push({
        id: pid++, responsavel: resp, deep_lead_id: String(900000 + pid),
        nome_lead: nomesLeads[(i + k * 3) % nomesLeads.length],
        telefone: "(51) 9" + String(81000000 + pid * 7919).slice(0, 4) + "-" + String(1000 + pid * 37).slice(-4),
        email: "lead" + pid + "@exemplo.test", documento: i % 3 === 0 ? "123.456.789-0" + (pid % 10) : null,
        entrada: d(2 + i * 3), etapa: etapas[(i + k) % etapas.length], foto_em: agora(42),
      });
    }
  });

  const avaliacoes = [];
  ["Especialista Ana", "Especialista Bia", "Especialista Caio", "Especialista Eva"].forEach((resp, k) => {
    for (let i = 0; i < 3 + k; i++) {
      const base = 6.2 + ((k * 7 + i * 3) % 25) / 10;
      const n = (x) => Math.min(10, Math.round((base + x) * 2) / 2);
      avaliacoes.push({ drive_file_id: "av" + k + i, pessoa_pasta: resp.split(" ")[1].toUpperCase(), responsavel: resp, data: d(1 + i * 4 + k),
        nome_doc: "Avaliação Comercial — " + resp.split(" ")[1] + " — Cliente " + (i + 1), link: null,
        geral: n(0), clareza: n(0.5), autoridade: n(0.3), dominio: n(1), estrutura: n(-0.2), conducao: n(-0.6) });
    }
  });

  // comissoes de mentira: 3 vendas por pessoa, 5 parcelas mensais cada
  const comissoes = [];
  let lin = 2;
  const fimMes = (k) => { const x = new Date(hoje.getFullYear(), hoje.getMonth() + k + 1, 0); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  perfis.forEach((pf, k) => {
    for (let v = 0; v < 3; v++) {
      const ini = -6 + v * 3, total = 4000 + 1500 * ((k + v) % 4);
      for (let i = 0; i < 5; i++) {
        const m = ini + i;
        const grupo = m < 0 ? "recebido" : m === 0 ? "a_receber" : (v === 2 && i === 4 && k % 2 === 0) ? "atrasado" : "a_receber";
        comissoes.push({ linha: lin++, email: pf.email, nome_planilha: pf.nome.toUpperCase(), venda_id: String(1100 + k * 10 + v), contrato: "B-3" + k + v + "-" + (1100 + k * 10 + v),
          data_venda: fimMes(ini - 1).slice(0, 8) + "12", valor_total: total, valor_parcela: total / 5, mes_pag: fimMes(m),
          status: { recebido: "PAGO", liberado: "LIBERADO - TS", a_receber: "À Pagar", atrasado: "À Pagar Inadimplente" }[grupo], grupo,
          vgv_venda: 1000000 + v * 250000, vgv_pessoa: v === 1 ? (1000000 + v * 250000) / 2 : 1000000 + v * 250000, papel_vgv: pf.papel === "admin" ? "gerente" : v === 1 ? "dupla" : "corretor" });
      }
    }
  });

  // tabela de vendas de MENTIRA (o demo e publico: nada de preco real aqui)
  const isoDemo = new Date().toISOString().slice(0, 10);
  const uDemo = (codigo, mod, preco, fr, planta, area) => ({ codigo, bloco: codigo[0], uh: codigo.slice(1), modalidade: mod, pne: false, ordem: 0,
    preco, entrada: preco * 0.2, anual: preco * 0.1, mensal: preco * 0.4 / 60, vista: { A: "Praça", B: "Jardim", C: "Vale" }[codigo[0]], andar: codigo[1] + "º andar",
    area_coberta: area, terraco: 0, area_total: area, fracoes: fr.map((n) => ({ n, valor: mod === "INTEGRAL" ? preco / fr.length : preco })), planta });
  const tabela_vendas = [{ id: "atual", mes: "Mês de demonstração", dados: { mes: "Mês de demonstração", data_tabela: isoDemo.slice(0, 8) + "01", data_atualizacao: isoDemo,
    condicao: "Entrada 20% · 4 anuais de 10% · 60 mensais (40%)", arquivos: {},
    unidades: [uDemo("A999", "INTEGRAL", 10000000, [1, 2, 3, 4], "plantas/planta_009.png", 120), uDemo("C999", "13 SEMANAS", 2000000, [1, 3], "plantas/planta_046.png", 80),
      uDemo("B999", "6 SEMANAS", 500000, [2, 3, 6], "plantas/planta_024.png", 53)] } }];

  const desempenho = [
    ["Especialista Ana", 58, 44, 9, 6, 410, 5, 1, 1850000],
    ["Especialista Bia", 47, 41, 7, 3, 150, 4, 0, 0],
    ["Especialista Caio", 52, 30, 6, 2, 95, 0, 1, 920000],
    ["Especialista Duda", 61, 61, 11, 8, 520, 9, 2, 3100000],
    ["Especialista Eva", 39, 31, 4, 1, 60, 2, 0, 0],
  ].map(([resp, leads, qual, reu, ant, min, grav, vendas, vgv]) => ({
    responsavel: resp, periodo: mes, foto_em: agora(42),
    dados: { leads, qualificados: qual, reunioes_deep: reu, reunioes_antigos: ant, minutos_antigos: min, gravacoes: grav, vendas, vgv },
  }));

  const reunioes_anteriores = [
    { id: "r1", user_id: "u-ana", nome_lead: "Roberto Farias", telefone_lead: "(51) 99812-3344", data_entrada_lead: "2025-08-14", data_reuniao: d(1), duracao_min: 45, proximo_passo: "Mandar simulação do bloco B até sexta", resumo: "Cliente antigo, voltou a ter interesse depois de vender um imóvel em Porto Alegre. Quer duas frações no bloco B.", status: "pendente", deep_status: "pendente", criado_em: agora(30) },
    { id: "r2", user_id: "u-ana", nome_lead: "Patricia Gomes", telefone_lead: "(11) 98877-6655", data_entrada_lead: "2025-11-02", data_reuniao: d(4), duracao_min: 30, proximo_passo: "Ligar dia 10", resumo: "Revisamos a simulação com o marido. Vão decidir até o fim do mês.", status: "enviado", linha_planilha: 1412, deep_status: "enviado", deep_note_id: "n-9", enviado_em: agora(3000), criado_em: agora(3100) },
    { id: "r5", user_id: "u-ana", nome_lead: "Fernanda Lopes", telefone_lead: "(48) 99123-0000", data_entrada_lead: d(0), data_reuniao: d(0), duracao_min: 40, proximo_passo: null, resumo: "Lead que entrou hoje pelo Instagram, reunião rápida de apresentação. Pediu tabela de valores.", status: "fora", deep_status: "enviado", deep_note_id: "n-10", deep_etapa: "Movido de Investigação para Reunião realizada", criado_em: agora(10) },
    { id: "r3", user_id: "u-duda", nome_lead: "Sergio Antunes", telefone_lead: "(51) 99000-1111", data_entrada_lead: "2026-02-20", data_reuniao: d(2), duracao_min: 60, proximo_passo: "Visita ao decorado no sábado", resumo: "Apresentação completa do empreendimento, gostou da vista do vale.", status: "enviado", linha_planilha: 1415, deep_status: "enviado", enviado_em: agora(1500), criado_em: agora(1600) },
    { id: "r4", user_id: "u-caio", nome_lead: "Marta Ribeiro", telefone_lead: "(51) 90000-0000", data_entrada_lead: "2026-05-11", data_reuniao: d(3), duracao_min: 25, proximo_passo: null, resumo: "Quer pensar mais. Retomar em janeiro.", status: "enviado", linha_planilha: 1416, deep_status: "erro", deep_erro: "Não achei o lead no Deep pelo telefone/e-mail informado. Confira o número com DDD (ou o e-mail) e lance de novo.", criado_em: agora(2000) },
  ];
  const relatorios_reuniao = [
    { id: "f1", user_id: "u-ana", nome_lead: "Lucas Ferreira", telefone_lead: "(11) 99876-5432", email_lead: "", data_reuniao: d(0), proximo_passo: "Mandar simulação do bloco B até sexta", feedback: "Casal de SP, vem pra Gramado em janeiro. Gostou das unidades com vista pro vale, pediu simulação com entrada de 20%.", status: "pendente", criado_em: agora(20) },
    { id: "f2", user_id: "u-ana", nome_lead: "Renata Campos", telefone_lead: "(51) 98765-1234", email_lead: "renata@exemplo.test", data_reuniao: d(2), proximo_passo: "Ligar dia 10", feedback: "Quer conversar com o marido antes. Achou o valor dentro do esperado.", status: "enviado", deep_note_id: "n-123", enviado_em: agora(2500), criado_em: agora(2600) },
    { id: "f3", user_id: "u-bia", nome_lead: "Paulo Henrique", telefone_lead: "(41) 99999-0000", email_lead: "", data_reuniao: d(1), proximo_passo: "", feedback: "Procurava apartamento para morar, não fração. Encerrar.", status: "erro", erro: "Lead não encontrado no Deep pelo telefone", criado_em: agora(1300) },
  ];
  const gravacoes = [
    { id: "g1", user_id: "u-ana", nome_lead: "Lucas Ferreira", data_reuniao: d(0), drive_file_id: "x1", nome_arquivo: d(0) + " - Lucas Ferreira.mp4", tamanho_bytes: 184000000, criado_em: agora(15) },
  ];
  const convites = perfis.map((x) => ({ email: x.email, nome: x.nome, nome_planilha: x.nome_planilha, nome_deep: x.nome_deep, pasta_drive_id: x.pasta_drive_id, papel: x.papel, liberado: true, criado_em: agora(9000) }));
  convites.push({ email: "novo@exemplo.test", nome: "Pessoa Nova", nome_planilha: "NOVA", nome_deep: "Pessoa Nova", pasta_drive_id: null, papel: "especialista", liberado: false, criado_em: agora(60) });
  const sincronizacoes = [
    { id: 1, etapa: "planilha_reunioes", ok: true, detalhe: "2 reuniões copiadas", rodou_em: agora(42) },
    { id: 2, etapa: "notas_deep", ok: false, detalhe: "1 relatório com erro: lead não encontrado", rodou_em: agora(42) },
    { id: 3, etapa: "pendencias_qualificacao", ok: true, detalhe: "27 leads sem qualificação", rodou_em: agora(42) },
    { id: 4, etapa: "desempenho", ok: true, detalhe: "5 especialistas, mês " + mes, rodou_em: agora(42) },
  ];

  // numeros por dia: espalha os totais do mes pelos dias (para testar a escolha de periodo)
  const desempenho_dia = [];
  const hojeD = new Date();
  desempenho.forEach((m) => {
    for (let i = 0; i < hojeD.getDate(); i++) {
      const dados = {};
      Object.entries(m.dados).forEach(([k, v]) => { dados[k] = Math.floor(v / hojeD.getDate()) + (i < v % hojeD.getDate() ? 1 : 0); });
      if (dados.vgv) dados.vgv = i === 0 ? m.dados.vgv : 0;
      desempenho_dia.push({ responsavel: m.responsavel, dia: d(hojeD.getDate() - 1 - i), dados, foto_em: m.foto_em });
    }
  });
  const T = { perfis, pendencias_qualificacao: pendencias, desempenho, desempenho_dia, qualificacoes: [], deep_logins: [], avisos_celular: [], avaliacoes, comissoes, tabela_vendas, reunioes_anteriores, relatorios_reuniao, gravacoes, convites, sincronizacoes };
  const gerente = eu.papel !== "especialista";
  const visivel = (tab, r) => {
    if (tab === "tabela_vendas") return true;
    if (tab === "comissoes") return eu.papel === "admin" || r.email === eu.email;
    if (gerente) return true;
    if (tab === "perfis") return r.user_id === eu.user_id;
    if (tab === "convites" || tab === "sincronizacoes") return false;
    if (tab === "qualificacoes" || tab === "deep_logins" || tab === "avisos_celular") return r.user_id === eu.user_id;
    if (tab === "pendencias_qualificacao" || tab === "desempenho" || tab === "desempenho_dia") return r.responsavel === eu.nome_deep;
    return r.user_id === eu.user_id;
  };
  const espera = (v) => new Promise((ok) => setTimeout(() => ok(JSON.parse(JSON.stringify(v))), 120));
  let seq = 100;
  const fotosDemo = {};

  window.API_DEMO = {
    demo: p,
    async sessao() { return { user: { id: eu.user_id, email: eu.email } }; },
    onAuth() {},
    async entrar() {}, async cadastrar() {}, async esqueci() {}, async reenviar() {}, async novaSenha() {},
    async conferirSenha(email, senha) { if (senha !== "demo1234") throw new Error("Invalid login credentials"); },
    async meuNome(novo) { eu.nome = novo; return espera(novo); },
    async enviarFoto(userId, blob) { fotosDemo[userId] = URL.createObjectURL(blob); eu.foto_em = new Date().toISOString(); return espera(eu.foto_em); },
    async removerFoto(userId) { delete fotosDemo[userId]; eu.foto_em = null; return espera(null); },
    async urlArquivoTabela() { throw new Error("No modo demonstração não há arquivo para baixar."); },
    async urlsFotos(ids) { const o = {}; ids.forEach((i) => { if (fotosDemo[i]) o[i] = fotosDemo[i]; }); return espera(o); },
    async sair() { location.href = location.pathname; },
    async listar(tab, o = {}) {
      let rows = (T[tab] || []).filter((r) => visivel(tab, r));
      Object.entries(o.igual || {}).forEach(([c, v]) => { rows = rows.filter((r) => r[c] === v); });
      Object.entries(o.desde || {}).forEach(([c, v]) => { rows = rows.filter((r) => (r[c] || "") >= v); });
      Object.entries(o.ate || {}).forEach(([c, v]) => { rows = rows.filter((r) => (r[c] || "") <= v); });
      if (o.ordem) {
        const [c, dir] = o.ordem;
        rows = rows.slice().sort((a, b) => ((a[c] ?? "") > (b[c] ?? "") ? 1 : -1) * (dir === "desc" ? -1 : 1));
      }
      if (o.limite) rows = rows.slice(0, o.limite);
      return espera(rows);
    },
    async inserir(tab, obj) {
      const row = { id: "n" + seq++, user_id: eu.user_id, status: "pendente", criado_em: new Date().toISOString(), ...obj };
      T[tab].push(row); return espera(row);
    },
    async ligarDeep(alvo, email, cifrada) {
      T.deep_logins = T.deep_logins.filter((r) => r.user_id !== alvo);
      T.deep_logins.push({ user_id: alvo, deep_email: email, senha_cifrada: cifrada, status: "conferindo", atualizado_em: new Date().toISOString() });
      return espera(true);
    },
    async desligarDeep(userId) { T.deep_logins = T.deep_logins.filter((r) => r.user_id !== userId); return espera(true); },
    async ligarAvisos(j, aparelho) {
      T.avisos_celular = T.avisos_celular.filter((r) => r.endpoint !== j.endpoint);
      T.avisos_celular.push({ endpoint: j.endpoint, user_id: eu.user_id, p256dh: j.keys.p256dh, auth: j.keys.auth, aparelho, criado_em: new Date().toISOString() });
      return espera(true);
    },
    async desligarAvisos(endpoint) { T.avisos_celular = T.avisos_celular.filter((r) => r.endpoint !== endpoint); return espera(true); },
    async apagar(tab, id) { T[tab] = T[tab].filter((r) => r.id !== id); return espera(true); },
    async atualizar(tab, chave, obj) {
      const [c, v] = Object.entries(chave)[0];
      T[tab].forEach((r) => { if (r[c] === v) Object.assign(r, obj); });
      return espera(true);
    },
    async gravarConvite(obj) {
      const i = T.convites.findIndex((c) => c.email === obj.email);
      if (i >= 0) Object.assign(T.convites[i], obj); else T.convites.push({ ...obj, criado_em: new Date().toISOString() });
      return espera(true);
    },
  };
})();
