import { getServerSession } from "next-auth";
import { authConfig } from "./config";

export const getServerAuthSession = () => getServerSession(authConfig);