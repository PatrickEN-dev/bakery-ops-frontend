import type { Room } from "@/domain/night-floor";
import type { NightHistoryMessages } from "./night-history.en";

const rooms: Record<Room, string> = { "cold-room": "Câmara fria", proofing: "Estufa" };

const readingCount = (count: number) => `${count} ${count === 1 ? "leitura" : "leituras"}`;

export const nightHistoryPtBR: NightHistoryMessages = {
  lateRoutes: (count) => (count === 1 ? "1 rota atrasou" : `${count} rotas atrasaram`),
  lateDeparture: (departure, duration) => `${departure}, ${duration} de atraso`,
  onWeekday: (weekday, time) => `${weekday}, ${time}`,
  lost: (price) => `Perdido: ${price}`,
  lossTo: (cause, destination) => `${cause}, ${destination.toLowerCase()}`,
  blocked: {
    title: "Pão bloqueado",
    decided: (outcome, moment) => `${outcome} em ${moment}`,
    notDecided: "Falta decidir",
  },
  wrongReading: (reading) => `${reading}, fora do certo`,
  doughs: (count, wrong) =>
    `${count} ${count === 1 ? "massa anotada" : "massas anotadas"}${wrong > 0 ? `, ${wrong} fora do certo` : ""}`,
  dough: (bread, number) => `${bread}, massa ${number}`,
  madeBy: (time, name) => `${time}, por ${name}`,
  pieces: (dough, grams) => `${dough}, peças de ${grams}\u00a0g`,
  roomReadings: (room, count, wrong) =>
    wrong > 0
      ? `${rooms[room]}: ${wrong} de ${readingCount(count)} fora do certo`
      : `${rooms[room]}: ${readingCount(count)}, tudo certo`,
  restBetween: (shortest, longest) => `Descanso no frio: de ${shortest} a ${longest}.`,
  rested: (duration) => `Descansou ${duration} no frio`,
  passedAhead: (rack) => `Passou na frente do carro ${rack}`,
  unitsLeft: (left, planned) => `${left} de ${planned}`,
  stops: (duration) => `Paradas: ${duration}`,
  stopAt: (place, cause) => `${place}: ${cause.toLowerCase()}`,
  noRestart: "sem a hora da volta",
  ovenNumber: (number) => `Forno ${number}`,
  lateOrders: (count) =>
    count === 1 ? "1 pedido mudou depois da hora de fechar" : `${count} pedidos mudaram depois da hora de fechar`,
  changedAt: (bread, time) => `${bread}, às ${time}`,
  fromTo: (before, after) => `de ${before} para ${after}`,
  cleaning: (area) => `Limpeza, ${area.toLowerCase()}`,
  madeWith: "Feito com",
  lotReceived: (date) => `recebido em ${date}`,
  wasGoodUntil: (date) => `Valia até ${date}`,
  lotWithoutNumber: "lote sem número",
  ingredientLots: "Lotes de ingredientes",
  showFinished: (count) => `Mostrar os ${count} lotes que acabaram`,
  hideFinished: "Mostrar só os últimos que acabaram",
  breadLots: (isOne, lots) => `${isOne ? "lote" : "lotes"} ${lots}`,
  lotSpan: (first, last) => `${first} a ${last}`,
};
