export const panelItems = {
  plant: "plant",
  routes: "routes",
  cart: (cartNumber: number) => `cart-${cartNumber}`,
  lossOfCart: (cartNumber: number) => `lost-cart-${cartNumber}`,
  stop: "stop",
  pastStop: (stopId: string) => `stop-${stopId}`,
  coldRoom: "cold-room",
};
