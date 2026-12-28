(function (P) {
  const NC = "Não conectado";
  let temLocais = false;
  const $ = id => document.getElementById(id), POR_PAGINA = 50;
  const moeda = v => v === null ? "Sem dados" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const pct = v => v === null ? "Sem dados" : v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
  const dia = v => Number.isFinite(v) ? new Date((v - 25569) * 864e5).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "";
  const COLUNAS = [["ID", e => e.id], ["Entrega", e => e.nome], ["Anexo", e => e.anexo], ["Apêndice", e => e.apendice], ["Responsável", e => e.responsavel],
    ["Município", e => temLocais ? e.locais.map(l => l.municipio).join(", ") : NC], ["Situação", e => e.situacao],
    ["Término previsto", e => e.termino, dia], ["Valor", e => P.resumo(e.locais).valor, v => temLocais ? moeda(v) : NC],
    ["Execução física", e => P.resumo(e.locais).exec, v => temLocais ? pct(v) : NC],
    ["Status quitação", () => NC]];
  let entregas = [], pagina = 0, ordem = { c: 1, dir: 1 };
  const filtros = () => ({ busca: $("busca").value, anexo: $("anexo").value, apendice: $("apendice").value, programa: $("programa").value, municipio: $("municipio").value, situacao: $("situacao").value });

  function opcoes(id, rotulo, valores) {
    const atual = $(id).value, lista = [...new Set(valores.filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true }));
    $(id).innerHTML = `<option value="">${rotulo}</option>` + lista.map(v => `<option>${P.esc(v)}</option>`).join("");
    $(id).value = lista.includes(atual) ? atual : "";
  }

  function desenhar() {
    const lista = P.filtrar(entregas, filtros()), total = P.resumo(lista.flatMap(e => e.locais));
    $("kpis").innerHTML = [["Total de entregas", lista.length], ["Valor total", temLocais ? moeda(total.valor) : NC],
      ["Execução física média", temLocais ? pct(total.exec) : NC], ["Entregas atrasadas", lista.filter(e => e.situacao === "Atrasada").length],
      ["Entregas concluídas", lista.filter(e => e.situacao === "Concluída").length],
      ...["Transferências previstas", "Transferências concluídas", "Encaminhamentos CEMG", "Encaminhamentos IMPS", "Recomendações"].map(r => [r, NC])]
      .map(([r, v]) => `<div>${r}<b>${v}</b></div>`).join("");
    P.rosca($("rosca"), lista);
    const mun = P.porMunicipio(lista);
    P.barras($("porMunicipio"), mun.map(m => ({ nome: m.nome, v: m.qtd })).sort((a, b) => b.v - a.v), Math.max(1, ...mun.map(m => m.qtd)), v => v);
    P.barras($("execucao"), mun.filter(m => m.exec !== null).map(m => ({ nome: m.nome, v: m.exec })).sort((a, b) => b.v - a.v), 100, pct);

    if (!temLocais) $("porMunicipio").textContent = $("execucao").textContent = NC;

    const valor = COLUNAS[ordem.c][1];
    lista.sort((a, b) => {
      const x = valor(a), y = valor(b), vx = x === null || Number.isNaN(x), vy = y === null || Number.isNaN(y);
      if (vx || vy) return vx - vy; // vazios sempre no fim
      return ordem.dir * (typeof x === "number" ? x - y : String(x).localeCompare(y, "pt-BR", { numeric: true }));
    });
    const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    pagina = Math.min(pagina, paginas - 1);
    document.querySelector("thead").innerHTML = "<tr>" + COLUNAS.map((c, i) =>
      `<th><button data-c="${i}">${c[0]}${ordem.c === i ? (ordem.dir > 0 ? " ▲" : " ▼") : ""}</button></th>`).join("") + "</tr>";
    document.querySelector("tbody").innerHTML = lista.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map(e =>
      "<tr>" + COLUNAS.map(([, v, f]) => `<td>${P.esc(f ? f(v(e)) : v(e))}</td>`).join("") + "</tr>").join("")
      || '<tr><td colspan="11">Nenhuma entrega encontrada. Limpe os filtros ou confira as tabelas.</td></tr>';
    $("pagina").textContent = `Página ${pagina + 1} de ${paginas} (${lista.length} entregas)`;
    $("ant").disabled = pagina === 0; $("prox").disabled = pagina >= paginas - 1;
  }

  async function atualizar() {
    $("atualizar").disabled = true; $("msg").textContent = "Carregando…";
    try {
      const bruto = await P.ler();
      const r = P.montar(bruto.tbEntregas, bruto.tbLocais ?? [], P.hojeExcel());
      entregas = r.entregas;
      temLocais = bruto.tbLocais !== null;
      opcoes("anexo", "Todos os anexos", entregas.map(e => e.anexo));
      opcoes("apendice", "Todos os apêndices", entregas.map(e => e.apendice));
      opcoes("programa", "Todos os programas", entregas.map(e => e.programa));
      opcoes("municipio", "Todos os municípios", P.porMunicipio(entregas).map(m => m.nome));
      for (const [id, ok] of [["programa", bruto.temPrograma], ["municipio", temLocais]]) {
        $(id).disabled = !ok;
        if (!ok) $(id).options[0].textContent = (id === "programa" ? "Programa: " : "Município: ") + NC;
      }
      opcoes("situacao", "Todas as situações", entregas.map(e => e.situacao));
      $("carga").textContent = `Atualizado em ${new Date().toLocaleString("pt-BR")}. Registros: ${entregas.length} entregas, municípios: ${temLocais ? bruto.tbLocais.length + " linhas" : NC}.`;
      $("msg").textContent = !entregas.length ? "Nenhuma entrega válida em tbEntregas." :
        r.avisos.length ? `${r.avisos.length} aviso(s) nos dados:\n` + r.avisos.slice(0, 30).join("\n") : "";
      desenhar();
    } catch (e) {
      console.error(e);
      $("msg").textContent = `Não foi possível atualizar. ${e.message}\nSe havia dados na tela, eles são da última atualização.`;
    } finally { $("atualizar").disabled = false; }
  }

  Office.onReady(info => {
    if (info.host !== Office.HostType.Excel) return void ($("msg").textContent = "Abra este painel como suplemento dentro do Excel.");
    $("atualizar").onclick = atualizar;
    ["busca", "anexo", "apendice", "programa", "municipio", "situacao"].forEach(id => $(id).oninput = () => { pagina = 0; desenhar(); });
    $("limpar").onclick = () => { ["busca", "anexo", "apendice", "programa", "municipio", "situacao"].forEach(id => $(id).value = ""); pagina = 0; desenhar(); };
    $("ant").onclick = () => { pagina--; desenhar(); };
    $("prox").onclick = () => { pagina++; desenhar(); };
    document.querySelector("thead").onclick = ev => {
      const c = ev.target.dataset.c;
      if (c === undefined) return;
      ordem = { c: +c, dir: ordem.c === +c ? -ordem.dir : 1 }; desenhar();
    };
    atualizar();
  });
})(globalThis.Painel);
