/** Public business details. Set only values verified by the store. */
interface StoreConfig {
  name: string;
  tagline: string;
  hours?: string;
  phone?: string;
  email?: string;
  address?: string;
  verifiedCatalog: boolean;
  verifiedDetails: boolean;
  currency: string;
}

export const STORE: StoreConfig = {
  name: "Berk Gapy",
  tagline: "Двери и фурнитура",
  hours: "Ежедневно 07:00–20:00",
  phone: "+993 65 59-79-32",
  verifiedCatalog: false,
  verifiedDetails: true,
  currency: "TMT",
};

/** Provisional rates used to calculate estimates until the store confirms its tariff. */
export const FREE_DELIVERY_FROM = 5000;
export const DELIVERY_PRICE = 150;
