import type { OvenFloorMessages } from "./oven-floor.en";

export const ovenFloorPtBR: OvenFloorMessages = {
  stop: {
    places: {
      oven: (number) => `Forno ${number}`,
      onlyOven: "Forno",
      bothOvens: "Os dois fornos",
      allOvens: "Todos os fornos",
      dough: "Massa",
      packing: "Embalagem",
    },
    why: "Por quê?",
    noPlace: "Escolha o que parou.",
    stoppedNow: (places) => `Parou: ${places}`,
    now: "Parado agora",
    since: (cause, time) => `${cause}, desde as ${time}`,
    at: (cause, time) => `${cause}, às ${time}`,
    isBack: "Voltou",
    row: (place, cause) => `${place}: ${cause.toLowerCase()}`,
  },
  onTime: "O forno está no horário",
  allBaked: "Todo pão já saiu do forno",
  routesLate: (count) => `${count} rotas atrasam`,
  records: {
    nothingWritten: "Nada foi anotado ainda, então não dá para saber se o pão fica pronto a tempo.",
    doughLate: (carts, time) =>
      carts === 1
        ? `A massa de 1 carro já deveria estar no frio, desde as ${time}.`
        : `A massa de ${carts} carros já deveria estar no frio, a primeira desde as ${time}.`,
    bakedLate: (carts, time) =>
      carts === 1
        ? `1 carro já deveria ter saído do forno, desde as ${time}.`
        : `${carts} carros já deveriam ter saído do forno, o primeiro desde as ${time}.`,
  },
  stages: {
    list: "Onde estão os carros agora",
    names: {
      toMake: () => "a fazer",
      inTheCold: () => "no frio",
      toBake: () => "a assar",
      cooling: () => "esfriando",
      packed: (carts) => (carts === 1 ? "embalado" : "embalados"),
    },
  },
  cooling: {
    now: (count) => `${count} ${count === 1 ? "estante" : "estantes"} esfriando`,
    lasting: (count, duration) =>
      count === 1 ? `1 estante esfriando há ${duration}` : `${count} estantes esfriando, a mais antiga há ${duration}`,
    free: (count) => {
      if (count === 0) return "Nenhuma estante livre para esfriar pão.";
      return `${count} ${count === 1 ? "estante livre" : "estantes livres"}.`;
    },
    timeToPack: "Já passou da hora de embalar.",
    until: (time) => `esfriando até ${time}`,
    packBy: (time) => `embalar até ${time}`,
  },
  cold: {
    takeOut: (count, carts) => `Hora de tirar do frio: ${count === 1 ? "carro" : "carros"} ${carts}.`,
    others: (count) => `mais ${count}`,
    cartLeft: (cart) => `${cart} saiu`,
    leftNow: "Saiu do frio agora",
    left: "Saiu do frio",
    saved: (cart) => `${cart} saiu do frio.`,
    outSince: (time) => `fora do frio desde as ${time}`,
    restsLong: (duration) => `descansa ${duration} no frio, tempo demais`,
    fingerTest: "aperte a massa com o dedo: se a marca volta devagar, pode ir ao forno",
  },
  rooms: {
    report: "Anotar as câmaras",
    title: "Câmara fria e estufa",
    names: { "cold-room": "Câmara fria", proofing: "Estufa" },
    fields: { "cold-room": "Temperatura da câmara fria, em °C", proofing: "Temperatura da estufa, em °C" },
    ranges: { "cold-room": "de 3 a 5 °C", proofing: "de 26 a 28 °C, se quiser anotar" },
    rightRanges: { "cold-room": "O certo é de 3 a 5 °C.", proofing: "O certo é de 26 a 28 °C." },
    tonight: (room) => `${room} nesta noite`,
    measured: (room, reading) => `${room} a ${reading}`,
    last: (room, reading, time) => `${room} a ${reading}, às ${time}.`,
    notMeasured: (duration) => `Faz ${duration} que a câmara fria não é medida.`,
    question: (rooms) => `${rooms}: está certo?`,
    advice: "Feche a porta, confira o termostato e meça de novo.",
    keep: "Sim, salvar assim",
    save: "Salvar",
    saved: "Temperatura anotada.",
  },
  cart: {
    fromDough: (number, count) => `vem da massa ${number} de ${count}`,
    doughMeasured: (time) => `medida na massa às ${time}`,
    passedOver: (cart) => `passou na frente do ${cart.toLowerCase()}`,
    fewUnits: (units, capacity) => `${units}, cabem ${capacity}`,
  },
  sheet: {
    print: "Imprimir as folhas dos carros",
    list: "Folhas dos carros",
    rack: "Carro",
    outOfTheOven: (time) => `sai do forno às ${time}`,
  },
};
