// Águias Online (App do Time Online) - Laje de Pedra
// Front-end estatico (GitHub Pages). Dados no Supabase, protegidos por RLS:
// cada especialista ve so o que e dele; gerente ve tudo.
// A "ponte" (script no PC) leva reunioes para a planilha, feedbacks para o
// Deep e traz as pendencias de qualificacao e os numeros de desempenho.
(function () {
  "use strict";
  const C = window.APP_CONFIG;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const hojeISO = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const mesAtual = () => hojeISO().slice(0, 7);
  const fimDoMes = (ym) => { const [y, m] = ym.split("-").map(Number); return ym + "-" + pad(new Date(y, m, 0).getDate()); };
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const nomeMes = (ym) => MESES[Number(ym.slice(5, 7)) - 1] + "/" + ym.slice(0, 4);
  const fmtData = (iso) => (iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) : "");
  const fmtNum = (n) => Number(n || 0).toLocaleString("pt-BR");
  const fmtMoeda = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const fmtTam = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? Math.round(b / 1e6) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB");
  const fmtQuando = (ts) => {
    if (!ts) return "";
    const min = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
    if (min < 1) return "agora há pouco";
    if (min < 60) return "há " + min + " min";
    if (min < 24 * 60) return "há " + Math.round(min / 60) + " h";
    return new Date(ts).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  };
  // e-mail digitado no celular: o corretor do teclado pode por acento ("emissão"), maiuscula,
  // espaco ou caractere invisivel. Login de 01/12/2026 falhou no celular por isso.
  const limparEmail = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, "").toLowerCase();
  // atributos para o teclado do celular nao mexer no que foi digitado
  const SEM_CORRETOR = ' autocapitalize="none" autocorrect="off" spellcheck="false"';
  const iniciais = (n) => String(n || "?").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("") || "?";
  // foto redonda da pessoa (ou as iniciais, se ainda nao tiver foto)
  function avatarHtml(nome, url, tam) {
    const est = 'style="width:' + tam + "px;height:" + tam + "px;font-size:" + Math.round(tam * 0.4) + 'px"';
    return url ? '<img class="avatar" src="' + esc(url) + '" alt="" ' + est + ">"
      : '<span class="avatar avatar-ini" ' + est + ">" + esc(iniciais(nome)) + "</span>";
  }
  const primeiroNome = (n) => String(n || "").trim().split(/\s+/)[0];
  const soDigitos = (s) => String(s || "").replace(/\D/g, "");

  const RESULTADOS = {
    interessado: "Interessado",
    negociacao: "Em negociação",
    follow_up: "Retomar contato",
    sem_interesse: "Sem interesse",
    nao_compareceu: "Não compareceu",
    outro: "Outro",
  };
  const DESEMPENHO = [
    ["leads", "Leads recebidos"],
    ["qualificados", "Leads qualificados"],
    ["em_branco", "Leads com Assertiva em branco"],
    ["reunioes_deep", "Reuniões realizadas (Deep)"],
    ["reunioes_antigos", "Reuniões com clientes antigos"],
    ["minutos_antigos", "Minutos com clientes antigos"],
    ["gravacoes", "Gravações no Drive"],
    ["vendas", "Vendas"],
    ["vgv", "VGV vendido", fmtMoeda],
  ];
  const ETAPAS_PONTE = {
    planilha_reunioes: "Reuniões de período anterior → planilha",
    notas_deep: "Resumos e feedbacks → Deep",
    logins_deep: "Logins do Deep (conferência)",
    comissoes: "Comissões (planilha de controle)",
    tabela_vendas: "Tabela de vendas do mês",
    avaliacoes: "Avaliações de atendimento (Drive)",
    qualificacoes_deep: "Qualificações → Deep",
    pendencias_qualificacao: "Falta qualificar (Deep)",
    desempenho: "Números de desempenho",
  };

  // ------------------------------------------------------------------
  // Acesso aos dados (real = Supabase; demo = demo.js)
  // ------------------------------------------------------------------
  function criarApiReal() {
    const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" },
    });
    const volta = location.origin + location.pathname;
    const chk = (r) => { if (r.error) throw r.error; return r.data; };
    return {
      sb,
      async sessao() { return chk(await sb.auth.getSession()).session; },
      onAuth(cb) { sb.auth.onAuthStateChange((ev, s) => cb(ev, s)); },
      async entrar(email, senha) { chk(await sb.auth.signInWithPassword({ email, password: senha })); },
      async cadastrar(email, senha) { return chk(await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: volta } })); },
      async esqueci(email) { chk(await sb.auth.resetPasswordForEmail(email, { redirectTo: volta })); },
      async reenviar(email) { chk(await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: volta } })); },
      // atual: o projeto exige a senha atual para trocar (fora do link de "esqueci a senha")
      async novaSenha(senha, atual) { chk(await sb.auth.updateUser(atual ? { password: senha, current_password: atual } : { password: senha })); },
      async conferirSenha(email, senha) { chk(await sb.auth.signInWithPassword({ email, password: senha })); },
      async meuNome(novo) { return chk(await sb.rpc("atualizar_meu_nome", { novo })); },
      async enviarFoto(userId, blob) {
        chk(await sb.storage.from("fotos").upload(userId + ".jpg", blob, { upsert: true, contentType: "image/jpeg", cacheControl: "60" }));
        return chk(await sb.rpc("atualizar_minha_foto", { tem: true }));
      },
      async removerFoto(userId) {
        chk(await sb.storage.from("fotos").remove([userId + ".jpg"]));
        return chk(await sb.rpc("atualizar_minha_foto", { tem: false }));
      },
      async urlArquivoTabela(caminho, nome) {
        const r = chk(await sb.storage.from("tabela").createSignedUrl(caminho, 600, { download: nome }));
        return r.signedUrl;
      },
      async urlsFotos(ids) {
        if (!ids.length) return {};
        const r = chk(await sb.storage.from("fotos").createSignedUrls(ids.map((i) => i + ".jpg"), 3600));
        const out = {};
        r.forEach((x, k) => { if (x && x.signedUrl) out[ids[k]] = x.signedUrl; });
        return out;
      },
      async sair() { await sb.auth.signOut(); location.href = volta; },
      async listar(tab, o = {}) {
        // pagina de 1000 em 1000 (limite do servidor) ate acabar ou chegar no limite pedido
        const max = o.limite || 20000;
        const out = [];
        for (let de = 0; de < max; de += 1000) {
          let q = sb.from(tab).select("*");
          for (const [c, v] of Object.entries(o.igual || {})) q = q.eq(c, v);
          for (const [c, v] of Object.entries(o.desde || {})) q = q.gte(c, v);
          for (const [c, v] of Object.entries(o.ate || {})) q = q.lte(c, v);
          if (o.ordem) q = q.order(o.ordem[0], { ascending: o.ordem[1] !== "desc" });
          const ate = Math.min(de + 1000, max) - 1;
          const rows = chk(await q.range(de, ate));
          out.push(...rows);
          if (rows.length < ate - de + 1) break;
        }
        return out;
      },
      async inserir(tab, obj) { return chk(await sb.from(tab).insert(obj).select().single()); },
      async apagar(tab, id) { chk(await sb.from(tab).delete().eq("id", id)); },
      async atualizar(tab, chave, obj) {
        let q = sb.from(tab).update(obj);
        for (const [c, v] of Object.entries(chave)) q = q.eq(c, v);
        chk(await q);
      },
      async gravarConvite(obj) { chk(await sb.from("convites").upsert(obj, { onConflict: "email" })); },
      async ligarDeep(alvo, email, cifrada) { chk(await sb.rpc("ligar_deep", { alvo, email, cifrada })); },
      async desligarDeep(userId) { chk(await sb.from("deep_logins").delete().eq("user_id", userId)); },
      async ligarAvisos(j, aparelho) {
        chk(await sb.rpc("ligar_avisos", { ender: j.endpoint, chave: j.keys.p256dh, segredo: j.keys.auth, nome_aparelho: aparelho }));
      },
      async desligarAvisos(endpoint) { chk(await sb.from("avisos_celular").delete().eq("endpoint", endpoint)); },
    };
  }

  function traduzErro(e) {
    const m = String((e && (e.message || e.error_description || e)) || "");
    if (/invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
    if (/email not confirmed/i.test(m)) return "Seu e-mail ainda não foi confirmado. Abra o e-mail \"Confirme seu e-mail - Águias Online\" (olhe também no spam) e clique no botão.";
    if (/SEM_CONVITE|database error saving new user/i.test(m)) return "Este e-mail não foi liberado para o app. Peça o convite para a gestão do time (tem que ser o mesmo e-mail).";
    if (/already registered|already been registered/i.test(m)) return "Já existe uma conta com este e-mail. Use \"Entrar\" ou \"Esqueci minha senha\".";
    if (/password should|weak password|password.*(characters|contain)/i.test(m)) return "A senha precisa ter pelo menos 8 caracteres, com letras e números.";
    if (/should be different/i.test(m)) return "A senha nova precisa ser diferente da atual.";
    if (/rate limit/i.test(m)) return "Muitos e-mails enviados agora. Tente de novo daqui a alguns minutos.";
    if (/for security purposes|after \d+ seconds/i.test(m)) return "Aguarde alguns segundos e tente de novo.";
    if (/failed to fetch|networkerror|load failed/i.test(m)) return "Sem conexão com a internet. Confira e tente de novo.";
    if (/jwt expired|invalid jwt/i.test(m)) return "Sua sessão venceu. Saia e entre de novo.";
    if (/row-level security|permission denied/i.test(m)) return "Você não tem permissão para isso.";
    if (/otp_expired|expired/i.test(m)) return "O link do e-mail venceu (vale 1 hora). Peça um novo.";
    return m || "Algo deu errado. Tente de novo.";
  }

  // ------------------------------------------------------------------
  // Estado e utilitarios de tela
  // ------------------------------------------------------------------
  const S = { periodo: null, perfil: null, gerente: false, especialista: false, tela: null, gen: 0, faltaQualificar: null, tokenGoogle: null };
  let api;
  const conteudo = () => $("#conteudo");

  let timerAviso;
  function aviso(msg) {
    const el = $("#aviso");
    el.textContent = msg; el.hidden = false;
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => { el.hidden = true; }, 4200);
  }
  function msgEm(el, tipo, txt) {
    el.innerHTML = txt ? '<div class="msg ' + tipo + '">' + txt + "</div>" : "";
  }
  async function ocupado(btn, fn) {
    const t = btn.textContent; btn.disabled = true; btn.textContent = "Aguarde…";
    try { return await fn(); } finally { btn.disabled = false; btn.textContent = t; }
  }
  function etiquetaStatus(r, txtEnviado, txtPendente) {
    if (r.status === "enviado") return '<span class="etiqueta enviado">' + txtEnviado + "</span>";
    if (r.status === "erro") return '<span class="etiqueta erro">Erro no envio</span>';
    return '<span class="etiqueta pendente">' + txtPendente + "</span>";
  }
  function numeros(lista) {
    return '<div class="numeros">' + lista.map(([valor, rotulo, extra]) =>
      (extra && extra.ir ? '<button type="button" class="numero' + (extra.destaque ? " destaque" : "") + '" data-ir="' + extra.ir + '">' : '<div class="numero' + (extra && extra.destaque ? " destaque" : "") + '">') +
      "<b>" + valor + "</b><span>" + rotulo + "</span>" + (extra && extra.ir ? "</button>" : "</div>")).join("") + "</div>";
  }
  // ---- periodo escolhido (padrao: mes atual). Os numeros vem por DIA (tabela desempenho_dia) e o app soma.
  const ZERO_DES = { leads: 0, qualificados: 0, em_branco: 0, reunioes_deep: 0, reunioes_antigos: 0, minutos_antigos: 0, gravacoes: 0, vendas: 0, vgv: 0 };
  const fmtDia = (iso) => iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4);
  // Aba Comissoes: TIRADA do app em 04/12/2026 a pedido dela ("vamos trabalhar melhor para
  // depois disponibilizar"). O codigo e o banco ficam prontos; documentacao em COMISSOES_APP.md.
  // Para voltar: true aqui + publicar.
  const COMISSOES_NO_APP = false;
  const INICIO_PERIODO = "2024-01-01"; // igual ao INICIO_NUMEROS da ponte (antes disso nao ha numeros guardados)
  const periodoPadrao = () => { const h = hojeISO(); return { de: h.slice(0, 7) + "-01", ate: h }; };
  function rotuloPeriodo(pr) {
    const h = hojeISO();
    if (pr.de === h.slice(0, 7) + "-01" && pr.ate === h) return nomeMes(h.slice(0, 7));
    if (pr.de.slice(8) === "01" && pr.ate === fimDoMes(pr.de.slice(0, 7))) return nomeMes(pr.de.slice(0, 7));
    return fmtDia(pr.de) + " a " + fmtDia(pr.ate);
  }
  function periodoHtml() {
    const pr = S.periodo, h = hojeISO();
    return '<div class="periodo"><select id="p-rapido" aria-label="Escolher período"><option value="">Período…</option>' +
      '<option value="mes">Este mês</option><option value="mes-ant">Mês passado</option><option value="7">Últimos 7 dias</option>' +
      '<option value="30">Últimos 30 dias</option><option value="ano">Este ano</option><option value="ano-ant">Ano passado</option></select>' +
      '<input type="date" id="p-de" aria-label="De" value="' + pr.de + '" min="' + INICIO_PERIODO + '" max="' + h + '">' +
      '<span>até</span><input type="date" id="p-ate" aria-label="Até" value="' + pr.ate + '" min="' + INICIO_PERIODO + '" max="' + h + '"></div>';
  }
  function ligarPeriodo(recarregar) {
    const aplicar = (de, ate) => {
      if (!de || !ate) return;
      if (de > ate) [de, ate] = [ate, de];
      S.periodo = { de, ate };
      recarregar();
    };
    const isoD = (x) => x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
    $("#p-rapido").addEventListener("change", (e) => {
      const v = e.target.value, h = hojeISO(), d = new Date(h + "T12:00:00");
      if (v === "mes") aplicar(h.slice(0, 7) + "-01", h);
      else if (v === "mes-ant") { const ym = isoD(new Date(d.getFullYear(), d.getMonth() - 1, 1)).slice(0, 7); aplicar(ym + "-01", fimDoMes(ym)); }
      else if (v === "7" || v === "30") { const a = new Date(d); a.setDate(a.getDate() - (Number(v) - 1)); aplicar(isoD(a), h); }
      else if (v === "ano") aplicar(h.slice(0, 4) + "-01-01", h);
      else if (v === "ano-ant") { const y = Number(h.slice(0, 4)) - 1; aplicar(y + "-01-01", y + "-12-31"); }
    });
    $("#p-de").addEventListener("change", (e) => aplicar(e.target.value, $("#p-ate").value));
    $("#p-ate").addEventListener("change", (e) => aplicar($("#p-de").value, e.target.value));
  }
  function somarDias(rows) {
    const t = { ...ZERO_DES };
    rows.forEach((r) => Object.entries(r.dados || {}).forEach(([k, v]) => { if (typeof v === "number") t[k] = (t[k] || 0) + v; }));
    t.vgv = Math.round((t.vgv || 0) * 100) / 100;
    return t;
  }
  const ultimaFoto = (rows) => rows.reduce((m, r) => (r.foto_em > m ? r.foto_em : m), "");

  function numerosDesempenho(dados) {
    if (!dados) return '<div class="vazio">Os números ainda não chegaram. A ponte atualiza ao longo do dia.</div>';
    const conhecidas = DESEMPENHO.filter(([k]) => dados[k] !== undefined && dados[k] !== null)
      .map(([k, rot, fmt]) => [fmt ? fmt(dados[k]) : fmtNum(dados[k]), rot]);
    const outras = Object.keys(dados).filter((k) => !DESEMPENHO.some(([c]) => c === k) && typeof dados[k] !== "object")
      .map((k) => [esc(dados[k]), esc(k.replace(/_/g, " "))]);
    return numeros(conhecidas.concat(outras));
  }
  // links clicaveis dentro do conteudo: data-ir="tela"
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-ir]");
    if (b) { ev.preventDefault(); ir(b.dataset.ir); }
  });

  // ------------------------------------------------------------------
  // Entrada (login, cadastro, esqueci a senha, senha nova)
  // ------------------------------------------------------------------
  function senhaFraca(s) { return s.length < 8 || !/[A-Za-z]/.test(s) || !/\d/.test(s); }

  function telaEntrada(modo = "entrar", mensagem = null) {
    S.gen++;
    $("#topo").hidden = true; $("#abas").hidden = true;
    const titulos = { entrar: "Entrar", cadastrar: "Criar minha conta", esqueci: "Esqueci minha senha" };
    conteudo().innerHTML =
      '<div class="entrada">' +
      '<div class="marca"><img src="icones/aguia-topo.webp" alt="" width="96" height="96"><small>LAJE DE PEDRA</small><strong>Águias Online</strong></div>' +
      '<div class="cartao"><h2 style="margin-bottom:14px">' + titulos[modo] + "</h2>" +
      '<form id="f-entrada" novalidate>' +
      (modo === "cadastrar" ? '<p class="nota" style="margin:0">Use o e-mail em que a gestão liberou o seu acesso.</p>' : "") +
      '<div class="campo"><label for="e-email">E-mail</label><input id="e-email" type="email" autocomplete="email" inputmode="email"' + SEM_CORRETOR + ' required></div>' +
      (modo !== "esqueci" ? '<div class="campo"><label for="e-senha">Senha</label><input id="e-senha" type="password" autocomplete="' + (modo === "cadastrar" ? "new-password" : "current-password") + '"' + SEM_CORRETOR + ' required>' +
        (modo === "cadastrar" ? "<small>Pelo menos 8 caracteres, com letras e números.</small>" : "") + "</div>" : "") +
      (modo === "cadastrar" ? '<div class="campo"><label for="e-senha2">Repita a senha</label><input id="e-senha2" type="password" autocomplete="new-password"' + SEM_CORRETOR + ' required></div>' : "") +
      (modo !== "esqueci" ? '<label class="mostrar-senha"><input type="checkbox" id="e-mostrar"> Mostrar senha</label>' : "") +
      '<button class="btn" type="submit">' + (modo === "entrar" ? "Entrar" : modo === "cadastrar" ? "Criar conta" : "Mandar link por e-mail") + "</button>" +
      '<div id="e-msg"></div>' +
      "</form></div>" +
      '<div class="troca">' +
      (modo !== "entrar" ? '<button class="link" data-modo="entrar">Já tenho conta: entrar</button>' : "") +
      (modo !== "cadastrar" ? '<button class="link" data-modo="cadastrar">Primeiro acesso: criar minha conta</button>' : "") +
      (modo !== "esqueci" ? '<button class="link" data-modo="esqueci">Esqueci minha senha</button>' : "") +
      "</div></div>";
    const box = $("#e-msg");
    if (mensagem) msgEm(box, mensagem[0], mensagem[1]);
    const mostrar = $("#e-mostrar");
    if (mostrar) mostrar.addEventListener("change", () => {
      $$("#e-senha, #e-senha2").forEach((i) => { i.type = mostrar.checked ? "text" : "password"; });
    });
    $$(".troca [data-modo]").forEach((b) => b.addEventListener("click", () => {
      const email = $("#e-email").value;
      telaEntrada(b.dataset.modo);
      $("#e-email").value = email;
    }));
    $("#f-entrada").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const btn = ev.submitter || $("#f-entrada .btn");
      const email = limparEmail($("#e-email").value);
      $("#e-email").value = email;
      const senha = $("#e-senha") ? $("#e-senha").value : "";
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return msgEm(box, "erro", "Confira o e-mail.");
      if (modo === "cadastrar") {
        if (senhaFraca(senha)) return msgEm(box, "erro", "A senha precisa ter pelo menos 8 caracteres, com letras e números.");
        if (senha !== $("#e-senha2").value) return msgEm(box, "erro", "As duas senhas não são iguais.");
      }
      if (modo === "entrar" && !senha) return msgEm(box, "erro", "Digite a senha.");
      msgEm(box, "", "");
      await ocupado(btn, async () => {
        try {
          if (modo === "entrar") {
            await api.entrar(email, senha);
            await carregarPerfil();
          } else if (modo === "cadastrar") {
            const r = await api.cadastrar(email, senha);
            // com confirmacao de e-mail ligada, conta que ja existia volta sem "identities"
            if (r && r.user && Array.isArray(r.user.identities) && r.user.identities.length === 0) {
              msgEm(box, "erro", traduzErro("already registered"));
            } else {
              telaEntrada("entrar", ["ok", "Conta criada! Mandamos um e-mail para <b>" + esc(email) + "</b>. Clique no botão do e-mail para confirmar e depois entre aqui. (Olhe também no spam.)"]);
              $("#e-email").value = email;
            }
          } else {
            await api.esqueci(email);
            msgEm(box, "ok", "Se este e-mail tiver conta, chega em instantes um link para criar a senha nova. O link vale 1 hora.");
          }
        } catch (e) {
          let t = traduzErro(e);
          if (/incorretos/.test(t)) t += " (tentamos com " + email + "). Se esqueceu a senha, use \"Esqueci minha senha\".";
          msgEm(box, "erro", esc(t) + (/não foi confirmado/.test(t) ? ' <button type="button" class="link" id="e-reenviar">Mandar o e-mail de novo</button>' : ""));
          const r = $("#e-reenviar");
          if (r) r.addEventListener("click", async () => {
            try { await api.reenviar(email); msgEm(box, "ok", "E-mail de confirmação enviado de novo para " + esc(email) + "."); }
            catch (e2) { msgEm(box, "erro", esc(traduzErro(e2))); }
          });
        }
      });
    });
  }

  function telaNovaSenha() {
    S.gen++;
    $("#topo").hidden = true; $("#abas").hidden = true;
    conteudo().innerHTML =
      '<div class="entrada"><div class="marca"><img src="icones/aguia-topo.webp" alt="" width="96" height="96"><small>LAJE DE PEDRA</small><strong>Águias Online</strong></div>' +
      '<div class="cartao"><h2 style="margin-bottom:14px">Criar senha nova</h2><form id="f-senha" novalidate>' +
      '<div class="campo"><label for="n-senha">Senha nova</label><input id="n-senha" type="password" autocomplete="new-password"' + SEM_CORRETOR + ' required><small>Pelo menos 8 caracteres, com letras e números.</small></div>' +
      '<div class="campo"><label for="n-senha2">Repita a senha nova</label><input id="n-senha2" type="password" autocomplete="new-password" required></div>' +
      '<button class="btn" type="submit">Salvar senha nova</button><div id="n-msg"></div></form></div></div>';
    $("#f-senha").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const box = $("#n-msg"), s1 = $("#n-senha").value, s2 = $("#n-senha2").value;
      if (senhaFraca(s1)) return msgEm(box, "erro", "A senha precisa ter pelo menos 8 caracteres, com letras e números.");
      if (s1 !== s2) return msgEm(box, "erro", "As duas senhas não são iguais.");
      await ocupado($("#f-senha .btn"), async () => {
        try {
          await api.novaSenha(s1);
          S.recuperando = false;
          history.replaceState(null, "", location.pathname + location.search);
          aviso("Senha nova salva.");
          await carregarPerfil();
        } catch (e) { msgEm(box, "erro", esc(traduzErro(e))); }
      });
    });
  }

  // ------------------------------------------------------------------
  // Perfil, abas e navegacao
  // ------------------------------------------------------------------
  async function carregarPerfil() {
    const s = await api.sessao();
    if (!s) return telaEntrada();
    let rows;
    try { rows = await api.listar("perfis", { igual: { user_id: s.user.id } }); }
    catch (e) { return telaErroGeral(traduzErro(e)); }
    if (!rows.length || !rows[0].ativo) {
      return telaErroGeral(rows.length ? "Seu acesso ao app foi desativado. Fale com a gestão do time." : "Sua conta não está ligada a um convite. Fale com a gestão do time.");
    }
    S.perfil = rows[0];
    S.periodo = S.periodo || periodoPadrao();
    S.gerente = ["gerente", "admin"].includes(S.perfil.papel);
    S.especialista = !S.gerente || !!S.perfil.nome_deep;
    $("#topo").hidden = false;
    $("#topo-nome").textContent = S.perfil.nome;
    $("#btn-conta").hidden = false;
    atualizarFotoTopo();
    montarAbas();
    let inicial = S.gerente ? "time" : "inicio";
    try { const t = localStorage.getItem("tela"); if (t && telas[t] && permitido(t)) inicial = t; } catch (e) { /* sem storage */ }
    // veio de um aviso no celular (?tela=qualificar): abre direto nessa tela
    const pedida = new URLSearchParams(location.search).get("tela");
    if (pedida) {
      const u = new URL(location.href); u.searchParams.delete("tela");
      history.replaceState(null, "", u.pathname + u.search);
      if (telas[pedida] && permitido(pedida)) inicial = pedida;
    }
    ir(inicial);
    if (S.especialista) contarFaltaQualificar();
  }

  async function fotosDe(pessoas) {
    const ids = pessoas.filter((x) => x && x.user_id && x.foto_em).map((x) => x.user_id);
    try { return await api.urlsFotos(ids); } catch (e) { return {}; }
  }
  async function atualizarFotoTopo() {
    const urls = await fotosDe([S.perfil]);
    S.fotoUrl = urls[S.perfil.user_id] || null;
    $("#btn-conta").innerHTML = avatarHtml(S.perfil.nome, S.fotoUrl, 34) + "<span>Minha conta</span>";
  }

  function telaErroGeral(txt) {
    $("#topo").hidden = false; $("#abas").hidden = true; $("#btn-conta").hidden = true;
    conteudo().innerHTML = '<div class="cartao"><p>' + esc(txt) + '</p><div class="acoes"><button class="btn secundario" id="b-sair2">Sair</button></div></div>';
    $("#b-sair2").addEventListener("click", () => api.sair());
  }

  const ABAS_ESP = [["inicio", "Início"], ["qualificar", "Qualificar"], ["reunioes", "Reuniões"]];
  const ABAS_GER = [["time", "Time"], ["performance", "Performance"], ["pessoas", "Pessoas e convites"], ["ponte", "Atualizações"]];
  function permitido(t) {
    if (t === "gravacao") return S.especialista;
    if (t === "comissoes") return COMISSOES_NO_APP && !!S.perfil;
    if (t === "tabela") return !!S.perfil;
    if (t === "conta") return !!S.perfil;
    if (ABAS_ESP.some(([k]) => k === t)) return S.especialista;
    if (ABAS_GER.some(([k]) => k === t) || t === "pessoa") return S.gerente;
    return false;
  }
  function montarAbas() {
    const abas = (S.gerente ? ABAS_GER : []).concat(S.especialista ? ABAS_ESP : []).concat([["tabela", "Tabela"]]).concat(COMISSOES_NO_APP ? [["comissoes", "Comissões"]] : []);
    const nav = $("#abas");
    nav.innerHTML = abas.map(([k, rot]) => '<button type="button" data-aba="' + k + '">' + rot + (k === "qualificar" ? '<span class="contador" id="cont-qual" hidden></span>' : "") + "</button>").join("");
    nav.hidden = abas.length < 2;
    $$("[data-aba]", nav).forEach((b) => b.addEventListener("click", () => ir(b.dataset.aba)));
    atualizarContador();
  }
  function atualizarContador() {
    const el = $("#cont-qual");
    if (!el) return;
    el.hidden = !S.faltaQualificar;
    el.textContent = S.faltaQualificar || "";
  }
  async function contarFaltaQualificar() {
    if (!S.perfil.nome_deep) return;
    try {
      const rows = await api.listar("pendencias_qualificacao", { igual: { responsavel: S.perfil.nome_deep } });
      S.faltaQualificar = await faltaDe(rows); atualizarContador();
    } catch (e) { /* contador e so enfeite */ }
  }

  function ir(tela, arg) {
    if (!permitido(tela)) tela = S.gerente ? "time" : "inicio";
    S.tela = tela;
    const gen = ++S.gen;
    $$("#abas [data-aba]").forEach((b) => b.setAttribute("aria-current", b.dataset.aba === tela || (tela === "pessoa" && b.dataset.aba === "time") ? "page" : "false"));
    if (!["pessoa", "gravacao", "conta"].includes(tela)) { try { localStorage.setItem("tela", tela); } catch (e) { /* ok */ } }
    conteudo().innerHTML = '<p class="carregando">Carregando…</p>';
    window.scrollTo(0, 0);
    const vivo = () => gen === S.gen;
    Promise.resolve(telas[tela](vivo, arg)).catch((e) => {
      if (vivo()) conteudo().innerHTML = '<div class="msg erro">' + esc(traduzErro(e)) + '</div><div class="acoes"><button class="btn secundario" data-ir="' + tela + '">Tentar de novo</button></div>';
      console.error(e);
    });
  }

  // ------------------------------------------------------------------
  // Telas do especialista
  // ------------------------------------------------------------------
  const telas = {};

  telas.inicio = async (vivo) => {
    const p = S.perfil, pr = S.periodo;
    const [pend, reun, rel, des] = await Promise.all([
      p.nome_deep ? api.listar("pendencias_qualificacao", { igual: { responsavel: p.nome_deep } }) : [],
      api.listar("reunioes_anteriores", { igual: { user_id: p.user_id }, desde: { data_reuniao: pr.de }, ate: { data_reuniao: pr.ate } }),
      api.listar("relatorios_reuniao", { igual: { user_id: p.user_id }, desde: { data_reuniao: pr.de }, ate: { data_reuniao: pr.ate } }),
      p.nome_deep ? api.listar("desempenho_dia", { igual: { responsavel: p.nome_deep }, desde: { dia: pr.de }, ate: { dia: pr.ate } }) : [],
    ]);
    const falta = await faltaDe(pend);
    if (!vivo()) return;
    S.faltaQualificar = falta; atualizarContador();
    const comErro = reun.filter((r) => r.status === "erro" || r.deep_status === "erro").length + rel.filter((r) => r.status === "erro").length;
    const foto = ultimaFoto(des) || (pend[0] ? pend[0].foto_em : null);
    conteudo().innerHTML =
      '<div class="secao"><h1>Olá, ' + esc(primeiroNome(p.nome)) + "!</h1>" +
      '<p class="nota">Resumo de <b>' + rotuloPeriodo(pr) + "</b>" + (foto ? " · números atualizados " + fmtQuando(foto) : "") + "</p>" + periodoHtml() + "</div>" +
      '<div class="secao">' + numeros([
        [fmtNum(falta), "Falta qualificar", { ir: "qualificar", destaque: falta > 0 }],
        [fmtNum(reun.length), "Reuniões lançadas no período", { ir: "reunioes" }],
      ].concat(comErro ? [[fmtNum(comErro), "Lançamentos com erro no envio", { destaque: true }]] : [])) + "</div>" +
      '<div class="secao"><div class="acoes" style="margin-top:0">' +
      '<button class="btn" data-ir="reunioes">Lançar reunião</button>' +
      '<button class="btn secundario" data-ir="gravacao">Enviar gravação</button></div></div>' +
      '<div class="secao"><div class="secao-topo"><h2>Meus números em ' + rotuloPeriodo(pr) + "</h2></div>" +
      (p.nome_deep ? numerosDesempenho(somarDias(des)) : '<div class="vazio">Seu nome no Deep ainda não foi ligado ao app. Avise a gestão.</div>') +
      '<p class="nota">Falta qualificar é a situação de hoje. Os outros números são do período escolhido.</p></div>';
    ligarPeriodo(() => ir("inicio"));
    // convite para ligar os avisos (some quando liga, bloqueia ou fecha no X)
    let fechou = false;
    try { fechou = localStorage.getItem("aguias_convite_avisos") === "1"; } catch (e) { /* ok */ }
    if (avisosSuportados() && Notification.permission === "default" && !fechou) {
      const faixa = document.createElement("div");
      faixa.className = "msg info convite-avisos";
      faixa.innerHTML = "<span>🔔 Quer ser avisado(a) no celular quando tiver lead esperando qualificação?</span>" +
        '<span class="acoes" style="margin-top:0"><button type="button" class="btn pequeno" data-ir="conta">Ativar avisos</button>' +
        '<button type="button" class="link" aria-label="Fechar">Agora não</button></span>';
      faixa.querySelector(".link").onclick = () => { faixa.remove(); try { localStorage.setItem("aguias_convite_avisos", "1"); } catch (e) { /* ok */ } };
      conteudo().insertBefore(faixa, conteudo().children[1] || null);
    }
  };

  // --- Login do Deep de cada pessoa: a qualidade sai no Deep no nome de quem qualificou ---
  // A senha e cifrada aqui (RSA-OAEP, chave publica do config); so o PC da ponte abre.
  async function cifrarDeep(email, senha, userId) {
    const der = Uint8Array.from(atob(C.deepChavePublica), (ch) => ch.charCodeAt(0));
    const chave = await crypto.subtle.importKey("spki", der, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
    const dados = new TextEncoder().encode(JSON.stringify({ e: email, s: senha, u: userId }));
    const cif = new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, chave, dados));
    let bin = "";
    cif.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  async function deepDe(userId) {
    const r = await api.listar("deep_logins", { igual: { user_id: userId } });
    return r[0] || null;
  }
  const deepPodeQualificar = (d) => !!d && d.status !== "erro";
  function situacaoDeep(d, curto) {
    if (!d) return curto ? '<span class="etiqueta pendente">Deep não ligado</span>' : '<div class="msg info">Ainda não ligada. Ligue para qualificar os leads pelo app: a mudança sai no Deep no seu nome.</div>';
    if (d.status === "ok") return curto ? '<span class="etiqueta enviado">Deep ligado</span>' : '<div class="msg ok">Ligada: no Deep você aparece como <b>' + esc(d.deep_nome || d.deep_email) + "</b> (" + esc(d.deep_email) + ").</div>";
    if (d.status === "conferindo") return curto ? '<span class="etiqueta neutra">Deep: conferindo</span>' : '<div class="msg info deep-conferindo">⏳ Conferindo o login de ' + esc(d.deep_email) + " no Deep… Leva menos de 1 minuto; esta tela atualiza sozinha.</div>";
    const n = d.tentativas_erradas || 0;
    if (curto) return '<span class="etiqueta erro">Deep: ' + (d.erro_tipo === "senha" ? "senha recusada" : "login com erro") + (n > 1 ? " (" + n + "x)" : "") + "</span>";
    return '<div class="msg erro">' + esc(d.erro || "O Deep recusou esse login.") + "</div>" + ajudaDeep(d);
  }
  const DEEP_SITE = "https://crm.dpsales.com.br/login";
  // o que fazer quando o Deep recusa: testar no site ANTES de tentar de novo (cada recusa conta no Deep)
  function ajudaDeep(d) {
    const n = d.tentativas_erradas || 0;
    const tipo = d.erro_tipo || "senha";
    let passos;
    if (tipo === "conta" || tipo === "nome") {
      passos = "<li>Confira se usou o <b>seu</b> e-mail de login do Deep (o mesmo que você usa para entrar no Deep no dia a dia).</li>" +
        "<li>Se não souber qual é, peça para a gestão olhar em Colaboradores no Deep.</li>";
    } else if (tipo === "deep") {
      passos = '<li>Abra o <a href="' + DEEP_SITE + '" target="_blank" rel="noopener">site do Deep</a> e veja se você consegue entrar.</li>' +
        "<li>Se o Deep mostrar aviso de acesso bloqueado ou inativo, fale com a gestão antes de tentar de novo.</li>";
    } else {
      passos = '<li>Abra o <a href="' + DEEP_SITE + '" target="_blank" rel="noopener">site do Deep</a> e entre com esse mesmo e-mail e senha.</li>' +
        "<li><b>Entrou?</b> Ligue aqui de novo com a mesma senha. Use <i>Mostrar senha</i> para conferir letra por letra (maiúsculas contam).</li>" +
        "<li><b>Não entrou?</b> Clique em <i>Esqueceu a senha?</i> na tela do Deep, crie uma senha nova e ligue aqui com ela.</li>";
    }
    return '<div class="ajuda-deep"><b>O que fazer:</b><ol>' + passos + "</ol>" +
      (n >= 2 ? '<p class="alerta-deep">⚠️ O Deep já recusou ' + n + " tentativas seguidas. Não tente de novo sem antes entrar no site do Deep: muitas recusas podem bloquear o seu acesso ao Deep.</p>"
        : '<p class="nota" style="margin:6px 0 0">Cada tentativa recusada conta no Deep; muitas seguidas podem bloquear o acesso.</p>') + "</div>";
  }
  function formDeepHtml(id, emailSugerido, d) {
    const comErro = d && d.status === "erro";
    return '<form class="form-deep" id="' + id + '" novalidate><div class="campos">' +
      '<div class="campo"><label for="' + id + '-email">E-mail do Deep</label><input id="' + id + '-email" type="email" maxlength="120" value="' + esc(emailSugerido || "") + '"' + SEM_CORRETOR + "><small>O e-mail que você usa para entrar no Deep.</small></div>" +
      '<div class="campo"><label for="' + id + '-senha">Senha do Deep</label><input id="' + id + '-senha" type="password" autocomplete="off"' + SEM_CORRETOR + ">" +
      '<small class="caps-aviso" hidden>⚠️ Caps Lock ligado: a senha vai em MAIÚSCULAS.</small></div>' +
      '</div><label class="mostrar-senha"><input type="checkbox" class="deep-mostrar"> Mostrar senha</label>' +
      (comErro ? '<label class="mostrar-senha confirma-deep"><input type="checkbox" class="deep-testou"><span>Entrei no <a href="' + DEEP_SITE + '" target="_blank" rel="noopener">site do Deep</a> com esse e-mail e essa senha e deu certo</span></label>' : "") +
      '<div class="acoes"><button class="btn" type="submit">Ligar conta do Deep</button></div><div class="' + id + '-msg"></div>' +
      '<p class="nota">A senha é cifrada aqui no aparelho; só o computador da automação consegue abrir. Se a senha do Deep mudar, ligue de novo.</p></form>';
  }
  function ligarFormDeep(form, alvo, depois) {
    const box = $("." + form.id + "-msg", form);
    const campoSenha = $("#" + form.id + "-senha"), caps = $(".caps-aviso", form);
    $(".deep-mostrar", form).addEventListener("change", (ev) => { campoSenha.type = ev.target.checked ? "text" : "password"; });
    const olhaCaps = (ev) => { if (ev.getModifierState) caps.hidden = !ev.getModifierState("CapsLock"); };
    campoSenha.addEventListener("keydown", olhaCaps);
    campoSenha.addEventListener("keyup", olhaCaps);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const email = limparEmail($("#" + form.id + "-email").value), senha = campoSenha.value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return msgEm(box, "erro", "Confira o e-mail do Deep.");
      if (!senha) return msgEm(box, "erro", "Digite a senha do Deep.");
      const testou = $(".deep-testou", form);
      if (testou && !testou.checked) return msgEm(box, "erro", "Antes de tentar de novo, entre no site do Deep com esse e-mail e senha e marque a caixa acima. Assim a gente não gasta mais uma tentativa à toa.");
      if (senha !== senha.trim() && !confirm("A senha tem espaço no começo ou no fim. É isso mesmo? (Toque em Cancelar para corrigir.)")) return;
      await ocupado($(".btn", form), async () => {
        try {
          await api.ligarDeep(alvo, email, await cifrarDeep(email, senha, alvo));
          aviso("Login do Deep salvo. Ele é conferido em instantes.");
          depois();
        } catch (e) { msgEm(box, "erro", esc(traduzErro(e))); }
      });
    });
  }

  // --- Qualificar: ficha do lead + qualificar pelo app (a ponte grava no Deep) ---
  const QUALIDADES = [
    ["QUALIFIED", "Qualificado", "enviado"],
    ["DISQUALIFIED", "Desqualificado", "erro"],
    ["LITTLE_INFORMATION", "Pouca informação", "pendente"],
    ["NO_DATA", "Sem dados", "neutra"],
  ];
  const nomeQualidade = (q) => (QUALIDADES.find((x) => x[0] === q) || [q, q])[1];

  async function copiar(texto, msg) {
    try { await navigator.clipboard.writeText(texto); aviso(msg || "Copiado."); }
    catch (e) { prompt("Copie:", texto); }
  }
  function textoClaude(r) {
    return "Qualifique este lead para a Laje de Pedra (Kempinski Laje de Pedra Hotel & Residences, em Canela/RS), " +
      "um empreendimento de frações de alto padrão.\n\n" +
      "Nome: " + (r.nome_lead || "-") + "\n" +
      "Telefone: " + (r.telefone || "-") + "\n" +
      "E-mail: " + (r.email || "-") + "\n" +
      "CPF/CNPJ: " + (r.documento || "-") + "\n\n" +
      "Pesquise o que for possível (empresas em que a pessoa é sócia, situação e porte do CNPJ, cargo, LinkedIn, " +
      "notícias) e responda com UMA classificação:\n" +
      "- Qualificado: sócio ou sócio-administrador de empresa ATIVA que não seja MEI (capital não importa), " +
      "ou cargo de alto escalão / faixa salarial alta.\n" +
      "- Desqualificado: achou dados, mas só empresas baixadas/inativas ou só MEI.\n" +
      "- Pouca informação: achou algo sobre a pessoa, mas não dá para concluir.\n" +
      "- Sem dados: não achou empresa nem histórico profissional.\n\n" +
      "Diga a classificação na primeira linha e explique o motivo em 2 ou 3 linhas.";
  }

  // lista de leads para qualificar; tocar no lead abre a ficha (dados + qualificar)
  function listaPendencias(rows, quals, pode, deepErro) {
    quals = quals || {};
    return '<ul class="lista">' + rows.map((r) => {
      const dig = soDigitos(r.telefone);
      const wa = dig.length >= 10 ? (dig.length <= 11 ? "55" + dig : dig) : "";
      const q = quals[r.deep_lead_id];
      const marca = q ? (q.status === "erro" ? '<span class="etiqueta erro">Erro ao enviar</span>'
        : '<span class="etiqueta ' + (QUALIDADES.find((x) => x[0] === q.qualidade) || [0, 0, "neutra"])[2] + '">' + nomeQualidade(q.qualidade) + "</span>" +
          '<span class="item-linha">' + (q.status === "enviado" ? "no Deep" : "enviando ao Deep") + "</span>") : "";
      const linha = (rot, val, chave) => val ? '<div class="ficha-linha"><span class="ficha-rot">' + rot + '</span><span class="ficha-val">' + esc(val) + '</span>' +
        '<button type="button" class="btn pequeno secundario" data-copiar="' + chave + '">Copiar</button></div>' : "";
      return '<li class="item item-lead' + (q ? " qualificado" : "") + '" data-lead="' + esc(r.deep_lead_id || "") + '" data-busca="' + esc((String(r.nome_lead || "") + " " + dig + " " + (r.email || "")).toLowerCase()) + '">' +
        '<div class="item-corpo"><button type="button" class="lead-abrir" aria-expanded="false">' +
        '<span class="item-titulo">' + esc(r.nome_lead || "(sem nome)") + "</span>" +
        '<span class="item-linha">' + [r.entrada ? "Entrou em " + fmtData(r.entrada) : "", r.etapa ? esc(r.etapa) : ""].filter(Boolean).join(" · ") + "</span>" +
        (r.telefone ? '<span class="item-linha">' + esc(r.telefone) + "</span>" : "") + "</button>" +
        (q && q.status === "erro" && q.erro ? '<div class="item-linha" style="color:var(--erro)">' + esc(q.erro) + "</div>" : "") +
        '<div class="lead-ficha" hidden>' +
        linha("Nome", r.nome_lead, "nome") + linha("Telefone", r.telefone, "telefone") + linha("E-mail", r.email, "email") + linha("CPF/CNPJ", r.documento, "documento") +
        '<div class="acoes"><button type="button" class="btn secundario" data-claude>Copiar para o Claude</button>' +
        (wa ? '<a class="btn secundario" href="https://wa.me/' + wa + '" target="_blank" rel="noopener">WhatsApp</a>' : "") + "</div>" +
        '<p class="ficha-rot" style="margin:14px 0 6px">Qualificação (vai para o Deep no seu nome):</p>' +
        (pode ? '<div class="acoes" style="margin-top:0">' +
          QUALIDADES.map(([v, rot]) => '<button type="button" class="btn ' + (q && q.qualidade === v ? "" : "secundario") + '" data-qualificar="' + v + '">' + rot + "</button>").join("") + "</div>"
          : deepErro ? '<div class="msg erro">O Deep recusou o seu login. Veja o que fazer em <button type="button" class="link" data-ir="conta">Minha conta</button>.</div>'
          : '<div class="msg info">Para qualificar por aqui, ligue a sua conta do Deep em <button type="button" class="link" data-ir="conta">Minha conta</button>. Assim a mudança sai no Deep no seu nome.</div>') +
        (q && q.status === "pendente" ? '<div class="acoes"><button type="button" class="link" data-desfazer="' + esc(q.id) + '">Desfazer</button></div>' : "") +
        "</div></div>" +
        '<div class="item-lado">' + marca + "</div></li>";
    }).join("") + "</ul>";
  }

  function ligarQualificar(el, rows, recarregar) {
    const porLead = Object.fromEntries(rows.map((r) => [r.deep_lead_id, r]));
    $$(".item-lead", el).forEach((li) => {
      const r = porLead[li.dataset.lead];
      const ficha = $(".lead-ficha", li), abrir = $(".lead-abrir", li);
      abrir.addEventListener("click", () => {
        ficha.hidden = !ficha.hidden;
        abrir.setAttribute("aria-expanded", String(!ficha.hidden));
      });
      $$("[data-copiar]", li).forEach((b) => b.addEventListener("click", () => {
        const val = { nome: r.nome_lead, telefone: r.telefone, email: r.email, documento: r.documento }[b.dataset.copiar];
        copiar(val, "Copiado: " + val);
      }));
      const bc = $("[data-claude]", li);
      if (bc) bc.addEventListener("click", () => copiar(textoClaude(r), "Copiado. Cole no Claude do seu celular."));
      $$("[data-qualificar]", li).forEach((b) => b.addEventListener("click", async () => {
        if (!r.deep_lead_id) return aviso("Esse lead está sem o código do Deep. Qualifique na tela do Deep.");
        await ocupado(b, async () => {
          try {
            const atual = rows._quals && rows._quals[r.deep_lead_id];
            if (atual && atual.status === "pendente") await api.apagar("qualificacoes", atual.id);
            await api.inserir("qualificacoes", { deep_lead_id: r.deep_lead_id, nome_lead: r.nome_lead, qualidade: b.dataset.qualificar });
            aviso(nomeQualidade(b.dataset.qualificar) + ". Vai para o Deep em instantes.");
            recarregar();
          } catch (e) { aviso(traduzErro(e)); }
        });
      }));
      const d = $("[data-desfazer]", li);
      if (d) d.addEventListener("click", async () => {
        try { await api.apagar("qualificacoes", d.dataset.desfazer); aviso("Desfeito."); recarregar(); }
        catch (e) { aviso(traduzErro(e)); }
      });
    });
  }

  async function qualificacoesDe(rows) {
    const ids = rows.map((r) => r.deep_lead_id).filter(Boolean);
    if (!ids.length) return {};
    const qs = await api.listar("qualificacoes", { ordem: ["criado_em", "desc"], limite: 2000 });
    const out = {};
    qs.forEach((q) => { if (ids.includes(q.deep_lead_id) && !out[q.deep_lead_id]) out[q.deep_lead_id] = q; });
    return out;
  }

  // quantos ainda faltam: tira os que ja foram qualificados pelo app (a ponte ainda vai mandar)
  async function faltaDe(rows) {
    const q = await qualificacoesDe(rows);
    return rows.filter((r) => !q[r.deep_lead_id] || q[r.deep_lead_id].status === "erro").length;
  }

  telas.qualificar = async (vivo) => {
    const p = S.perfil;
    if (!p.nome_deep) {
      conteudo().innerHTML = '<div class="vazio">Seu nome no Deep ainda não foi ligado ao app. Avise a gestão do time.</div>';
      return;
    }
    const rows = await api.listar("pendencias_qualificacao", { igual: { responsavel: p.nome_deep }, ordem: ["entrada", "desc"] });
    const [quals, meuDeep] = await Promise.all([qualificacoesDe(rows), deepDe(p.user_id)]);
    if (!vivo()) return;
    rows._quals = quals;
    const falta = rows.filter((r) => !quals[r.deep_lead_id] || quals[r.deep_lead_id].status === "erro").length;
    S.faltaQualificar = falta; atualizarContador();
    const foto = rows[0] && rows[0].foto_em;
    conteudo().innerHTML =
      '<div class="secao"><div class="secao-topo"><h1>Falta qualificar</h1><span class="etiqueta ' + (falta ? "erro" : "enviado") + '">' + fmtNum(falta) + " lead" + (falta === 1 ? "" : "s") + "</span></div>" +
      '<p class="nota">Seus leads deste mês no Deep com a qualificação (Assertiva) em branco' + (foto ? " · conferido " + fmtQuando(foto) : "") +
      ". Toque no lead para ver os dados, copiar e qualificar aqui mesmo: a qualificação vai para o Deep em instantes, no seu nome.</p></div>" +
      (rows.length ? '<input class="busca" id="q-busca" type="search" placeholder="Buscar por nome, telefone ou e-mail">' + listaPendencias(rows, quals, deepPodeQualificar(meuDeep), !!meuDeep && meuDeep.status === "erro") : '<div class="vazio">Tudo qualificado. 👏</div>');
    ligarQualificar(conteudo(), rows, () => ir("qualificar"));
    const busca = $("#q-busca");
    if (busca) busca.addEventListener("input", () => {
      const t = busca.value.trim().toLowerCase(), dig = soDigitos(t);
      $$("#conteudo .lista .item").forEach((li) => {
        const alvo = li.dataset.busca;
        li.hidden = !!t && !(alvo.includes(t) || (dig.length >= 3 && alvo.includes(dig)));
      });
    });
  };

  // --- Reunioes (resumo vai para o Deep; periodo anterior vai tambem para a planilha) ---
  // Periodo anterior = o lead entrou numa semana (seg-dom) anterior a semana em que a
  // reuniao e LANCADA (regra dela, 04/12/2026). Lead desta semana: o Deep ja conta, vai so a nota.
  // A ponte usa a MESMA regra (ponte_app_online.periodo_anterior).
  function segundaDaSemana(iso) {
    const d = new Date(iso + "T12:00:00");
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  const diaLocal = (ts) => { const d = ts ? new Date(ts) : new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  // lancadaEm: timestamp de quando foi lancada (criado_em); vazio = agora
  const periodoAnterior = (entrada, lancadaEm) => !!entrada && entrada < segundaDaSemana(diaLocal(lancadaEm));

  telas.reunioes = async (vivo) => {
    const hoje = hojeISO();
    conteudo().innerHTML =
      '<div class="secao"><h1>Reuniões</h1>' +
      '<p class="nota">Lance cada reunião feita, com o resumo do que foi tratado. O resumo vira uma nota no card do lead no Deep. ' +
      'No Deep, o lead é movido para "Reunião realizada". Semana = segunda a domingo: se o lead entrou antes desta semana, ' +
      'a reunião também vai para a planilha "Reunião de Períodos Anteriores".</p></div>' +
      '<form class="cartao secao" id="f-reu" novalidate><div class="campos">' +
      '<div class="campo largo"><label for="r-nome">Nome completo do cliente</label><input id="r-nome" required maxlength="120" autocomplete="off"></div>' +
      '<div class="campo"><label for="r-tel">Telefone com DDD</label><input id="r-tel" type="tel" inputmode="tel" maxlength="30" autocomplete="off" placeholder="(51) 99999-9999"><small>Igual ao cadastrado no Deep: é assim que achamos o card.</small></div>' +
      '<div class="campo"><label for="r-email">E-mail do cliente</label><input id="r-email" type="email" inputmode="email" maxlength="120" autocomplete="off"' + SEM_CORRETOR + '><small>Se não tiver o telefone.</small></div>' +
      '<div class="campo"><label for="r-entrada">Quando o lead entrou</label><input id="r-entrada" type="date" required max="' + hoje + '"><small>Data aproximada, se não souber o dia.</small></div>' +
      '<div class="campo"><label for="r-data">Data da reunião</label><input id="r-data" type="date" required max="' + hoje + '" value="' + hoje + '"></div>' +
      '<div class="campo"><label for="r-min">Duração (minutos)</label><input id="r-min" type="number" inputmode="numeric" min="1" max="600" step="1" required></div>' +
      '<div class="campo largo"><label for="r-prox">Próximo passo</label><input id="r-prox" maxlength="200" placeholder="Ex.: mandar simulação até sexta"></div>' +
      '<div class="campo largo"><label for="r-resumo">Resumo e feedback da reunião</label><textarea id="r-resumo" required maxlength="3000" placeholder="Perfil do cliente, o que foi apresentado, o que gostou, objeções, combinados…"></textarea><small id="r-cont">0 / 3000</small></div>' +
      '</div><div id="r-destino" class="msg info" hidden></div>' +
      '<div class="acoes"><button class="btn" type="submit">Lançar reunião</button></div><div id="r-msg"></div></form>' +
      '<div class="secao"><div class="secao-topo"><h2>Minhas reuniões lançadas</h2></div><div id="r-lista"><p class="carregando">Carregando…</p></div></div>';
    const destino = () => {
      const e = $("#r-entrada").value, d = $("#r-data").value, el = $("#r-destino");
      el.hidden = !(e && d && e <= d);
      el.innerHTML = periodoAnterior(e)
        ? "Lead de semana anterior: vai para a <b>planilha de períodos anteriores</b>; no <b>Deep</b>, o lead é movido para <b>Reunião realizada</b> e o resumo vira nota no card."
        : "Lead desta semana: no <b>Deep</b>, o lead é movido para <b>Reunião realizada</b> e o resumo vira nota no card.";
    };
    $("#r-entrada").addEventListener("change", destino);
    $("#r-data").addEventListener("change", destino);
    $("#r-resumo").addEventListener("input", () => { $("#r-cont").textContent = $("#r-resumo").value.length + " / 3000"; });
    $("#f-reu").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const box = $("#r-msg");
      const obj = {
        nome_lead: $("#r-nome").value.trim(),
        telefone_lead: $("#r-tel").value.trim() || null,
        email_lead: limparEmail($("#r-email").value) || null,
        data_entrada_lead: $("#r-entrada").value,
        data_reuniao: $("#r-data").value,
        duracao_min: Number($("#r-min").value),
        proximo_passo: $("#r-prox").value.trim() || null,
        resumo: $("#r-resumo").value.trim(),
      };
      if (obj.nome_lead.split(/\s+/).length < 2) return msgEm(box, "erro", "Escreva o nome completo do cliente.");
      if (!obj.telefone_lead && !obj.email_lead) return msgEm(box, "erro", "Preencha o telefone (ou o e-mail) do cliente: é assim que achamos o card no Deep.");
      if (obj.telefone_lead && soDigitos(obj.telefone_lead).length < 10) return msgEm(box, "erro", "Telefone com DDD, por favor.");
      if (obj.email_lead && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(obj.email_lead)) return msgEm(box, "erro", "Confira o e-mail do cliente.");
      if (!obj.data_entrada_lead) return msgEm(box, "erro", "Preencha quando o lead entrou.");
      if (!obj.data_reuniao) return msgEm(box, "erro", "Preencha a data da reunião.");
      if (obj.data_reuniao > hojeISO()) return msgEm(box, "erro", "A data da reunião não pode ser no futuro.");
      if (obj.data_entrada_lead > obj.data_reuniao) return msgEm(box, "erro", "O lead não pode ter entrado depois da reunião. Confira as datas.");
      if (!Number.isInteger(obj.duracao_min) || obj.duracao_min < 1 || obj.duracao_min > 600) return msgEm(box, "erro", "Duração em minutos, entre 1 e 600.");
      if (obj.resumo.length < 10) return msgEm(box, "erro", "Escreva o resumo do que foi tratado (pelo menos uma frase).");
      await ocupado($("#f-reu .btn"), async () => {
        try {
          await api.inserir("reunioes_anteriores", obj);
          $("#f-reu").reset(); $("#r-data").value = hojeISO(); $("#r-cont").textContent = "0 / 3000"; $("#r-destino").hidden = true;
          msgEm(box, "", "");
          aviso(periodoAnterior(obj.data_entrada_lead)
            ? "Reunião lançada. Em instantes vai para a planilha e, no Deep, o lead vai para Reunião realizada."
            : "Reunião lançada. Em instantes, no Deep, o lead vai para Reunião realizada.");
          carregarReunioes(vivo);
        } catch (e) { msgEm(box, "erro", esc(traduzErro(e))); }
      });
    });
    await carregarReunioes(vivo);
  };

  function itemReuniao(r, podeApagar) {
    const ant = periodoAnterior(r.data_entrada_lead, r.criado_em);
    const planilha = r.status === "fora" || !ant ? '<span class="etiqueta neutra">Lead da semana (só Deep)</span>'
      : r.status === "enviado" ? '<span class="etiqueta enviado">Na planilha</span>'
      : r.status === "erro" ? '<span class="etiqueta erro">Erro na planilha</span>'
      : '<span class="etiqueta pendente">Planilha: aguardando</span>';
    const deep = r.deep_status === "enviado" ? '<span class="etiqueta enviado">Nota no Deep</span>'
      : r.deep_status === "erro" ? '<span class="etiqueta erro">Erro no Deep</span>'
      : '<span class="etiqueta pendente">Deep: aguardando</span>';
    const contato = [r.telefone_lead, r.email_lead].filter(Boolean).map(esc).join(" · ");
    const tudoPendente = r.status === "pendente" && (r.deep_status || "pendente") === "pendente";
    return '<li class="item"><div class="item-corpo">' +
      '<div class="item-titulo">' + esc(r.nome_lead) + "</div>" +
      '<div class="item-linha">Reunião em ' + fmtData(r.data_reuniao) + " · " + fmtNum(r.duracao_min) + " min · lead desde " + fmtData(r.data_entrada_lead) + (contato ? " · " + contato : "") + "</div>" +
      (r.proximo_passo ? '<div class="item-linha">Próximo passo: ' + esc(r.proximo_passo) + "</div>" : "") +
      (r.resumo ? '<div class="item-texto">' + esc(r.resumo) + "</div>" : "") +
      (r.status === "enviado" && r.linha_planilha ? '<div class="item-linha">Na planilha, linha ' + esc(r.linha_planilha) + "</div>" : "") +
      (r.status === "erro" && r.erro ? '<div class="item-linha" style="color:var(--erro)">Planilha: ' + esc(r.erro) + "</div>" : "") +
      (r.deep_status === "erro" && r.deep_erro ? '<div class="item-linha" style="color:var(--erro)">Deep: ' + esc(r.deep_erro) + "</div>" : "") +
      (r.deep_etapa ? '<div class="item-linha"' + (/^Movido|^Já estava/.test(r.deep_etapa) ? "" : ' style="color:var(--alerta)"') + ">Etapa no Deep: " + esc(r.deep_etapa) + "</div>" : "") +
      '</div><div class="item-lado">' + planilha + (r.resumo || r.deep_status !== "pendente" ? deep : "") +
      (podeApagar && tudoPendente ? '<button class="btn pequeno perigo" data-apagar="reunioes_anteriores" data-id="' + esc(r.id) + '">Apagar</button>' : "") +
      "</div></li>";
  }

  async function carregarReunioes(vivo) {
    const rows = await api.listar("reunioes_anteriores", { igual: { user_id: S.perfil.user_id }, ordem: ["criado_em", "desc"], limite: 200 });
    if (!vivo()) return;
    const el = $("#r-lista");
    el.innerHTML = rows.length ? '<ul class="lista">' + rows.map((r) => itemReuniao(r, true)).join("") + "</ul>" : '<div class="vazio">Nenhuma reunião lançada ainda.</div>';
    ligarApagar(el, () => carregarReunioes(vivo));
  }

  function ligarApagar(el, depois) {
    $$("[data-apagar]", el).forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Apagar este lançamento? Ele ainda não foi enviado.")) return;
      await ocupado(b, async () => {
        try { await api.apagar(b.dataset.apagar, b.dataset.id); aviso("Apagado."); depois(); }
        catch (e) { aviso(traduzErro(e)); }
      });
    }));
  }

  // Relatorio pos-reuniao: a aba foi juntada com Reunioes (01/12/2026). Os relatorios
  // antigos (tabela relatorios_reuniao) ainda aparecem na ficha da pessoa para o gerente.
  function itemRelatorio(r, podeApagar) {
    const contato = [r.telefone_lead, r.email_lead].filter(Boolean).map(esc).join(" · ");
    return '<li class="item"><div class="item-corpo">' +
      '<div class="item-titulo">' + esc(r.nome_lead) + "</div>" +
      '<div class="item-linha">Reunião em ' + fmtData(r.data_reuniao) + " · " + esc(RESULTADOS[r.resultado] || r.resultado) + (contato ? " · " + contato : "") + "</div>" +
      (r.proximo_passo ? '<div class="item-linha">Próximo passo: ' + esc(r.proximo_passo) + "</div>" : "") +
      '<div class="item-texto">' + esc(r.feedback) + "</div>" +
      (r.status === "erro" && r.erro ? '<div class="item-linha" style="color:var(--erro);margin-top:6px">' + esc(r.erro) + "</div>" : "") +
      '</div><div class="item-lado">' + etiquetaStatus(r, "Nota no Deep", "Aguardando envio") +
      (podeApagar && r.status === "pendente" ? '<button class="btn pequeno perigo" data-apagar="relatorios_reuniao" data-id="' + esc(r.id) + '">Apagar</button>' : "") +
      "</div></li>";
  }

  // --- Enviar gravacao (direto para a pasta da pessoa no Drive) ---
  telas.gravacao = async (vivo) => {
    const p = S.perfil, hoje = hojeISO();
    const semGoogle = !C.googleClientId && !api.demo;
    const semPasta = !p.pasta_drive_id;
    const bloqueio = semGoogle
      ? "O envio pelo app ainda está sendo liberado (falta ligar o acesso ao Google Drive). Por enquanto, continue subindo as gravações na sua pasta do Drive."
      : semPasta ? "Sua pasta de gravações no Drive ainda não foi ligada ao app. Avise a gestão do time." : "";
    conteudo().innerHTML =
      '<div class="secao"><h1>Enviar gravação</h1>' +
      '<p class="nota">O arquivo vai direto para a sua pasta de gravações no Drive (Online). Envie no dia da reunião: o relatório diário conta o dia em que o arquivo chegou.</p></div>' +
      (bloqueio ? '<div class="msg info secao">' + esc(bloqueio) + "</div>" : "") +
      '<form class="cartao secao" id="f-grav" novalidate><fieldset style="border:0;padding:0;margin:0"' + (bloqueio ? " disabled" : "") + '><div class="campos">' +
      '<div class="campo largo"><label for="g-arq">Arquivo de áudio ou vídeo</label><input id="g-arq" type="file" accept="audio/*,video/*" required></div>' +
      '<div class="campo"><label for="g-nome">Nome do lead</label><input id="g-nome" maxlength="120" required autocomplete="off"></div>' +
      '<div class="campo"><label for="g-data">Data da reunião</label><input id="g-data" type="date" required max="' + hoje + '" value="' + hoje + '"></div>' +
      '</div><div class="acoes"><button class="btn" type="submit">Enviar para o Drive</button><span class="arquivo-escolhido" id="g-info"></span></div>' +
      '<div class="barra" id="g-barra" hidden><div></div></div><div id="g-msg"></div></fieldset></form>' +
      '<div class="secao"><div class="secao-topo"><h2>Enviadas pelo app</h2></div><div id="g-lista"><p class="carregando">Carregando…</p></div></div>';
    $("#g-arq").addEventListener("change", () => {
      const f = $("#g-arq").files[0];
      $("#g-info").textContent = f ? f.name + " · " + fmtTam(f.size) : "";
    });
    $("#f-grav").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const box = $("#g-msg"), f = $("#g-arq").files[0];
      const nome = $("#g-nome").value.trim(), data = $("#g-data").value;
      if (!f) return msgEm(box, "erro", "Escolha o arquivo da gravação.");
      if (!/^(audio|video)\//.test(f.type) && !/\.(mp3|m4a|wav|ogg|opus|aac|mp4|mov|webm|mkv|avi)$/i.test(f.name)) return msgEm(box, "erro", "Esse arquivo não parece áudio nem vídeo.");
      if (nome.length < 3) return msgEm(box, "erro", "Escreva o nome do lead.");
      if (!data || data > hojeISO()) return msgEm(box, "erro", "Confira a data da reunião.");
      const ext = (f.name.match(/\.[A-Za-z0-9]{1,5}$/) || [""])[0];
      const nomeArquivo = data + " - " + nome.replace(/[\\/:*?"<>|]+/g, " ").trim() + ext;
      const barra = $("#g-barra"), miolo = $("#g-barra > div");
      barra.hidden = false; miolo.style.width = "0";
      msgEm(box, "info", "Enviando… não feche esta tela.");
      await ocupado($("#f-grav .btn"), async () => {
        try {
          const id = await enviarParaDrive(f, nomeArquivo, p.pasta_drive_id, (pc) => { miolo.style.width = pc + "%"; });
          await api.inserir("gravacoes", { nome_lead: nome, data_reuniao: data, drive_file_id: id, nome_arquivo: nomeArquivo, tamanho_bytes: f.size });
          msgEm(box, "ok", "Gravação enviada para o Drive: " + esc(nomeArquivo));
          $("#f-grav").reset(); $("#g-data").value = hojeISO(); $("#g-info").textContent = "";
          carregarGravacoes(vivo);
        } catch (e) {
          msgEm(box, "erro", esc(traduzErroGoogle(e)));
        } finally { setTimeout(() => { barra.hidden = true; }, 1500); }
      });
    });
    await carregarGravacoes(vivo);
  };

  function itemGravacao(r) {
    return '<li class="item"><div class="item-corpo"><div class="item-titulo">' + esc(r.nome_arquivo) + "</div>" +
      '<div class="item-linha">' + [r.nome_lead ? esc(r.nome_lead) : "", r.data_reuniao ? "reunião em " + fmtData(r.data_reuniao) : "", r.tamanho_bytes ? fmtTam(r.tamanho_bytes) : "", "enviada " + fmtQuando(r.criado_em)].filter(Boolean).join(" · ") + "</div></div>" +
      '<div class="item-lado"><span class="etiqueta enviado">No Drive</span></div></li>';
  }

  async function carregarGravacoes(vivo) {
    const rows = await api.listar("gravacoes", { igual: { user_id: S.perfil.user_id }, ordem: ["criado_em", "desc"], limite: 100 });
    if (!vivo()) return;
    $("#g-lista").innerHTML = rows.length ? '<ul class="lista">' + rows.map(itemGravacao).join("") + "</ul>" : '<div class="vazio">Nenhuma gravação enviada pelo app ainda.</div>';
  }

  function carregarScript(src) {
    return new Promise((ok, falha) => {
      if ($('script[src="' + src + '"]')) return ok();
      const s = document.createElement("script");
      s.src = src; s.async = true; s.onload = () => ok(); s.onerror = () => falha(new Error("Não consegui abrir o login do Google."));
      document.head.appendChild(s);
    });
  }
  async function tokenGoogle() {
    if (S.tokenGoogle && S.tokenGoogle.vence > Date.now() + 60000) return S.tokenGoogle.token;
    await carregarScript("https://accounts.google.com/gsi/client");
    return new Promise((ok, falha) => {
      const cliente = window.google.accounts.oauth2.initTokenClient({
        client_id: C.googleClientId,
        scope: "https://www.googleapis.com/auth/drive",
        hint: S.perfil.email,
        callback: (r) => {
          if (r.error) return falha(new Error("google:" + r.error));
          S.tokenGoogle = { token: r.access_token, vence: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
          ok(r.access_token);
        },
        error_callback: (e) => falha(new Error("google:" + (e && e.type || "popup"))),
      });
      cliente.requestAccessToken({ prompt: "" });
    });
  }
  async function enviarParaDrive(arquivo, nome, pasta, progresso) {
    if (api.demo) { // simula o envio
      for (let i = 1; i <= 10; i++) { await new Promise((r) => setTimeout(r, 120)); progresso(i * 10); }
      return "demo-" + Date.now();
    }
    const token = await tokenGoogle();
    const tipo = arquivo.type || "application/octet-stream";
    const ini = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": tipo, "X-Upload-Content-Length": String(arquivo.size) },
      body: JSON.stringify({ name: nome, parents: [pasta] }),
    });
    if (!ini.ok) throw new Error("drive:" + ini.status + ":" + (await ini.text()).slice(0, 300));
    const destino = ini.headers.get("Location");
    if (!destino) throw new Error("drive:sem-endereco");
    return new Promise((ok, falha) => {
      const x = new XMLHttpRequest();
      x.open("PUT", destino);
      x.setRequestHeader("Content-Type", tipo);
      x.upload.onprogress = (e) => { if (e.lengthComputable) progresso(Math.round((e.loaded / e.total) * 100)); };
      x.onload = () => {
        if (x.status >= 200 && x.status < 300) { try { ok(JSON.parse(x.responseText).id); } catch (e) { falha(new Error("drive:resposta")); } }
        else falha(new Error("drive:" + x.status + ":" + x.responseText.slice(0, 300)));
      };
      x.onerror = () => falha(new Error("Failed to fetch"));
      x.send(arquivo);
    });
  }
  function traduzErroGoogle(e) {
    const m = String(e && e.message || e);
    if (/google:(popup_closed|access_denied|popup)/.test(m)) return "O login do Google foi fechado ou recusado. Tente de novo e autorize o acesso ao Drive com o seu e-mail da empresa.";
    if (/drive:404/.test(m)) return "Não achei a sua pasta de gravações no Drive (ou você não tem acesso a ela). Avise a gestão do time.";
    if (/drive:403/.test(m)) return "O Google não deixou gravar na sua pasta. Confira se entrou com o e-mail da empresa e avise a gestão se continuar.";
    if (/drive:401/.test(m)) { S.tokenGoogle = null; return "O acesso ao Google venceu. Tente enviar de novo."; }
    if (/drive:/.test(m)) return "O Drive recusou o envio (" + m.replace(/^drive:/, "").slice(0, 120) + ").";
    return traduzErro(e);
  }

  // ------------------------------------------------------------------
  // Telas do gerente
  // ------------------------------------------------------------------
  // --- Performance (gestao): reunioes, gravacoes e avaliacoes de atendimento por especialista ---
  // Avaliacoes = docs da pasta AVALIACOES do Drive (feitos no Cowork), lidos pela ponte.
  // Cada media usa so as avaliacoes daquela pessoa no periodo que tem aquela nota.
  const CRITERIOS = [["clareza", "Clareza"], ["autoridade", "Autoridade"], ["dominio", "Domínio do produto"], ["estrutura", "Estrutura narrativa"], ["conducao", "Condução estratégica"]];
  const fmtNota = (n) => (n === null || n === undefined || isNaN(n) ? "—" : Number(n).toFixed(1).replace(".", ","));
  function media(rows, campo) {
    const v = rows.map((r) => r[campo]).filter((x) => x !== null && x !== undefined).map(Number);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  }
  function notaHtml(n) {
    if (n === null || n === undefined) return '<span class="item-linha">—</span>';
    const cls = n >= 8 ? "enviado" : n >= 7 ? "pendente" : "erro";
    return '<span class="etiqueta ' + cls + ' nota">' + fmtNota(n) + "</span>";
  }
  function listaAvaliacoes(rows, nomePor) {
    return '<ul class="lista">' + rows.map((a) =>
      '<li class="item"><div class="item-corpo"><div class="item-titulo">' + esc(a.nome_doc || "Avaliação") + "</div>" +
      '<div class="item-linha">' + (nomePor ? esc(nomePor(a)) + " · " : "") + "avaliada em " + fmtData(a.data) + "</div>" +
      '<div class="item-linha">' + CRITERIOS.map(([k, rot]) => esc(rot) + " " + fmtNota(a[k])).join(" · ") + "</div></div>" +
      '<div class="item-lado">' + notaHtml(a.geral === null ? null : Number(a.geral)) +
      (a.link ? '<a class="btn pequeno secundario" href="' + esc(a.link) + '" target="_blank" rel="noopener">Abrir</a>' : "") + "</div></li>").join("") + "</ul>";
  }

  telas.performance = async (vivo) => {
    const pr = S.periodo;
    const [perfis, conv, des, aval] = await Promise.all([
      api.listar("perfis", { ordem: ["nome", "asc"] }),
      api.listar("convites", { ordem: ["nome", "asc"] }),
      api.listar("desempenho_dia", { desde: { dia: pr.de }, ate: { dia: pr.ate } }),
      api.listar("avaliacoes", { desde: { data: pr.de }, ate: { data: pr.ate }, ordem: ["data", "desc"] }),
    ]);
    if (!vivo()) return;
    const comConta = new Set(perfis.map((x) => x.email));
    const time = perfis.filter((x) => x.ativo && x.nome_deep && x.papel === "especialista")
      .concat(conv.filter((c) => !comConta.has(c.email) && c.nome_deep && c.papel === "especialista").map((c) => ({ ...c, user_id: null, chave: "c:" + c.email })))
      .sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
    const desPor = {};
    des.forEach((d) => { (desPor[d.responsavel] = desPor[d.responsavel] || []).push(d); });
    Object.keys(desPor).forEach((k) => { desPor[k] = somarDias(desPor[k]); });
    const avPor = {};
    aval.forEach((a) => { (avPor[a.responsavel] = avPor[a.responsavel] || []).push(a); });
    const doTime = aval.filter((a) => time.some((x) => x.nome_deep === a.responsavel));
    const v = (x) => (x === undefined || x === null ? "—" : fmtNum(x));
    const somaTime = (campo) => time.reduce((s, x) => s + ((desPor[x.nome_deep] || {})[campo] || 0), 0);
    const nomePorDeep = Object.fromEntries(time.map((x) => [x.nome_deep, x.nome]));
    const fotos = await fotosDe(time);
    if (!vivo()) return;
    const mediaTime = media(doTime, "geral");
    conteudo().innerHTML =
      '<div class="secao"><div class="secao-topo"><h1>Performance</h1></div>' +
      '<p class="nota">Período: <b>' + rotuloPeriodo(pr) + "</b></p>" + periodoHtml() + "</div>" +
      '<div class="secao">' + numeros([
        [fmtNota(mediaTime), "Nota média das avaliações (time)", { destaque: mediaTime !== null && mediaTime < 7 }],
        [fmtNum(doTime.length), "Avaliações de atendimento"],
        [fmtNum(somaTime("reunioes_deep") + somaTime("reunioes_antigos")), "Reuniões (Deep + clientes antigos)"],
        [fmtNum(somaTime("gravacoes")), "Gravações subidas no Drive"],
      ]) + "</div>" +
      '<div class="secao"><div class="tabela-rolagem"><table><thead><tr>' +
      '<th>Especialista</th><th class="num">Reuniões</th><th class="num">Gravações</th><th class="num">Avaliações</th><th class="num">Nota média</th>' +
      CRITERIOS.map(([, rot]) => '<th class="num">' + esc(rot) + "</th>").join("") + '<th class="num">Última avaliação</th>' +
      "</tr></thead><tbody>" +
      (time.length ? time.map((x) => {
        const d = desPor[x.nome_deep] || { ...ZERO_DES }, av = avPor[x.nome_deep] || [];
        const reun = (d.reunioes_deep === undefined && d.reunioes_antigos === undefined) ? null : (d.reunioes_deep || 0) + (d.reunioes_antigos || 0);
        return '<tr class="clicavel" data-pessoa="' + esc(x.chave || x.user_id) + '"><td><span class="pessoa-nome">' + avatarHtml(x.nome, fotos[x.user_id], 30) + "<b>" + esc(x.nome) + "</b></span></td>" +
          '<td class="num">' + v(reun) + '</td><td class="num">' + v(d.gravacoes) + '</td><td class="num">' + fmtNum(av.length) + "</td>" +
          '<td class="num">' + notaHtml(media(av, "geral")) + "</td>" +
          CRITERIOS.map(([k]) => '<td class="num">' + fmtNota(media(av, k)) + "</td>").join("") +
          '<td class="num">' + (av[0] ? fmtData(av[0].data) + " · " + fmtNota(av[0].geral) : "—") + "</td></tr>";
      }).join("") : '<tr><td colspan="11" style="text-align:center;color:var(--suave)">Ninguém do time cadastrado ainda.</td></tr>') +
      "</tbody></table></div>" +
      '<p class="nota">Reuniões = reuniões no Deep + com clientes antigos (planilha), as mesmas do Dash Online. Gravações = áudios/vídeos subidos na pasta de gravação do Drive. ' +
      "Avaliações = docs da pasta AVALIAÇÕES do Drive, pela data em que a avaliação foi feita; cada média usa só as avaliações da pessoa no período. Nota: verde 8 ou mais, amarelo 7 a 7,9, vermelho abaixo de 7. Clique numa pessoa para ver as avaliações dela.</p></div>" +
      '<div class="secao"><h2 style="margin-bottom:10px">Avaliações do período</h2>' +
      (doTime.length ? listaAvaliacoes(doTime, (a) => nomePorDeep[a.responsavel] || a.pessoa_pasta) : '<div class="vazio">Nenhuma avaliação feita no período.</div>') + "</div>";
    ligarPeriodo(() => ir("performance"));
    $$("tr[data-pessoa]").forEach((tr) => tr.addEventListener("click", () => ir("pessoa", tr.dataset.pessoa)));
  };

  // --- Comissoes: o que a pessoa ja recebeu e o que ainda vai receber, da aba Controle da
  // planilha "Controle pagamento de comissoes" (a ponte copia de hora em hora). Cada um ve so
  // as suas (regra do banco); a adm escolhe a pessoa. Descontos ficam fora (decisao dela).
  const fmtReais = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const GRUPOS_COM = { recebido: ["Recebido", "enviado"], liberado: ["Liberado", "pendente"], a_receber: ["A receber", "neutra"], atrasado: ["Atrasado", "erro"] };
  const somaCom = (rows, g) => rows.filter((r) => !g || r.grupo === g).reduce((a, r) => a + Number(r.valor_parcela || 0), 0);
  const etiquetaCom = (g) => '<span class="etiqueta ' + GRUPOS_COM[g][1] + '">' + GRUPOS_COM[g][0] + "</span>";

  // drill-down dos totais: de quais contratos vem o valor (cada contrato abre as parcelas)
  // VGV da pessoa por venda (vem do TSE pela ponte): dupla = metade, gerente = venda inteira
  const ROT_DET = { recebido: "Já recebido", a_receber: "A receber", vgv: "VGV vendido" };
  const PAPEL_VGV = { corretor: "Sozinho(a) · venda inteira", dupla: "Dupla · metade", gerente: "Gerente · venda inteira" };
  function vendasVgv(rows) {
    const m = {};
    rows.forEach((r) => { const k = (r.venda_id || "") + "|" + (r.contrato || ""); if (!m[k]) m[k] = r; });
    return Object.values(m);
  }
  const somaVgv = (rows) => vendasVgv(rows).reduce((a, r) => a + Number(r.vgv_pessoa || 0), 0);
  function detalheVgv(rows) {
    const l = vendasVgv(rows), com = l.filter((r) => r.vgv_pessoa != null).sort((a, b) => b.vgv_pessoa - a.vgv_pessoa), sem = l.filter((r) => r.vgv_pessoa == null);
    if (!l.length) return '<div class="vazio">Nada aqui.</div>';
    return '<div class="det-com"><div class="det-titulo">VGV vendido: ' + com.length + " venda(s). Venda em dupla conta metade para cada corretor; como gerente, conta a venda inteira.</div>" +
      com.map((r) => '<div class="det-parcela" style="padding-left:14px"><span><b>' + esc(r.contrato || r.venda_id || "—") + "</b><small> · venda " + fmtData(r.data_venda) + " · " + (PAPEL_VGV[r.papel_vgv] || "") +
        (r.papel_vgv === "dupla" ? " de " + fmtMoeda(r.vgv_venda) : "") + "</small></span><span>" + fmtMoeda(r.vgv_pessoa) + "</span></div>").join("") +
      (sem.length ? '<div class="det-titulo" style="border-top:1px solid var(--linha)">Sem VGV (' + sem.length + "): comissão de outro papel na venda, venda cancelada ou não achada no TSE — " +
        sem.map((r) => esc(r.contrato || r.venda_id || "—")).join(", ") + "</div>" : "") + "</div>";
  }

  function detalheCom(rows, qual) {
    if (qual === "vgv") return detalheVgv(rows);
    const doGrupo = rows.filter((r) => (qual === "recebido" ? r.grupo === "recebido" : r.grupo !== "recebido"));
    const porC = {};
    doGrupo.forEach((r) => { const k = r.contrato || r.venda_id || "—"; (porC[k] = porC[k] || []).push(r); });
    const lista = Object.entries(porC).map(([c, l]) => ({ c, l: l.sort((a, b) => ((a.mes_pag || "") > (b.mes_pag || "") ? 1 : -1)), v: somaCom(l) }))
      .sort((a, b) => b.v - a.v);
    if (!lista.length) return '<div class="vazio">Nada aqui.</div>';
    return '<div class="det-com"><div class="det-titulo">' + (qual === "recebido" ? "Já recebido" : "A receber") + ": " + lista.length + " contrato(s) · toque num contrato para ver as parcelas</div>" +
      lista.map((x) => '<details class="det-contrato"><summary><span><b>' + esc(x.c) + "</b>" +
        '<small>venda ' + fmtData(x.l[0].data_venda) + " · " + x.l.length + " parcela(s)" + (x.l.some((r) => r.grupo === "atrasado") ? " · " + etiquetaCom("atrasado") : "") + "</small></span>" +
        "<b>" + fmtReais(x.v) + "</b></summary>" +
        x.l.map((r) => '<div class="det-parcela"><span>' + (r.mes_pag ? nomeMes(r.mes_pag.slice(0, 7)) : "Sem mês") + ' <small>' + esc(r.status || "") + "</small></span><span>" + fmtReais(r.valor_parcela) + "</span></div>").join("") +
        "</details>").join("") + "</div>";
  }

  // --- Tabela de vendas (pedido 07/12/2026): livro da tabela do mes. So as unidades da
  // tabela do mes (simulador), fracoes livres do TSE, planta; PDF e simuladores para baixar.
  // A ponte atualiza sozinha quando a pasta do mes muda e de hora em hora (vendas somem).
  const URL_PLANTAS = "https://emissaocontrato-lgtm.github.io/Painel-comercial/";
  const ORDEM_MOD = ["INTEGRAL", "13 SEMANAS", "6 SEMANAS", "4 SEMANAS"];
  const nomeMod = (m) => (m === "INTEGRAL" ? "Integral" : m.toLowerCase());
  const ARQ_TABELA = [["pdf", "Tabela em PDF"], ["simulador", "Simulador"]]; // upgrade fica fora (ela, 07/12/2026)
  const m2 = (v) => (v == null ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + " m²");

  function paginaUnidade(u, i, total) {
    const integral = u.modalidade === "INTEGRAL";
    const fr = u.fracoes || [];
    return '<article class="pagina" data-pag="' + i + '"><div class="pag-topo"><div><small>Bloco ' + esc(u.bloco) + (u.andar ? " · " + esc(u.andar) : "") + "</small>" +
      "<h2>" + esc(u.codigo) + '</h2></div><div class="pag-tags"><span class="etiqueta neutra">' + esc(nomeMod(u.modalidade)) + "</span>" +
      (u.pne ? ' <span class="etiqueta neutra">PNE</span>' : "") + ' <span class="etiqueta enviado">Vista ' + esc(u.vista) + "</span></div></div>" +
      (u.planta ? '<a class="planta" href="' + URL_PLANTAS + esc(u.planta) + '" target="_blank" rel="noopener" title="Abrir a planta"><img src="' + URL_PLANTAS + esc(u.planta) +
        '" alt="Planta da ' + esc(u.codigo) + '" loading="lazy"><span>toque para ampliar</span></a>' : '<div class="planta vazia">Planta não disponível</div>') +
      '<div class="pag-ficha"><div><span>Área coberta</span><b>' + m2(u.area_coberta) + "</b></div><div><span>Terraço</span><b>" + m2(u.terraco) + "</b></div>" +
      "<div><span>Área total</span><b>" + m2(u.area_total) + "</b></div></div>" +
      '<div class="pag-preco"><span>' + (integral ? "Preço da unidade inteira" : "Preço por fração (" + esc(nomeMod(u.modalidade)) + ")") + "</span><b>" + fmtMoeda(u.preco) + "</b></div>" +
      '<div class="pag-cond"><div><span>Entrada 20%</span><b>' + fmtReais(u.entrada) + "</b></div><div><span>4 anuais de</span><b>" + fmtReais(u.anual) + "</b></div>" +
      "<div><span>60 mensais de</span><b>" + fmtReais(u.mensal) + "</b></div></div>" +
      '<div class="pag-fracoes"><span>' + (integral ? "Frações da unidade (" + fr.length + ", todas livres)" : "Frações livres (" + fr.length + ")") + "</span><div>" +
      fr.map((f) => '<span class="fracao">' + f.n + "</span>").join("") + "</div></div>" +
      '<div class="pag-rodape">' + (i + 1) + " / " + total + "</div></article>";
  }

  telas.tabela = async (vivo) => {
    const rows = await api.listar("tabela_vendas", { igual: { id: "atual" } });
    if (!vivo()) return;
    const t = rows[0] && rows[0].dados;
    if (!t) { conteudo().innerHTML = '<div class="secao"><h1>Tabela de vendas</h1></div><div class="vazio">A tabela do mês ainda não foi carregada.</div>'; return; }
    const unid = [...t.unidades].sort((a, b) => ORDEM_MOD.indexOf(a.modalidade) - ORDEM_MOD.indexOf(b.modalidade) || a.ordem - b.ordem);
    const mods = ORDEM_MOD.filter((m) => unid.some((u) => u.modalidade === m));
    if (S.tabFiltro && S.tabFiltro !== "todas" && !mods.includes(S.tabFiltro)) S.tabFiltro = "todas";
    const filtro = S.tabFiltro || "todas";
    const lista = unid.filter((u) => filtro === "todas" || u.modalidade === filtro);
    const total = lista.length + 1;
    const capa = '<article class="pagina capa" data-pag="0"><div class="capa-marca">KEMPINSKI · LAJE DE PEDRA</div><h2>Tabela de vendas</h2><div class="capa-mes">' + esc(t.mes) + "</div>" +
      '<p class="capa-sub">' + lista.length + " unidade(s)" + (filtro !== "todas" ? " · " + esc(nomeMod(filtro)) : "") + " · " + esc(t.condicao || "") + "</p>" +
      '<div class="capa-indice">' + mods.filter((m) => filtro === "todas" || m === filtro).map((m) => "<div><b>" + esc(nomeMod(m)) + "</b>" +
        lista.map((u, k) => (u.modalidade === m ? '<button type="button" class="ir-pag" data-ir-pag="' + (k + 1) + '">' + esc(u.codigo) + (u.pne ? " PNE" : "") + "</button>" : "")).join("") + "</div>").join("") + "</div>" +
      '<p class="capa-nota">Tabela de ' + fmtData(t.data_tabela) + (t.data_atualizacao && t.data_atualizacao !== t.data_tabela ? " · atualizada em " + fmtData(t.data_atualizacao) : "") +
      '. Frações livres conforme o TSE; vendeu, sai do livro. Arraste para o lado para passar as páginas.</p><div class="pag-rodape">1 / ' + total + "</div></article>";

    conteudo().innerHTML =
      '<div class="secao"><div class="secao-topo"><h1>Tabela de vendas · ' + esc(t.mes) + "</h1></div>" +
      '<div class="tab-arquivos">' + ARQ_TABELA.filter(([k]) => t.arquivos && t.arquivos[k] && t.arquivos[k].storage).map(([k, rot]) =>
        '<button type="button" class="btn secundario" data-arq="' + k + '">⬇ ' + rot + "</button>").join("") + '</div><div id="t-msg"></div>' +
      '<div class="tab-filtros">' + [["todas", "Todas"]].concat(mods.map((m) => [m, nomeMod(m)])).map(([k, rot]) =>
        '<button type="button" class="chip' + (k === filtro ? " ativo" : "") + '" data-filtro="' + esc(k) + '">' + esc(rot.charAt(0).toUpperCase() + rot.slice(1)) + "</button>").join("") + "</div></div>" +
      '<div class="livro-caixa"><button type="button" class="livro-seta" data-seta="-1" aria-label="Página anterior">‹</button>' +
      '<div class="livro" id="livro" tabindex="0" aria-label="Livro da tabela">' + capa + lista.map((u, k) => paginaUnidade(u, k + 1, total)).join("") + "</div>" +
      '<button type="button" class="livro-seta" data-seta="1" aria-label="Próxima página">›</button></div>' +
      '<p class="nota">Valores de tabela do mês, com a condição padrão (entrada 20%, 4 anuais e 60 mensais). Para outras condições use o simulador. Atualiza sozinho quando a tabela ou o simulador do mês são salvos.</p>';

    const livro = $("#livro");
    const irPag = (n) => livro.scrollTo({ left: n * livro.clientWidth, behavior: "smooth" });
    const atual = () => Math.round(livro.scrollLeft / Math.max(1, livro.clientWidth));
    $$("[data-seta]").forEach((b) => b.addEventListener("click", () => irPag(Math.max(0, Math.min(total - 1, atual() + Number(b.dataset.seta))))));
    $$("[data-ir-pag]").forEach((b) => b.addEventListener("click", () => irPag(Number(b.dataset.irPag))));
    livro.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") irPag(Math.min(total - 1, atual() + 1)); if (e.key === "ArrowLeft") irPag(Math.max(0, atual() - 1)); });
    $$("[data-filtro]").forEach((b) => b.addEventListener("click", () => { S.tabFiltro = b.dataset.filtro; ir("tabela"); }));
    $$("[data-arq]").forEach((b) => b.addEventListener("click", async () => {
      const a = t.arquivos[b.dataset.arq];
      try {
        const url = await api.urlArquivoTabela(a.storage, a.nome);
        const l = document.createElement("a"); l.href = url; l.download = a.nome; l.rel = "noopener"; document.body.appendChild(l); l.click(); l.remove();
      } catch (e) { msgEm($("#t-msg"), "erro", "Não consegui baixar agora: " + esc(traduzErro(e))); }
    }));
  };

  telas.comissoes = async (vivo) => {
    const souAdm = S.perfil.papel === "admin";
    const todas = await api.listar("comissoes", { ordem: ["mes_pag", "asc"] });
    if (!vivo()) return;
    const pessoas = [...new Map(todas.map((r) => [r.email, r.nome_planilha])).entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
    const meu = (S.perfil.email || "").toLowerCase();
    if (!S.comPessoa || !pessoas.some(([e]) => e === S.comPessoa)) S.comPessoa = pessoas.some(([e]) => e === meu) ? meu : (pessoas[0] || [""])[0];
    const rows = todas.filter((r) => r.email === S.comPessoa);
    const nomeTit = (n) => String(n || "").toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
    const seletor = souAdm && pessoas.length > 1
      ? '<div class="periodo"><select id="c-pessoa" aria-label="Escolher pessoa">' + pessoas.map(([e, n]) => '<option value="' + esc(e) + '"' + (e === S.comPessoa ? " selected" : "") + ">" + esc(nomeTit(n)) + "</option>").join("") + "</select></div>"
      : "";
    const mesHoje = hojeISO().slice(0, 7);

    // proximos pagamentos (tudo que nao foi recebido), por mes
    const porMes = {};
    rows.filter((r) => r.grupo !== "recebido").forEach((r) => { const m = (r.mes_pag || "").slice(0, 7); (porMes[m] = porMes[m] || []).push(r); });
    // recebido por mes (mais recente primeiro)
    const recPorMes = {};
    rows.filter((r) => r.grupo === "recebido").forEach((r) => { const m = (r.mes_pag || "").slice(0, 7); recPorMes[m] = (recPorMes[m] || 0) + Number(r.valor_parcela || 0); });
    // por venda: total = soma das parcelas da pessoa naquela venda (mesma base do recebido/falta)
    const vendas = {};
    rows.forEach((r) => { const k = (r.venda_id || "") + "|" + (r.contrato || ""); (vendas[k] = vendas[k] || []).push(r); });
    const listaVendas = Object.values(vendas).map((v) => {
      const prox = v.filter((r) => r.grupo !== "recebido").sort((a, b) => ((a.mes_pag || "") > (b.mes_pag || "") ? 1 : -1))[0];
      const total = somaCom(v), rec = somaCom(v, "recebido");
      return { contrato: v[0].contrato || v[0].venda_id, data: v[0].data_venda, total, recebido: rec, falta: total - rec, atrasado: somaCom(v, "atrasado") > 0, prox,
        vgv: v[0].vgv_pessoa, papel: v[0].papel_vgv };
    }).sort((a, b) => ((b.data || "") > (a.data || "") ? 1 : -1));
    const abertas = listaVendas.filter((v) => v.falta > 0.004), quitadas = listaVendas.filter((v) => v.falta <= 0.004);
    const tabelaVendas = (lista) => '<div class="tabela-rolagem"><table><thead><tr><th>Contrato</th><th>Venda</th><th class="num">Comissão total</th><th class="num">Recebido</th><th class="num">Falta receber</th><th class="num">Próxima parcela</th><th class="num">VGV (sua parte)</th></tr></thead><tbody>' +
      lista.map((v) => "<tr><td><b>" + esc(v.contrato || "—") + "</b>" + (v.atrasado ? " " + etiquetaCom("atrasado") : "") + "</td><td>" + fmtData(v.data) + '</td><td class="num">' + fmtReais(v.total) +
        '</td><td class="num">' + fmtReais(v.recebido) + '</td><td class="num">' + (v.falta > 0.004 ? "<b>" + fmtReais(v.falta) + "</b>" : "—") +
        '</td><td class="num">' + (v.prox && v.prox.mes_pag ? nomeMes(v.prox.mes_pag.slice(0, 7)) + " · " + fmtReais(v.prox.valor_parcela) : "—") +
        '</td><td class="num">' + (v.vgv != null ? fmtMoeda(v.vgv) + (v.papel === "dupla" ? ' <span class="etiqueta neutra">½ dupla</span>' : v.papel === "gerente" ? ' <span class="etiqueta neutra">gerente</span>' : "") : "—") + "</td></tr>").join("") + "</tbody></table></div>";

    conteudo().innerHTML =
      '<div class="secao"><div class="secao-topo"><h1>Comissões' + (souAdm && S.comPessoa !== meu && rows[0] ? " · " + esc(nomeTit(rows[0].nome_planilha)) : "") + "</h1></div>" + seletor + "</div>" +
      (!rows.length ? '<div class="vazio">Nenhuma comissão sua na planilha de controle ainda.</div>' :
      '<div class="secao"><div class="numeros">' +
        [["recebido", fmtReais(somaCom(rows, "recebido"))], ["a_receber", fmtReais(somaCom(rows) - somaCom(rows, "recebido"))], ["vgv", fmtMoeda(somaVgv(rows))]].map(([k, v]) =>
          '<button type="button" class="numero' + (S.comDet === k ? " aberto" : "") + '" data-det="' + k + '" aria-expanded="' + (S.comDet === k) + '"><b>' + v + "</b><span>" + ROT_DET[k] +
          " · " + (S.comDet === k ? "fechar" : "ver contratos") + "</span></button>").join("") +
      '</div><div id="c-det">' + (S.comDet ? detalheCom(rows, S.comDet) : "") + "</div></div>" +
      '<div class="secao"><h2 style="margin-bottom:10px">Próximos pagamentos</h2>' +
      (Object.keys(porMes).length ? '<div class="tabela-rolagem"><table><thead><tr><th>Mês e parcelas</th><th class="num">Total do mês</th></tr></thead><tbody>' +
        Object.keys(porMes).sort().map((m) => {
          const l = porMes[m];
          return "<tr><td><b>" + (m ? nomeMes(m) : "Sem mês") + "</b>" + (m && m < mesHoje ? '<div class="item-linha">mês já passou</div>' : "") +
            l.map((r) => '<div class="item-linha">' + esc(r.contrato || r.venda_id || "") + " · " + fmtReais(r.valor_parcela) + " " + etiquetaCom(r.grupo) + "</div>").join("") +
            '</td><td class="num" style="vertical-align:top"><b>' + fmtReais(somaCom(l)) + "</b></td></tr>";
        }).join("") + "</tbody></table></div>" : '<div class="vazio">Nada a receber: tudo já foi pago.</div>') + "</div>" +
      '<div class="secao"><h2 style="margin-bottom:10px">Vendas com parcelas a receber</h2>' + (abertas.length ? tabelaVendas(abertas) : '<div class="vazio">Nenhuma venda com parcela em aberto.</div>') + "</div>" +
      '<div class="secao"><h2 style="margin-bottom:10px">Recebido mês a mês</h2>' +
      (Object.keys(recPorMes).length ? '<div class="tabela-rolagem"><table><thead><tr><th>Mês</th><th class="num">Recebido</th></tr></thead><tbody>' +
        Object.keys(recPorMes).sort().reverse().map((m) => "<tr><td>" + (m ? nomeMes(m) : "Sem mês") + '</td><td class="num">' + fmtReais(recPorMes[m]) + "</td></tr>").join("") + "</tbody></table></div>"
        : '<div class="vazio">Nenhum pagamento recebido ainda.</div>') + "</div>" +
      (quitadas.length ? '<div class="secao"><details><summary>Vendas já quitadas (' + quitadas.length + ")</summary>" + tabelaVendas(quitadas) + "</details></div>" : "") +
      '<p class="nota">Vem da planilha de controle de comissões (atualiza de hora em hora). Recebido = marcado como pago na planilha. ' +
      "A receber = todo o resto, conforme o parcelamento (inclui liberado e o que é fora do TS); parcela com a etiqueta Atrasado = cliente inadimplente, a comissão sai quando ele pagar. Descontos não aparecem aqui. VGV vendido = valor das vendas ativas no TSE em que você foi corretor(a): venda em dupla conta metade para cada; como gerente, conta a venda inteira. Dúvidas sobre valores: fale com o administrativo.</p>");
    const sel = $("#c-pessoa");
    if (sel) sel.addEventListener("change", () => { S.comPessoa = sel.value; S.comDet = null; ir("comissoes"); });
    $$("[data-det]").forEach((b) => b.addEventListener("click", () => {
      S.comDet = S.comDet === b.dataset.det ? null : b.dataset.det;
      $$("[data-det]").forEach((x) => {
        const on = x.dataset.det === S.comDet;
        x.classList.toggle("aberto", on); x.setAttribute("aria-expanded", on);
        x.querySelector("span").textContent = ROT_DET[x.dataset.det] + " · " + (on ? "fechar" : "ver contratos");
      });
      $("#c-det").innerHTML = S.comDet ? detalheCom(rows, S.comDet) : "";
      if (S.comDet) $("#c-det").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }));
  };

  telas.time = async (vivo) => {
    const pr = S.periodo;
    const [perfis, pend, des, reun, rel, sinc, conv] = await Promise.all([
      api.listar("perfis", { ordem: ["nome", "asc"] }),
      api.listar("pendencias_qualificacao", {}),
      api.listar("desempenho_dia", { desde: { dia: pr.de }, ate: { dia: pr.ate } }),
      api.listar("reunioes_anteriores", { desde: { data_reuniao: pr.de }, ate: { data_reuniao: pr.ate } }),
      api.listar("relatorios_reuniao", { desde: { data_reuniao: pr.de }, ate: { data_reuniao: pr.ate } }),
      api.listar("sincronizacoes", { ordem: ["rodou_em", "desc"], limite: 1 }),
      api.listar("convites", { ordem: ["nome", "asc"] }),
    ]);
    if (!vivo()) return;
    // quem ja tem conta + quem so tem convite (cadastrado, ainda sem conta: aparece com os numeros do Deep)
    const comConta = new Set(perfis.map((x) => x.email));
    const time = perfis.filter((x) => x.ativo && (x.papel === "especialista" || x.nome_deep))
      .concat(conv.filter((c) => !comConta.has(c.email) && (c.papel === "especialista" || c.nome_deep))
        .map((c) => ({ ...c, user_id: null, semConta: true, chave: "c:" + c.email })))
      .sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
    const conta = (rows, chave) => rows.reduce((m, r) => { m[r[chave]] = (m[r[chave]] || 0) + 1; return m; }, {});
    const pendPor = conta(pend, "responsavel"), reuPor = conta(reun, "user_id"), relPor = conta(rel, "user_id");
    const errosPor = conta(reun.concat(rel).filter((r) => r.status === "erro" || r.deep_status === "erro"), "user_id");
    const desPor = {};
    des.forEach((d) => { (desPor[d.responsavel] = desPor[d.responsavel] || []).push(d); });
    Object.keys(desPor).forEach((k) => { desPor[k] = somarDias(desPor[k]); });
    const fotoDes = ultimaFoto(des);
    const v = (x) => (x === undefined || x === null ? "—" : fmtNum(x));
    const ultima = sinc[0];
    const totalPend = time.reduce((s, x) => s + (pendPor[x.nome_deep] || 0), 0);
    const totalErros = Object.values(errosPor).reduce((a, b) => a + b, 0);
    const fotos = await fotosDe(time);
    if (!vivo()) return;

    conteudo().innerHTML =
      '<div class="secao"><div class="secao-topo"><h1>Time Online</h1>' +
      "</div>" + '<p class="nota">Período: <b>' + rotuloPeriodo(pr) + "</b></p>" + periodoHtml() +
      '<p class="nota">' + (ultima ? "Última atualização da ponte " + fmtQuando(ultima.rodou_em) + (ultima.ok ? "" : " (com aviso)") : "A ponte ainda não rodou nenhuma vez.") + "</p></div>" +
      '<div class="secao">' + numeros([
        [fmtNum(totalPend), "Falta qualificar (hoje, time todo)", { destaque: totalPend > 0 }],
        [fmtNum(reun.length), "Reuniões lançadas no app no período"],
        [fmtNum(totalErros), "Lançamentos com erro no envio", { ir: totalErros ? "ponte" : null, destaque: totalErros > 0 }],
      ]) + "</div>" +
      '<div class="secao"><div class="tabela-rolagem"><table><thead><tr>' +
      '<th>Especialista</th><th class="num">Falta qualificar</th><th class="num">Leads</th><th class="num">Qualificados</th><th class="num">Reuniões (Deep)</th>' +
      '<th class="num">Clientes antigos</th><th class="num">Reuniões (app)</th><th class="num">Gravações</th><th class="num">Vendas</th><th class="num">Erros</th>' +
      "</tr></thead><tbody>" +
      (time.length ? time.map((x) => {
        const d = x.nome_deep ? desPor[x.nome_deep] || { ...ZERO_DES } : {};
        const pq = pendPor[x.nome_deep] || 0, er = errosPor[x.user_id] || 0;
        return '<tr class="clicavel" data-pessoa="' + esc(x.chave || x.user_id) + '"><td><span class="pessoa-nome">' + avatarHtml(x.nome, fotos[x.user_id], 30) + "<b>" + esc(x.nome) + "</b></span>" +
          (x.semConta ? ' <span class="etiqueta neutra">sem conta</span>' : "") + "</td>" +
          '<td class="num' + (pq ? " alerta-num" : "") + '">' + (x.nome_deep ? fmtNum(pq) : "—") + "</td>" +
          '<td class="num">' + v(d.leads) + '</td><td class="num">' + v(d.qualificados) + '</td><td class="num">' + v(d.reunioes_deep) + "</td>" +
          '<td class="num">' + v(d.reunioes_antigos) + '</td><td class="num">' + fmtNum(reuPor[x.user_id] || 0) + '</td><td class="num">' + v(d.gravacoes) + "</td>" +
          '<td class="num">' + v(d.vendas) + '</td><td class="num' + (er ? " alerta-num" : "") + '">' + fmtNum(er) + "</td></tr>";
      }).join("") : '<tr><td colspan="10" style="text-align:center;color:var(--suave)">Ninguém do time cadastrado ainda. Cadastre em Pessoas e convites.</td></tr>') +
      "</tbody></table></div>" +
      '<p class="nota">Leads, qualificados, reuniões (Deep), clientes antigos, gravações e vendas vêm da ponte (mesmas bases do Dash Online)' +
      (fotoDes ? ", foto " + fmtQuando(fotoDes) : "") + '. "—" = número ainda não chegou. Falta qualificar é a situação de hoje. Clique numa pessoa para ver os detalhes.</p></div>';
    ligarPeriodo(() => ir("time"));
    $$("tr[data-pessoa]").forEach((tr) => tr.addEventListener("click", () => ir("pessoa", tr.dataset.pessoa)));
  };

  telas.pessoa = async (vivo, userId) => {
    const pr = S.periodo;
    const soConvite = String(userId || "").startsWith("c:");
    const pp = soConvite ? await api.listar("convites", { igual: { email: userId.slice(2) } })
                         : await api.listar("perfis", { igual: { user_id: userId } });
    const x = pp[0];
    if (!x) { ir("time"); return; }
    const semApp = () => [];
    const [pend, des, reun, rel, grav, avx] = await Promise.all([
      x.nome_deep ? api.listar("pendencias_qualificacao", { igual: { responsavel: x.nome_deep }, ordem: ["entrada", "desc"] }) : [],
      x.nome_deep ? api.listar("desempenho_dia", { igual: { responsavel: x.nome_deep }, desde: { dia: pr.de }, ate: { dia: pr.ate } }) : [],
      soConvite ? semApp() : api.listar("reunioes_anteriores", { igual: { user_id: userId }, ordem: ["data_reuniao", "desc"], limite: 100 }),
      soConvite ? semApp() : api.listar("relatorios_reuniao", { igual: { user_id: userId }, ordem: ["data_reuniao", "desc"], limite: 100 }),
      soConvite ? semApp() : api.listar("gravacoes", { igual: { user_id: userId }, ordem: ["criado_em", "desc"], limite: 50 }),
      x.nome_deep ? api.listar("avaliacoes", { igual: { responsavel: x.nome_deep }, desde: { data: pr.de }, ate: { data: pr.ate }, ordem: ["data", "desc"] }) : [],
    ]);
    if (!vivo()) return;
    const [qx, meuDeepG] = await Promise.all([qualificacoesDe(pend), deepDe(S.perfil.user_id)]);
    pend._quals = qx;
    const fotoX = (await fotosDe([x]))[x.user_id];
    if (!vivo()) return;
    const secao = (titulo, n, corpo) => '<details class="secao cartao"' + (n ? " open" : "") + '><summary style="cursor:pointer"><h2 style="display:inline">' + titulo + '</h2> <span class="etiqueta neutra">' + fmtNum(n) + "</span></summary><div style=\"margin-top:12px\">" + corpo + "</div></details>";
    conteudo().innerHTML =
      '<div class="secao"><button class="link" data-ir="time">← Voltar para o time</button></div>' +
      '<div class="secao ficha-topo">' + avatarHtml(x.nome, fotoX, 72) + '<div><h1>' + esc(x.nome) + '</h1><p class="nota">' + esc(x.email) + (x.nome_deep ? " · no Deep: " + esc(x.nome_deep) : " · sem nome do Deep ligado") +
      (soConvite ? " · ainda sem conta no app (" + (x.liberado ? "acesso liberado" : "acesso travado") + ")" : "") + "</p></div></div>" +
      '<div class="secao"><h2 style="margin-bottom:6px">Números de ' + rotuloPeriodo(pr) + "</h2>" + periodoHtml() + (x.nome_deep ? numerosDesempenho(somarDias(des)) : '<div class="vazio">Sem nome do Deep ligado: ajuste em Pessoas e convites.</div>') + "</div>" +
      secao("Avaliações de atendimento em " + rotuloPeriodo(pr), avx.length, avx.length
        ? '<p class="nota" style="margin-top:0">Nota média ' + fmtNota(media(avx, "geral")) + " · " + CRITERIOS.map(([k, rot]) => esc(rot) + " " + fmtNota(media(avx, k))).join(" · ") + "</p>" + listaAvaliacoes(avx)
        : '<div class="vazio">Nenhuma avaliação no período.</div>') +
      secao("Falta qualificar", pend.length, pend.length ? listaPendencias(pend, pend._quals, deepPodeQualificar(meuDeepG), !!meuDeepG && meuDeepG.status === "erro") : '<div class="vazio">Nada pendente.</div>') +
      secao("Reuniões lançadas no app", reun.length, reun.length ? '<ul class="lista">' + reun.map((r) => itemReuniao(r, false)).join("") + "</ul>" : '<div class="vazio">Nenhuma reunião lançada pelo app.</div>') +
      (rel.length ? secao("Relatórios pós-reunião (antigos)", rel.length, '<ul class="lista">' + rel.map((r) => itemRelatorio(r, false)).join("") + "</ul>") : "") +
      secao("Gravações enviadas pelo app", grav.length, grav.length ? '<ul class="lista">' + grav.map(itemGravacao).join("") + "</ul>" : '<div class="vazio">Nenhuma gravação enviada pelo app.</div>');
    ligarPeriodo(() => ir("pessoa", userId));
    ligarQualificar(conteudo(), pend, () => ir("pessoa", userId));
  };

  telas.pessoas = async (vivo) => {
    const souAdm = S.perfil.papel === "admin";
    const [conv, perfis, logins] = await Promise.all([
      api.listar("convites", { ordem: ["nome", "asc"] }),
      api.listar("perfis", { ordem: ["nome", "asc"] }),
      souAdm ? api.listar("deep_logins", {}) : [],
    ]);
    if (!vivo()) return;
    const deepPor = Object.fromEntries(logins.map((d) => [d.user_id, d]));
    const porEmail = Object.fromEntries(perfis.map((x) => [x.email, x]));
    const emails = Array.from(new Set(conv.map((c) => c.email).concat(perfis.map((x) => x.email))));
    const pessoas = emails.map((e) => {
      const c = conv.find((k) => k.email === e) || {}, pf = porEmail[e];
      return { email: e, conta: pf || null, ...c, ...(pf ? { nome: pf.nome, nome_planilha: pf.nome_planilha, nome_deep: pf.nome_deep, pasta_drive_id: pf.pasta_drive_id, papel: pf.papel } : {}) };
    }).sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));
    const linkApp = location.origin + location.pathname;
    const papelTxt = { especialista: "Especialista", gerente: "Gerente", admin: "Administração" };

    conteudo().innerHTML =
      '<div class="secao"><div class="secao-topo"><h1>Pessoas e convites</h1><button class="btn secundario pequeno" id="p-copiar">Copiar link do app</button></div>' +
      '<p class="nota">Só entra no app quem tem convite com o acesso liberado. Cadastrar não manda nada: a pessoa já aparece na aba Time, mas só consegue criar a conta depois que você clicar em "Liberar acesso" e mandar o link do app (ela entra em "Primeiro acesso: criar minha conta" com esse mesmo e-mail).</p></div>' +
      '<form class="cartao secao" id="f-conv" novalidate><h2 id="c-titulo" style="margin-bottom:12px">Novo convite</h2><div class="campos">' +
      '<div class="campo"><label for="c-nome">Nome</label><input id="c-nome" required maxlength="80" placeholder="Nome Sobrenome"></div>' +
      '<div class="campo"><label for="c-email">E-mail</label><input id="c-email" type="email" required maxlength="120"' + SEM_CORRETOR + '></div>' +
      '<div class="campo"><label for="c-papel">Papel</label><select id="c-papel"><option value="especialista">Especialista</option><option value="gerente">Gerente</option><option value="admin">Administração</option></select></div>' +
      '<div class="campo"><label for="c-deep">Nome no Deep</label><input id="c-deep" maxlength="80" placeholder="Igual ao responsável no Deep"><small>Liga pendências e números.</small></div>' +
      '<div class="campo"><label for="c-plan">Nome na planilha de reuniões</label><input id="c-plan" maxlength="40" placeholder="NOME"><small>Como aparece na coluna A.</small></div>' +
      '<div class="campo"><label for="c-pasta">Pasta de gravações no Drive</label><input id="c-pasta" maxlength="200" placeholder="Link ou ID da pasta"></div>' +
      '<div class="campo largo" id="c-lib-campo"><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="c-liberar" style="width:auto;min-height:0"> Já liberar o acesso ao app</label><small>Sem marcar, a pessoa fica cadastrada com o acesso travado.</small></div>' +
      '</div><div class="acoes"><button class="btn" type="submit">Salvar convite</button><button class="btn secundario" type="button" id="c-limpar" hidden>Cancelar edição</button></div><div id="c-msg"></div></form>' +
      '<div class="secao"><ul class="lista">' + pessoas.map((x) => {
        const sit = !x.conta ? (x.liberado ? '<span class="etiqueta neutra">Liberado (sem conta ainda)</span>' : '<span class="etiqueta pendente">Acesso travado</span>')
          : x.conta.ativo ? '<span class="etiqueta enviado">Conta ativa</span>' : '<span class="etiqueta erro">Desativado</span>';
        const eu = x.conta && x.conta.user_id === S.perfil.user_id;
        return '<li class="item"><div class="item-corpo"><div class="item-titulo">' + esc(x.nome || x.email) + "</div>" +
          '<div class="item-linha">' + esc(x.email) + " · " + esc(papelTxt[x.papel] || x.papel || "") + "</div>" +
          '<div class="item-linha">Deep: ' + (x.nome_deep ? esc(x.nome_deep) : "<i>não ligado</i>") + " · Planilha: " + (x.nome_planilha ? esc(x.nome_planilha) : "<i>não ligado</i>") + " · Pasta: " + (x.pasta_drive_id ? "ligada" : "<i>não ligada</i>") + "</div>" +
          (souAdm && x.conta ? '<div class="form-deep-pessoa" data-form-deep="' + esc(x.conta.user_id) + '" hidden>' + formDeepHtml("fd-" + x.conta.user_id.slice(0, 8), (deepPor[x.conta.user_id] || {}).deep_email || x.email, deepPor[x.conta.user_id]) + "</div>" : "") +
          '</div><div class="item-lado">' + sit +
          (souAdm && x.conta ? situacaoDeep(deepPor[x.conta.user_id], true) + '<button class="btn pequeno secundario" data-abrir-deep="' + esc(x.conta.user_id) + '">Login do Deep</button>' : "") +
          '<button class="btn pequeno secundario" data-editar="' + esc(x.email) + '">Editar</button>' +
          (!x.conta && x.liberado ? '<button class="btn pequeno" data-convite="' + esc(x.email) + '">Enviar convite</button>' +
            '<button class="btn pequeno secundario" data-copiar-convite="' + esc(x.email) + '">Copiar convite</button>' : "") +
          (!x.conta ? '<button class="btn pequeno ' + (x.liberado ? "perigo" : "") + '" data-liberar="' + esc(x.email) + '" data-valor="' + (x.liberado ? "0" : "1") + '">' + (x.liberado ? "Travar acesso" : "Liberar acesso") + "</button>" : "") +
          (x.conta && !eu ? '<button class="btn pequeno ' + (x.conta.ativo ? "perigo" : "secundario") + '" data-ativo="' + esc(x.conta.user_id) + '" data-valor="' + (x.conta.ativo ? "0" : "1") + '">' + (x.conta.ativo ? "Desativar" : "Reativar") + "</button>" : "") +
          "</div></li>";
      }).join("") + "</ul></div>";

    $$("[data-abrir-deep]").forEach((b) => b.addEventListener("click", () => {
      const caixa = $('[data-form-deep="' + b.dataset.abrirDeep + '"]');
      caixa.hidden = !caixa.hidden;
    }));
    $$("[data-form-deep]").forEach((caixa) => ligarFormDeep($("form", caixa), caixa.dataset.formDeep, () => ir("pessoas")));
    $("#p-copiar").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(linkApp); aviso("Link copiado: " + linkApp); } catch (e) { prompt("Copie o link do app:", linkApp); }
    });
    const form = $("#f-conv"), box = $("#c-msg");
    let editando = null;
    const limpar = () => { form.reset(); editando = null; $("#c-lib-campo").hidden = false; $("#c-email").readOnly = false; $("#c-papel").disabled = false; $("#c-titulo").textContent = "Novo convite"; $("#c-limpar").hidden = true; msgEm(box, "", ""); };
    $("#c-limpar").addEventListener("click", limpar);
    $$("[data-editar]").forEach((b) => b.addEventListener("click", () => {
      const x = pessoas.find((k) => k.email === b.dataset.editar);
      editando = x;
      $("#c-nome").value = x.nome || ""; $("#c-email").value = x.email; $("#c-email").readOnly = true;
      $("#c-papel").value = x.papel || "especialista";
      $("#c-papel").disabled = !!(x.conta && x.conta.user_id === S.perfil.user_id);
      $("#c-deep").value = x.nome_deep || ""; $("#c-plan").value = x.nome_planilha || ""; $("#c-pasta").value = x.pasta_drive_id || "";
      $("#c-titulo").textContent = "Editar " + (x.nome || x.email); $("#c-limpar").hidden = false; $("#c-lib-campo").hidden = true; msgEm(box, "", "");
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
    // convite pronto: link que ja abre "Criar minha conta" com o e-mail preenchido
    const convite = (x) => {
      const link = linkApp + "?cadastro=" + encodeURIComponent(x.email);
      const assunto = "Seu acesso ao app Águias Online - Laje de Pedra";
      const corpo = "Olá, " + primeiroNome(x.nome) + "!\n\n" +
        "Seu acesso ao app Águias Online da Laje de Pedra foi liberado.\n\n" +
        "1. Abra este link (no celular ou no computador):\n" + link + "\n\n" +
        "2. Confira o seu e-mail (" + x.email + ") e crie a sua senha: pelo menos 8 caracteres, com letras e números.\n\n" +
        "3. Vai chegar um e-mail \"Confirme seu e-mail - Águias Online\" (olhe também no spam). Clique no botão dele.\n\n" +
        "Pronto: depois é só entrar com o seu e-mail e a sua senha. No celular, dá para adicionar o app à tela inicial pelo menu do navegador.\n\n" +
        "Qualquer dúvida, me chame.";
      return { assunto, corpo, link };
    };
    $$("[data-convite]").forEach((b) => b.addEventListener("click", () => {
      const x = pessoas.find((k) => k.email === b.dataset.convite), c = convite(x);
      // abre o Gmail ja com o e-mail pronto (a gestao confere e clica em Enviar)
      window.open("https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(x.email) +
        "&su=" + encodeURIComponent(c.assunto) + "&body=" + encodeURIComponent(c.corpo), "_blank", "noopener");
    }));
    $$("[data-copiar-convite]").forEach((b) => b.addEventListener("click", async () => {
      const x = pessoas.find((k) => k.email === b.dataset.copiarConvite), c = convite(x);
      const texto = c.assunto + "\n\n" + c.corpo;
      try { await navigator.clipboard.writeText(texto); aviso("Convite copiado. Cole no e-mail ou no WhatsApp da pessoa."); }
      catch (e) { prompt("Copie o convite:", texto); }
    }));
    $$("[data-liberar]").forEach((b) => b.addEventListener("click", async () => {
      const liberar = b.dataset.valor === "1";
      if (liberar && !confirm("Liberar o acesso? Com o link do app, a pessoa já consegue criar a conta com este e-mail.")) return;
      await ocupado(b, async () => {
        try { await api.atualizar("convites", { email: b.dataset.liberar }, { liberado: liberar }); aviso(liberar ? "Acesso liberado. Agora clique em \"Enviar convite\"." : "Acesso travado."); ir("pessoas"); }
        catch (e) { aviso(traduzErro(e)); }
      });
    }));
    $$("[data-ativo]").forEach((b) => b.addEventListener("click", async () => {
      const ativar = b.dataset.valor === "1";
      if (!ativar && !confirm("Desativar o acesso desta pessoa? Ela deixa de ver o app (os lançamentos continuam guardados).")) return;
      await ocupado(b, async () => {
        try { await api.atualizar("perfis", { user_id: b.dataset.ativo }, { ativo: ativar }); aviso(ativar ? "Acesso reativado." : "Acesso desativado."); ir("pessoas"); }
        catch (e) { aviso(traduzErro(e)); }
      });
    }));
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      let pasta = $("#c-pasta").value.trim();
      const m = pasta.match(/folders\/([A-Za-z0-9_-]{10,})/) || pasta.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
      if (m) pasta = m[1];
      const obj = {
        email: limparEmail($("#c-email").value),
        nome: $("#c-nome").value.trim(),
        papel: $("#c-papel").value,
        nome_deep: $("#c-deep").value.trim() || null,
        nome_planilha: $("#c-plan").value.trim().toUpperCase() || null,
        pasta_drive_id: pasta || null,
      };
      if (!editando) obj.liberado = $("#c-liberar").checked;
      if (obj.nome.length < 2) return msgEm(box, "erro", "Escreva o nome.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(obj.email)) return msgEm(box, "erro", "Confira o e-mail.");
      if (obj.pasta_drive_id && !/^[A-Za-z0-9_-]{10,}$/.test(obj.pasta_drive_id)) return msgEm(box, "erro", "Pasta do Drive: cole o link da pasta ou só o ID.");
      if (!editando && pessoas.some((k) => k.email === obj.email)) return msgEm(box, "erro", "Este e-mail já está na lista. Use Editar.");
      await ocupado($("#f-conv .btn"), async () => {
        try {
          await api.gravarConvite(obj);
          const pf = editando && editando.conta;
          if (pf) {
            const mud = { nome: obj.nome, nome_deep: obj.nome_deep, nome_planilha: obj.nome_planilha, pasta_drive_id: obj.pasta_drive_id };
            if (pf.user_id !== S.perfil.user_id) mud.papel = obj.papel;
            await api.atualizar("perfis", { user_id: pf.user_id }, mud);
          }
          aviso(editando ? "Dados salvos." : obj.liberado ? "Convite salvo e liberado. Agora mande o link do app para a pessoa." : "Cadastro salvo com o acesso travado. Libere quando quiser.");
          ir("pessoas");
        } catch (e) { msgEm(box, "erro", esc(traduzErro(e))); }
      });
    });
  };

  // foto do celular (varios MB) vira um jpg quadrado pequeno antes de subir
  async function reduzirFoto(arquivo, lado) {
    let img;
    try { img = await createImageBitmap(arquivo, { imageOrientation: "from-image" }); }
    catch (e) {
      img = await new Promise((ok, falha) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => falha(new Error("Não consegui carregar a imagem"));
        i.src = URL.createObjectURL(arquivo);
      });
    }
    const w = img.width, h = img.height, q = Math.min(w, h);
    const c = document.createElement("canvas");
    c.width = lado; c.height = lado;
    c.getContext("2d").drawImage(img, (w - q) / 2, (h - q) / 2, q, q, 0, 0, lado, lado);
    return new Promise((ok, falha) => c.toBlob((b) => (b ? ok(b) : falha(new Error("Não consegui carregar a imagem"))), "image/jpeg", 0.85));
  }

  // --- Avisos no celular (09/12/2026): o aparelho se inscreve (Web Push) e a
  // ponte do PC manda o aviso de manha. No iPhone so funciona com o app instalado.
  const EH_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const INSTALADO = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const avisosSuportados = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!C.vapidPublica;
  function chaveVapid() {
    const b = C.vapidPublica.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b + "=".repeat((4 - (b.length % 4)) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  }
  function nomeAparelho() {
    const ua = navigator.userAgent;
    return /iphone/i.test(ua) ? "iPhone" : /ipad/i.test(ua) ? "iPad" : /android/i.test(ua) ? "Android" : /windows/i.test(ua) ? "Windows" : /mac/i.test(ua) ? "Mac" : "Outro";
  }
  async function inscricaoAtual() {
    if (!avisosSuportados()) return null;
    const reg = await navigator.serviceWorker.getRegistration();
    return reg ? reg.pushManager.getSubscription() : null;
  }
  // situacao neste aparelho: "sem-suporte" | "instalar-iphone" | "bloqueado" | "ligado" | "desligado"
  async function situacaoAvisos() {
    if (!avisosSuportados()) return EH_IOS && !INSTALADO ? "instalar-iphone" : "sem-suporte";
    if (Notification.permission === "denied") return "bloqueado";
    const sub = await inscricaoAtual();
    if (!sub || Notification.permission !== "granted") return "desligado";
    // inscrito no aparelho: confere se o banco tem (se a ponte apagou um endereco vencido, liga de novo)
    try {
      const rows = await api.listar("avisos_celular", { igual: { endpoint: sub.endpoint } });
      if (!rows.length) await api.ligarAvisos(sub.toJSON(), nomeAparelho());
    } catch (e) { /* segue mostrando ligado */ }
    return "ligado";
  }
  async function ativarAvisos() {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") throw new Error(perm === "denied" ? "avisos-bloqueados" : "avisos-sem-resposta");
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveVapid() });
    await api.ligarAvisos(sub.toJSON(), nomeAparelho());
  }
  async function desativarAvisos() {
    const sub = await inscricaoAtual();
    if (!sub) return;
    try { await api.desligarAvisos(sub.endpoint); } finally { await sub.unsubscribe().catch(() => {}); }
  }
  function erroAvisos(e) {
    const m = (e && e.message) || "";
    if (m === "avisos-bloqueados") return "O celular bloqueou os avisos do app. Libere em Configurações > Notificações (ou nas configurações do site no navegador) e tente de novo.";
    if (m === "avisos-sem-resposta") return "Os avisos não foram permitidos. Toque de novo e escolha Permitir.";
    return traduzErro(e);
  }
  function cartaoAvisosHtml(sit) {
    const oQue = S.especialista
      ? "De manhã, depois da atualização das 10h, o app avisa quantos leads seus estão esperando qualificação no Deep. Só avisa quando tem algo pendente."
      : "De manhã, depois da atualização das 10h, o app manda um resumo de quem do time está com lead esperando qualificação.";
    const corpo = {
      "sem-suporte": '<div class="msg info">Este navegador não recebe avisos. No Android use o Chrome; no iPhone, o app instalado na tela de início.</div>',
      "instalar-iphone": '<div class="msg info">No iPhone os avisos só funcionam com o app instalado: no Safari toque em <b>Compartilhar</b> ⬆︎ e em <b>Adicionar à Tela de Início</b>. Depois abra o app pelo ícone da águia e volte aqui.</div>',
      bloqueado: '<div class="msg erro">O celular bloqueou os avisos do app. Libere em Configurações &gt; Notificações (ou nas configurações do site no navegador) e volte aqui.</div>',
      ligado: '<p><span class="etiqueta enviado">Avisos ligados neste aparelho</span></p><div class="acoes"><button type="button" class="btn secundario" id="c-avisos-desligar">Desligar avisos</button></div>',
      desligado: '<div class="acoes"><button type="button" class="btn" id="c-avisos-ligar">Ativar avisos neste aparelho</button></div>',
    }[sit];
    return '<div class="cartao secao" id="c-avisos"><h2 style="margin-bottom:12px">Avisos no celular</h2><p class="nota" style="margin-top:0">' + oQue + "</p>" + corpo + '<div id="c-avisos-msg"></div></div>';
  }
  function ligarCartaoAvisos(depois) {
    const box = $("#c-avisos-msg");
    const lig = $("#c-avisos-ligar"), des = $("#c-avisos-desligar");
    if (lig) lig.addEventListener("click", () => ocupado(lig, async () => {
      try { await ativarAvisos(); aviso("Avisos ligados neste aparelho."); depois(); }
      catch (e) { msgEm(box, "erro", esc(erroAvisos(e))); }
    }));
    if (des) des.addEventListener("click", () => ocupado(des, async () => {
      try { await desativarAvisos(); aviso("Avisos desligados neste aparelho."); depois(); }
      catch (e) { msgEm(box, "erro", esc(erroAvisos(e))); }
    }));
  }

  // --- Minha conta: nome que aparece no app e senha ---
  telas.conta = async (vivo) => {
    const p = S.perfil;
    const [meuDeep, sitAvisos] = await Promise.all([deepDe(p.user_id), situacaoAvisos().catch(() => "sem-suporte")]);
    if (!vivo()) return;
    const papelTxt = { especialista: "Especialista", gerente: "Gerente", admin: "Administração" };
    conteudo().innerHTML =
      '<div class="secao"><h1>Minha conta</h1><p class="nota">' + esc(p.email) + " · " + esc(papelTxt[p.papel] || p.papel) + "</p></div>" +
      '<div class="cartao secao"><h2 style="margin-bottom:12px">Sua foto</h2><div class="foto-linha">' +
      '<div id="c-foto-ver">' + avatarHtml(p.nome, S.fotoUrl, 96) + "</div>" +
      '<div class="acoes" style="margin-top:0"><label class="btn" for="c-foto-arq" style="cursor:pointer">' + (S.fotoUrl ? "Trocar foto" : "Escolher foto") + "</label>" +
      '<input id="c-foto-arq" type="file" accept="image/*" hidden>' +
      (S.fotoUrl ? '<button class="btn secundario" type="button" id="c-foto-tirar">Remover</button>' : "") + "</div></div>" +
      '<p class="nota">Aparece no topo do app e para a gestão. A foto é recortada em quadrado automaticamente.</p><div id="c-foto-msg"></div></div>' +
      cartaoAvisosHtml(sitAvisos) +
      '<div class="cartao secao" id="c-deep-cartao"><h2 style="margin-bottom:12px">Sua conta do Deep Sales</h2>' + situacaoDeep(meuDeep) +
      formDeepHtml("f-deep", meuDeep ? meuDeep.deep_email : p.email, meuDeep) +
      (meuDeep ? '<div class="acoes"><button type="button" class="btn secundario" id="c-deep-desligar">Desligar do Deep</button></div>' : "") + "</div>" +
      '<form class="cartao secao" id="f-nome" novalidate><h2 style="margin-bottom:12px">Nome que aparece no app</h2><div class="campos">' +
      '<div class="campo largo"><label for="c-meu-nome">Nome</label><input id="c-meu-nome" maxlength="80" autocomplete="name" value="' + esc(p.nome) + '"><small>Aparece no topo do app, para a gestão e nas notas que o app grava no Deep.</small></div>' +
      '</div><div class="acoes"><button class="btn" type="submit">Salvar nome</button></div><div id="c-nome-msg"></div></form>' +
      '<form class="cartao secao" id="f-minha-senha" novalidate><h2 style="margin-bottom:12px">Trocar senha</h2><div class="campos">' +
      '<div class="campo largo"><label for="c-atual">Senha atual</label><input id="c-atual" type="password" autocomplete="current-password"' + SEM_CORRETOR + '></div>' +
      '<div class="campo"><label for="c-nova">Senha nova</label><input id="c-nova" type="password" autocomplete="new-password"><small>Pelo menos 8 caracteres, com letras e números.</small></div>' +
      '<div class="campo"><label for="c-nova2">Repita a senha nova</label><input id="c-nova2" type="password" autocomplete="new-password"></div>' +
      '</div><div class="acoes"><button class="btn" type="submit">Trocar senha</button></div><div id="c-senha-msg"></div></form>' +
      '<div class="secao"><button class="btn secundario" id="c-sair" type="button">Sair do app</button></div>';
    $("#c-sair").addEventListener("click", () => api.sair());
    ligarFormDeep($("#f-deep"), p.user_id, () => ir("conta"));
    ligarCartaoAvisos(() => ir("conta"));
    // login do Deep sendo conferido: a ponte responde em segundos (vigia); atualiza sozinho
    if (meuDeep && meuDeep.status === "conferindo") {
      const ini = Date.now();
      const olhar = async () => {
        if (!vivo() || S.tela !== "conta") return;
        let d = null;
        try { d = await deepDe(p.user_id); } catch (e) { /* tenta de novo */ }
        if (!vivo() || S.tela !== "conta") return;
        if (d && d.status !== "conferindo") { ir("conta"); if (d.status === "ok") aviso("Conta do Deep ligada!"); return; }
        if (Date.now() - ini < 3 * 60 * 1000) { setTimeout(olhar, 4000); return; }
        const el = $(".deep-conferindo");
        if (el) el.textContent = "⏳ O computador da empresa ainda não conferiu este login. Ele confere de segunda a sábado, das 8h às 19h30: pode deixar, nada mais a fazer agora.";
      };
      setTimeout(olhar, 4000);
    }
    const desl =$("#c-deep-desligar");
    if (desl) desl.addEventListener("click", async () => {
      if (!confirm("Desligar a sua conta do Deep do app? Você deixa de qualificar por aqui até ligar de novo.")) return;
      try { await api.desligarDeep(p.user_id); aviso("Conta do Deep desligada."); ir("conta"); }
      catch (e) { aviso(traduzErro(e)); }
    });
    const fotoMsg = $("#c-foto-msg");
    $("#c-foto-arq").addEventListener("change", async (ev) => {
      const f = ev.target.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name)) return msgEm(fotoMsg, "erro", "Escolha uma imagem (foto).");
      msgEm(fotoMsg, "info", "Enviando a foto…");
      try {
        const blob = await reduzirFoto(f, 256);
        p.foto_em = await api.enviarFoto(p.user_id, blob);
        await atualizarFotoTopo();
        ir("conta");
        aviso("Foto salva.");
      } catch (e) { msgEm(fotoMsg, "erro", esc(/decode|carregar a imagem/i.test(e.message || "") ? "Não consegui abrir essa imagem. Tente outra foto (JPG ou PNG)." : traduzErro(e))); }
    });
    const tirar = $("#c-foto-tirar");
    if (tirar) tirar.addEventListener("click", async () => {
      if (!confirm("Remover a sua foto?")) return;
      try { await api.removerFoto(p.user_id); p.foto_em = null; await atualizarFotoTopo(); ir("conta"); aviso("Foto removida."); }
      catch (e) { msgEm(fotoMsg, "erro", esc(traduzErro(e))); }
    });
    $("#f-nome").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const box = $("#c-nome-msg"), novo = $("#c-meu-nome").value.replace(/\s+/g, " ").trim();
      if (novo.length < 2) return msgEm(box, "erro", "Escreva o seu nome.");
      if (novo === p.nome) return msgEm(box, "info", "O nome já está assim.");
      await ocupado($("#f-nome .btn"), async () => {
        try {
          const salvo = await api.meuNome(novo);
          S.perfil.nome = salvo || novo;
          $("#topo-nome").textContent = S.perfil.nome;
          atualizarFotoTopo();
          msgEm(box, "ok", "Nome salvo.");
        } catch (e) { msgEm(box, "erro", esc(/NOME_INVALIDO/.test(e.message || "") ? "O nome precisa ter entre 2 e 80 caracteres." : traduzErro(e))); }
      });
    });
    $("#f-minha-senha").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const box = $("#c-senha-msg"), atual = $("#c-atual").value, nova = $("#c-nova").value;
      if (!atual) return msgEm(box, "erro", "Digite a senha atual.");
      if (senhaFraca(nova)) return msgEm(box, "erro", "A senha nova precisa ter pelo menos 8 caracteres, com letras e números.");
      if (nova !== $("#c-nova2").value) return msgEm(box, "erro", "As duas senhas novas não são iguais.");
      if (nova === atual) return msgEm(box, "erro", "A senha nova precisa ser diferente da atual.");
      await ocupado($("#f-minha-senha .btn"), async () => {
        try { await api.conferirSenha(p.email, atual); }
        catch (e) { return msgEm(box, "erro", /invalid login/i.test(e.message || "") ? "A senha atual está errada." : esc(traduzErro(e))); }
        try {
          await api.novaSenha(nova, atual);
          $("#f-minha-senha").reset();
          msgEm(box, "ok", "Senha trocada. Use a nova na próxima vez que entrar.");
        } catch (e) { msgEm(box, "erro", esc(traduzErro(e))); }
      });
    });
  };

  telas.ponte = async (vivo) => {
    const [sinc, reun, relErr, relPend, perfis] = await Promise.all([
      api.listar("sincronizacoes", { ordem: ["rodou_em", "desc"], limite: 60 }),
      api.listar("reunioes_anteriores", { ordem: ["criado_em", "desc"], limite: 1000 }),
      api.listar("relatorios_reuniao", { igual: { status: "erro" }, ordem: ["criado_em", "desc"] }),
      api.listar("relatorios_reuniao", { igual: { status: "pendente" } }),
      api.listar("perfis", {}),
    ]);
    if (!vivo()) return;
    const nome = Object.fromEntries(perfis.map((x) => [x.user_id, x.nome]));
    const ultimaPor = {};
    sinc.forEach((s) => { if (!ultimaPor[s.etapa]) ultimaPor[s.etapa] = s; });
    const reunPend = reun.filter((r) => r.status === "pendente" || r.deep_status === "pendente");
    const erros = reun.filter((r) => r.status === "erro" || r.deep_status === "erro")
      .map((r) => ({ ...r, tipo: "Reunião", erro: [r.erro && "Planilha: " + r.erro, r.deep_erro && "Deep: " + r.deep_erro].filter(Boolean).join(" | ") }))
      .concat(relErr.map((r) => ({ ...r, tipo: "Pós-reunião" })));
    conteudo().innerHTML =
      '<div class="secao"><h1>Atualizações</h1><p class="nota">A ponte roda no PC da empresa: leva os resumos e feedbacks para o Deep, as reuniões de período anterior para a planilha, e traz as pendências e os números.</p></div>' +
      '<div class="secao">' + numeros([
        [fmtNum(reunPend.length + relPend.length), "Lançamentos esperando a próxima atualização"],
        [fmtNum(erros.length), "Lançamentos com erro", { destaque: erros.length > 0 }],
      ]) + "</div>" +
      '<div class="secao"><h2 style="margin-bottom:10px">Última rodada de cada parte</h2>' +
      (Object.keys(ultimaPor).length ? '<ul class="lista">' + Object.values(ultimaPor).map((s) =>
        '<li class="item"><div class="item-corpo"><div class="item-titulo">' + esc(ETAPAS_PONTE[s.etapa] || s.etapa) + '</div><div class="item-linha">' + esc(s.detalhe || "") + "</div></div>" +
        '<div class="item-lado"><span class="etiqueta ' + (s.ok ? "enviado" : "erro") + '">' + (s.ok ? "OK" : "Com aviso") + '</span><span class="item-linha">' + fmtQuando(s.rodou_em) + "</span></div></li>").join("") + "</ul>"
        : '<div class="vazio">A ponte ainda não rodou nenhuma vez.</div>') + "</div>" +
      (erros.length ? '<div class="secao"><h2 style="margin-bottom:10px">Lançamentos com erro</h2><ul class="lista">' + erros.map((r) =>
        '<li class="item"><div class="item-corpo"><div class="item-titulo">' + esc(r.tipo) + " · " + esc(r.nome_lead) + '</div><div class="item-linha">' + esc(nome[r.user_id] || "") + " · reunião em " + fmtData(r.data_reuniao) + '</div><div class="item-linha" style="color:var(--erro)">' + esc(r.erro || "") + "</div></div></li>").join("") + "</ul></div>" : "") +
      '<div class="secao"><h2 style="margin-bottom:10px">Histórico</h2>' +
      (sinc.length ? '<div class="tabela-rolagem"><table><thead><tr><th>Quando</th><th>Parte</th><th>Situação</th><th>Detalhe</th></tr></thead><tbody>' +
        sinc.map((s) => "<tr><td>" + new Date(s.rodou_em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + "</td><td>" + esc(ETAPAS_PONTE[s.etapa] || s.etapa) + "</td><td>" + (s.ok ? "OK" : '<span class="alerta-num">Aviso</span>') + '</td><td style="white-space:normal">' + esc(s.detalhe || "") + "</td></tr>").join("") +
        "</tbody></table></div>" : '<div class="vazio">Nada ainda.</div>') + "</div>";
  };

  // ------------------------------------------------------------------
  // Inicio
  // ------------------------------------------------------------------
  async function iniciar() {
    // le o que veio no endereco ANTES do supabase limpar (links do e-mail)
    const h = new URLSearchParams(location.hash.slice(1));
    const q = new URLSearchParams(location.search);
    const erroLink = h.get("error_description") || q.get("error_description");
    const tipoLink = h.get("type");
    if (tipoLink === "recovery") S.recuperando = true;

    if (window.API_DEMO) { api = window.API_DEMO; $("#demo-faixa").hidden = false; }
    else if (!window.supabase) { conteudo().innerHTML = '<div class="msg erro">Não consegui carregar o app. Confira a internet e recarregue a página.</div>'; return; }
    else api = criarApiReal();

    $("#btn-sair").addEventListener("click", () => api.sair());
    $("#btn-conta").addEventListener("click", () => ir("conta"));

    api.onAuth((ev) => {
      if (ev === "PASSWORD_RECOVERY") { S.recuperando = true; telaNovaSenha(); }
      if (ev === "SIGNED_OUT" && S.perfil) { S.perfil = null; telaEntrada(); }
    });

    let s = null;
    try { s = await api.sessao(); } catch (e) { /* sem sessao */ }
    if (erroLink) {
      history.replaceState(null, "", location.pathname + location.search.replace(/[?&]error[^&]*/g, ""));
      return telaEntrada(/expired|invalid/i.test(erroLink) ? "esqueci" : "entrar", ["erro", esc(traduzErro(erroLink.replace(/\+/g, " ")))]);
    }
    if (S.recuperando && s) return telaNovaSenha();
    const emailConvite = limparEmail(q.get("cadastro") || "");
    if (emailConvite) history.replaceState(null, "", location.pathname);
    if (!s && emailConvite) {
      // link do convite: abre direto o "Criar minha conta" com o e-mail preenchido
      telaEntrada("cadastrar", ["info", "Bem-vindo(a)! Confira o seu e-mail e crie a sua senha."]);
      $("#e-email").value = emailConvite;
      $("#e-senha").focus();
      return;
    }
    if (!s) return telaEntrada();
    if (tipoLink === "signup" || tipoLink === "email_change") aviso(tipoLink === "signup" ? "E-mail confirmado. Bem-vindo(a)!" : "E-mail trocado.");
    await carregarPerfil();
  }

  iniciar();
})();
