// Regras de negócio: funções puras, sem Excel e sem tela.
(function (P) {
  const limpo = v => String(v ?? "").replace(/\s+/g, " ").trim();
  const chave = v => limpo(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // Aceita data do Excel (número) ou texto dd/mm/aaaa. null = vazia; NaN = inválida.
  function data(v) {
    if (limpo(v) === "") return null;
    if (typeof v === "number") return v > 0 ? Math.floor(v) : NaN;
    const m = limpo(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return NaN;
    const d = new Date(Date.UTC(+m[3], m[2] - 1, +m[1]));
    return d.getUTCDate() === +m[1] && d.getUTCMonth() === m[2] - 1 ? d.getTime() / 864e5 + 25569 : NaN;
  }
  const hojeExcel = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 25569;

  function situacao(e, hoje) {
    if (Number.isFinite(e.concluido)) return "Concluída";
    if (!Number.isFinite(e.termino)) return "Sem prazo definido";
    if (e.termino < hoje) return "Atrasada";
    return Number.isFinite(e.inicio) ? "Em andamento" : "Não iniciada";
  }

  function numero(v) {
    if (typeof v === "number") return v;
    const t = limpo(v).replace(/R\$|%|\s/g, "");
    return /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(t) ? Number(t.replace(/\./g, "").replace(",", ".")) : null;
  }

  function montar(principais, locais, hoje) {
    const avisos = [], mapa = new Map(), vistos = new Set();
    principais.forEach(r => {
      const id = limpo(r.id), onde = `tbEntregas, linha ${r.linha}`;
      if (!id) return avisos.push(`${onde}: sem ID Entrega (ignorada).`);
      if (mapa.has(chave(id))) return avisos.push(`${onde}: ID ${id} repetido (vale a primeira).`);
      const e = { id, anexo: limpo(r.anexo), nome: limpo(r.nome),
        apendice: limpo(r.apendice), responsavel: limpo(r.responsavel), programa: limpo(r.programa), inicio: data(r.inicio),
        concluido: data(r.concluido), termino: data(r.termino), locais: [] };
      if ([e.inicio, e.concluido, e.termino].some(Number.isNaN)) avisos.push(`${onde}: data inválida (desconsiderada).`);
      e.situacao = situacao(e, hoje);
      mapa.set(chave(id), e);
    });
    locais.forEach(r => {
      const e = mapa.get(chave(r.id)), mun = limpo(r.municipio), onde = `tbLocais, linha ${r.linha}`;
      if (!e || !mun) return avisos.push(`${onde}: ID não encontrado ou município vazio (ignorada).`);
      const k = chave(r.id) + "|" + chave(mun);
      if (vistos.has(k)) return avisos.push(`${onde}: entrega e município repetidos (ignorada).`);
      vistos.add(k);
      let valor = numero(r.valor), exec = numero(r.exec);
      if (exec !== null && r.execEmFracao) exec *= 100;
      if (valor !== null && valor < 0) valor = null;
      if (exec !== null && (exec < 0 || exec > 100)) exec = null;
      if (valor === null || exec === null) avisos.push(`${onde}: valor ou execução vazio/inválido.`);
      e.locais.push({ municipio: mun, valor, exec });
    });
    return { entregas: [...mapa.values()], avisos };
  }

  function filtrar(lista, f) {
    return lista.filter(e => (!f.busca || [e.nome, e.responsavel, e.apendice].some(t => chave(t).includes(chave(f.busca)))) &&
        (!f.anexo || e.anexo === f.anexo) &&
        (!f.apendice || e.apendice === f.apendice) && (!f.programa || e.programa === f.programa) && (!f.situacao || e.situacao === f.situacao))
      .map(e => f.municipio ? { ...e, locais: e.locais.filter(l => chave(l.municipio) === chave(f.municipio)) } : e)
      .filter(e => !f.municipio || e.locais.length);
  }

  // Soma e média ponderada ignoram dados ausentes; null significa "sem dados".
  function resumo(locais) {
    const v = locais.filter(l => l.valor !== null), x = v.filter(l => l.exec !== null && l.valor > 0);
    const peso = x.reduce((s, l) => s + l.valor, 0);
    return { valor: v.length ? v.reduce((s, l) => s + l.valor, 0) : null,
      exec: peso ? x.reduce((s, l) => s + l.exec * l.valor, 0) / peso : null };
  }

  function porMunicipio(lista) {
    const g = new Map();
    lista.forEach(e => e.locais.forEach(l => {
      const k = chave(l.municipio);
      if (!g.has(k)) g.set(k, { nome: l.municipio, locais: [] });
      g.get(k).locais.push(l);
    }));
    return [...g.values()].map(m => ({ nome: m.nome, qtd: m.locais.length, ...resumo(m.locais) }));
  }
  Object.assign(P, { limpo, chave, data, hojeExcel, montar, filtrar, resumo, porMunicipio });
})(globalThis.Painel ??= {});
