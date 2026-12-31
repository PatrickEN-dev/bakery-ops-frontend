import type { ReturnsMessages } from "./returns.en";

export const returnsPtBR: ReturnsMessages = {
  itIsRight: "Sim, está certo",
  defect: {
    ask: "Teve pão com mofo ou defeito?",
    withDefect: (units) => `${units} com defeito`,
    column: "Com defeito",
    label: (bread) => `Quantos com mofo ou defeito, ${bread}`,
    moreThanLeft: (units) => `Sobrou: ${units}. Não pode ter mais que isso com defeito.`,
    lots: (count, lots) => `${count === 1 ? "Lote" : "Lotes"} ${lots}`,
    whoReceived: "Ver quem mais recebeu o lote:",
  },
  farFromUsual: {
    title: "Este número está certo?",
    description: (left, usual) => `${left}. O normal deste cliente é ${usual}.`,
  },
  recipe: { salePrice: "Preço de venda", batchMakes: "Uma receita rende" },
  orders: {
    firstDough: (time) => `A primeira massa começa às ${time}: um pedido depois disso pode ficar de fora.`,
    changedLate: (customers) => `Mudanças depois da hora de fechar: ${customers}.`,
    changeOf: (customer, units) => `${customer} (${units})`,
  },
};
