export const panelItems = {
  plant: "plant",
  routeOf: (customerId: string) => `routes-${customerId}`,
  cart: (cartNumber: number) => `cart-${cartNumber}`,
  lossOfCart: (cartNumber: number) => `lost-cart-${cartNumber}`,
  stop: "stop",
  pastStop: (stopId: string) => `stop-${stopId}`,
  coldRoom: "cold-room",
};
