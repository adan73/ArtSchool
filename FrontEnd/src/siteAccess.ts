import { createContext } from "react";

export type Access = { maintenance: boolean; host: boolean };
export const SiteContext = createContext<{
  access: Access | null;
  setAccess: (value: Access) => void;
}>({access: null, setAccess: () => {}});