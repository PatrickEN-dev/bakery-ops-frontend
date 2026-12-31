import type { WorkDaysMessages } from "./work-days.en";

export const workDaysPtBR: WorkDaysMessages = {
  title: "Dias de produção",
  weekdays: "Noites com produção",
  rule: "Cada noite faz o pão do dia seguinte e dos dias sem produção que vierem depois.",
  otherDates: "Outras datas",
  alwaysClosed: "Em 25 de dezembro e 1º de janeiro nunca há produção.",
  date: "Data",
  kind: "Nesta data",
  kinds: { closed: "Não há produção", holiday: "É feriado na cidade" },
  problems: {
    "no-night": () => "Escolha pelo menos uma noite.",
    "next-night": (night) => `A noite de ${night} precisa acontecer: o pão da noite aberta só vai até esse dia.`,
    "no-date": () => "Escolha a data.",
    "repeated-date": () => "Esta data já está na lista.",
  },
  addDate: "Adicionar uma data",
  removeDate: (date) => `Tirar ${date} da lista`,
  removeEmpty: "Tirar esta data da lista",
  startsOn: (night) => `Vale a partir da noite de ${night}. A noite aberta não muda.`,
  save: "Salvar dias de produção",
  saved: "Dias de produção salvos.",
};
