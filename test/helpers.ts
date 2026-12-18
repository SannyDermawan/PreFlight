import path from "node:path";
export { loadPhoto } from "@/lib/node/photo";

export const fixture = (name: string) => path.join(__dirname, "fixtures", name);
