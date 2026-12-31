import type { StopArea } from "@/domain/night-floor";
import type { NightWatchMessages } from "./night-watch.en";

const areas = { dough: "área da massa", packing: "embalagem" };
const rooms = { "cold-room": "câmara fria", proofing: "estufa" };
const upkeepTasks = { "oven-service": "revisão do forno", "cold-room-cleaning": "limpeza da câmara fria" };

function placeOfStop(area: StopArea, oven: number | null, ovens: number): string {
  if (area !== "oven") return areas[area];
  if (oven !== null) return `forno ${oven}`;
  if (ovens === 1) return "forno";
  return ovens === 2 ? "os dois fornos" : "todos os fornos";
}

function stopped(area: StopArea, oven: number | null, ovens: number): string {
  if (area !== "oven") return "parada";
  return oven === null && ovens > 1 ? "parados" : "parado";
}

export const nightWatchPtBR: NightWatchMessages = {
  showOthers: (count) => `Ver mais ${count}`,
  showFewer: "Ver menos",
  daysUntil: (days, date) => `${days} dias até ${date}`,
  stop: {
    place: placeOfStop,
    since: (area, oven, ovens, time) =>
      `${placeOfStop(area, oven, ovens)} ${stopped(area, oven, ovens)} desde as ${time}`,
    several: (count) => `${count} paradas ainda abertas`,
  },
  routes: {
    andOthers: (first, count) => `${first}, e mais ${count} ${count === 1 ? "rota" : "rotas"} também`,
    untilTheOvenIsBack: "O atraso cresce até o forno voltar.",
    breadIsLate: "O pão dela sai tarde demais do forno.",
    shouldHaveLeft: (route) => `A ${route} já devia ter saído`,
    severalShouldHaveLeft: (count) => `${count} rotas já deviam ter saído`,
    notMarked: "Ninguém marcou a saída.",
  },
  records: {
    nothingSince: (time) => `Nenhum carro anotado desde as ${time}`,
    noneOutOfTheOven: (time) => `Nenhuma estante anotada na saída do forno desde as ${time}`,
    why: "Sem isso, o site não sabe se as rotas saem na hora.",
    doughLate: (count) =>
      `Massa atrasada: ${count} ${count === 1 ? "carro já devia" : "carros já deviam"} estar no frio`,
    firstWasDue: (time) => `O primeiro era para as ${time}.`,
  },
  rooms: {
    at: (room, reading) => `${rooms[room]} a ${reading}`,
    withTime: (readings, time) => `${readings}, às ${time}`,
    advice: "Feche a porta, confira o termostato e meça de novo.",
    unread: (duration) => `Câmara fria sem medir há ${duration}`,
    hasDough: "Tem massa lá dentro. Meça a temperatura.",
  },
  packing: {
    tooLong: (duration) => `Hora de embalar: a estante mais antiga esfria há ${duration}`,
    noFreeRack: "Nenhuma estante livre para o próximo pão",
    cooling: (count) => `${count} ${count === 1 ? "estante está" : "estantes estão"} esfriando.`,
    noneFree: "Não sobra nenhuma para o próximo pão.",
    packFirst: "Embale primeiro a mais antiga.",
  },
  purchase: {
    late: (ingredients) => `Compra atrasada: ${ingredients}`,
    severalLate: (count) => `${count} compras atrasadas`,
  },
  leftovers: {
    defect: (customer, units, onDay) => `${customer} devolveu ${units} com defeito ${onDay}`,
    severalDefects: (count, onDay) => `${count} clientes devolveram pão com defeito ${onDay}`,
    high: (customer, units, onDay) => `${customer} ficou com ${units} sem vender ${onDay}`,
    usual: (units) => `O normal é ${units}.`,
    severalHigh: (count, onDay) => `${count} clientes com sobra bem acima do normal ${onDay}`,
    noAnswer: (customer, onDay) => `${customer} não disse o que sobrou ${onDay}`,
    severalNoAnswer: (count, onDay) => `${count} clientes não disseram o que sobrou ${onDay}`,
    nobody: (onDay) => `Ninguém disse o que sobrou ${onDay}`,
    whyAnswer: "As vendas desse dia só entram na conta depois da resposta.",
  },
  upkeep: {
    late: (task) => `${upkeepTasks[task]} atrasada`,
    severalLate: (count) => `${count} cuidados com o equipamento atrasados`,
    task: (task) => upkeepTasks[task],
    wasDue: (date) => `Era para ${date}.`,
    neverDone: "Nunca foi anotada.",
  },
  margin: {
    severalLoseMoney: (count) => `${count} produtos dão prejuízo`,
    costAndPrice: (cost, price) => `Os ingredientes custam ${cost} e a venda é ${price}.`,
    fell: (product, rate) => `A margem de ${product} caiu para ${rate}`,
    was: (rate, days) => `Era ${rate} nos ${days} dias anteriores.`,
    severalFell: (count) => `A margem de ${count} produtos caiu`,
  },
};
