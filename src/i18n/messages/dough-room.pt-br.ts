import type { DoughRoomMessages } from "./dough-room.en";

const unwrittenRacks = (count: number, total: number) =>
  count === total ? "nenhum carro anotado" : `${count} ${count === 1 ? "carro" : "carros"} sem anotar`;

const madeDoughs = (done: number, count: number) =>
  `${done} de ${count} ${count === 1 ? "massa feita" : "massas feitas"}`;

export const doughRoomPtBR: DoughRoomMessages = {
  doughs: {
    first: (count, time) => (count === 1 ? `1 massa, às ${time}` : `${count} massas, a primeira às ${time}`),
    made: madeDoughs,
    madeWrong: (done, count, wrong) => `${madeDoughs(done, count)}, ${wrong} fora da medida`,
    each: (number, count, time) => (count === 1 ? `Massa às ${time}` : `Massa ${number}, às ${time}`),
    fills: (count, racks) => `enche ${count === 1 ? "o carro" : "os carros"} ${racks}`,
    isReady: "Massa no ponto",
    pieceWeight: "Peso de uma unidade crua, em gramas",
    optional: (weight) => `opcional, ${weight}`,
    weight: (from, to) => `de ${from} a ${to}\u00a0g`,
    who: "Quem fez",
    readyAt: "Ficou no ponto às",
    save: "Salvar massa",
    saved: (number, count) => (count === 1 ? "Massa salva." : `Massa ${number} salva.`),
    remove: "Excluir esta anotação",
    removed: "Anotação excluída.",
    measured: (reading, time, by) => (by === "" ? `${reading} às ${time}` : `${reading} às ${time}, por ${by}`),
    piece: (grams) => `Unidade crua com ${grams}\u00a0g`,
    wrong: (fact, right) => `${fact}. O certo é ${right}.`,
  },
  sheet: {
    order: "Ordem das massas",
    dough: (product, number, count) => (count === 1 ? product : `${product}, massa ${number} de ${count}`),
    racks: (count, racks) => `${count === 1 ? "carro" : "carros"} ${racks}`,
  },
  iAm: (name) => `Sou ${name}`,
  start: (dough, oven) => `Pelo plano, a primeira massa é às ${dough} e o primeiro carro entra no forno às ${oven}.`,
  leftOver: {
    question: "A sobra vai para onde?",
    went: (destination) => `Sobra: ${destination.toLowerCase()}`,
  },
  lossAfterCount: "O pão já foi contado: esta perda sai do que ficou pronto.",
  lossesAreOut: "O que ficou pronto já está sem o pão perdido.",
  departuresOf: (weekday) => `Saída das rotas, noite de ${weekday}`,
  closed: {
    waits: (days) => `Nada sobrou. O pão de ${days} espera na padaria.`,
    gotLess: (customers) => `Faltou para ${customers}.`,
    unwritten: (count, total) => (count === total ? "Nenhum carro anotado." : `${unwrittenRacks(count, total)}.`),
    butUnwritten: (count, total) => `Noite fechada, ${unwrittenRacks(count, total)}`,
  },
  stops: {
    since: {
      oven: (time) => `O forno parou às ${time}`,
      dough: (time) => `A área da massa parou às ${time}`,
      packing: (time) => `A embalagem parou às ${time}`,
    },
    ofOven: (oven, time) => `O forno ${oven} parou às ${time}`,
    question: (since) => `${since}. Já voltou?`,
    advice: "Marque que voltou, para o tempo parado ficar certo.",
    markBack: "Marcar que voltou",
  },
};
