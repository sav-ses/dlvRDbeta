(function (P) {
  const CORES = { "Concluída": "#3d8066", "Em andamento": "#2f6f9f", "Não iniciada": "#9bb8cc", "Atrasada": "#b98a3e", "Sem prazo definido": "#c5cbd0" };
  P.esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  P.rosca = (el, lista) => {
    let ini = 0;
    const itens = Object.keys(CORES).map(s => ({ s, n: lista.filter(e => e.situacao === s).length })).filter(i => i.n);
    const fatias = itens.map(i => `${CORES[i.s]} ${ini}% ${ini += i.n / lista.length * 100}%`);
    el.innerHTML = itens.length ? `<div class="anel" style="background:conic-gradient(${fatias})"></div><div class="leg">` +
      itens.map(i => `<div><i style="background:${CORES[i.s]}"></i>${i.s}: <b>${i.n}</b></div>`).join("") + "</div>" : "Sem dados.";
  };
  P.barras = (el, itens, max, texto) => {
    el.innerHTML = itens.map(i => `<div class="barra"><span>${P.esc(i.nome)}</span><span><em style="width:${i.v / max * 100}%"></em></span><span>${texto(i.v)}</span></div>`).join("") || "Sem dados.";
  };
})(globalThis.Painel ??= {});
