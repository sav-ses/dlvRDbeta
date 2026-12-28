// Única camada que conhece o Excel. Outras fontes de dados entram aqui.
(function (P) {
  const TABELAS = {
    tbEntregas: { id: "ID Entrega", anexo: "Anexo", nome: "Entrega", termino: "Término previsto", inicio: "Início em", concluido: "Concluído em",
      apendice: "Apêndice", responsavel: "Responsável", programa: "Programa" },
    tbLocais: { id: "ID Entrega", municipio: "Município", valor: "Valor", exec: "Execução Física (%)" }
  };
  P.ler = () => Excel.run(async ctx => {
    const pedidos = Object.keys(TABELAS).map(nome => ({ nome, t: ctx.workbook.tables.getItemOrNullObject(nome) }));
    await ctx.sync();
    const falta = pedidos.filter(p => p.t.isNullObject && p.nome === "tbEntregas").map(p => p.nome);
    if (falta.length) throw new Error(`Tabela não encontrada: ${falta.join(", ")}. Confira o nome em Design da Tabela.`);
    const achadas = pedidos.filter(p => !p.t.isNullObject);
    achadas.forEach(p => { p.r = p.t.getRange(); p.r.load("values,numberFormat,rowIndex"); });
    await ctx.sync();
    const saida = { tbLocais: null, temPrograma: false };
    achadas.forEach(({ nome, r }) => {
      const titulos = r.values[0].map(P.chave);
      if (nome === "tbEntregas") saida.temPrograma = titulos.includes(P.chave("Programa"));
      const cols = Object.entries(TABELAS[nome]).filter(([campo, titulo]) => campo !== "programa" || titulos.includes(P.chave(titulo))).map(([campo, titulo]) => {
        const i = titulos.indexOf(P.chave(titulo));
        if (i < 0) throw new Error(`Coluna "${titulo}" não encontrada em ${nome}.`);
        return [campo, i];
      });
      saida[nome] = r.values.slice(1).map((linha, n) => {
        const o = { linha: r.rowIndex + n + 2 };
        cols.forEach(([campo, i]) => {
          o[campo] = linha[i];
          if (campo === "exec") o.execEmFracao = typeof linha[i] === "number" && String(r.numberFormat[n + 1][i]).includes("%");
        });
        return o;
      }).filter(o => cols.some(([campo]) => P.limpo(o[campo]) !== ""));
    });
    return saida;
  });
})(globalThis.Painel ??= {});
