export const returnsEn = {
  itIsRight: "Yes, it is right",
  defect: {
    ask: "Was any bread moldy or damaged?",
    withDefect: (units: string) => `${units} with a defect`,
    column: "With a defect",
    label: (bread: string) => `How many were moldy or damaged, ${bread}`,
    moreThanLeft: (units: string) => `Left: ${units}. No more than that can have a defect.`,
    lots: (count: number, lots: string) => `${count === 1 ? "Lot" : "Lots"} ${lots}`,
    whoReceived: "See who else received the lot:",
  },
  farFromUsual: {
    title: "Is this number right?",
    description: (left: string, usual: string) => `${left}. The usual for this customer is ${usual}.`,
  },
  recipe: { salePrice: "Sale price", batchMakes: "One batch makes" },
  orders: {
    firstDough: (time: string) => `The first dough starts at ${time}: an order after that may miss it.`,
    changedLate: (customers: string) => `Changed after the closing time: ${customers}.`,
    changeOf: (customer: string, units: string) => `${customer} (${units})`,
  },
};

export type ReturnsMessages = typeof returnsEn;
