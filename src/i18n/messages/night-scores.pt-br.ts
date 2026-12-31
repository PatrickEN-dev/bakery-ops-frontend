import type { NightScoresMessages } from "./night-scores.en";

const orMore = (limit: string) => `${limit} ou mais`;

export const nightScoresPtBR: NightScoresMessages = {
  title: (reached, measured) => `${reached} de ${measured} metas cumpridas`,
  reachedOf: (reached, measured) => `${reached} de ${measured}`,
  targetsReached: "metas cumpridas",
  noNights: "Nenhuma noite foi fechada neste período.",
  counting: (counted, total) =>
    counted === total ? `Contando todas as ${total} noites.` : `Contando ${counted} de ${total} noites.`,
  countingDays: (counted, total) => `Contando ${counted} de ${total} dias. Os outros ainda não têm resposta.`,
  onTarget: (target) => `Na meta: ${target}`,
  offTarget: (target) => `Fora da meta: ${target}`,
  target: (target) => `Meta: ${target}`,
  notWritten: "Não foi anotado",
  scores: {
    "oven-use": { name: "Uso do forno", target: orMore },
    "racks-on-time": { name: "Carros assados no horário", target: orMore },
    "oven-stopped": { name: "Forno parado, por noite", target: (limit) => `menos de ${limit}` },
    "cold-rest": { name: "Diferença no descanso no frio", target: (limit) => `até ${limit}` },
    "orders-on-time": { name: "Pedidos completos no horário", target: orMore },
    made: { name: "Quanto do plano foi feito", target: orMore },
  },
  ovenUse: (running, pace, goodBread) =>
    `Rodou ${running} do tempo, a ${pace} do ritmo do plano, com ${goodBread} de pão bom.`,
  racks: (onTime, total) => `${onTime} de ${total} carros.`,
  coldRest: "Quanto um carro descansa a mais ou a menos que os outros.",
  areas: { oven: "Forno", dough: "Massa", packing: "Embalagem" },
  mostStopped: {
    oven: (cause) => `O que mais parou o forno: ${cause.toLowerCase()}`,
    dough: (cause) => `O que mais parou a massa: ${cause.toLowerCase()}`,
    packing: (cause) => `O que mais parou a embalagem: ${cause.toLowerCase()}`,
  },
  causeIn: (area, cause) => `${area}: ${cause.toLowerCase()}`,
  timeIn: (area, duration) => `${area.toLowerCase()} ${duration}`,
  timeStopped: (times, count) => `Tempo parado: ${times}, em ${count} ${count === 1 ? "noite" : "noites"}.`,
  completeMeans: "Completo é quando não faltou nada.",
  departuresNotWritten: (count) =>
    count === 1 ? "1 saída não foi anotada e fica de fora." : `${count} saídas não foram anotadas e ficam de fora.`,
  worstDayCauses: (causes) => `O que mais pesou na padaria: ${causes}.`,
  whyInTheBakery: (causes) => `Por que se perdeu pão na padaria: ${causes}.`,
  withValue: (name, value) => `${name.toLowerCase()} (${value})`,
  seeNight: (weekday, date) => `Ver a noite de ${weekday}, ${date}`,
  whereItWent: (destinations) => `Para onde foi: ${destinations}.`,
  returnedWithDefect: (quantities, customers) => `Voltou com defeito: ${quantities}, de ${customers}.`,
};
