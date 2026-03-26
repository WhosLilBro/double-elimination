import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";
import { authRouter } from "~/server/api/routers/auth";
import { tournamentRouter } from "~/server/api/routers/tournament";
import { participantRouter } from "~/server/api/routers/participant";
import { matchRouter } from "~/server/api/routers/match";
import { userRouter } from "~/server/api/routers/user";
import { profileRouter } from "~/server/api/routers/profile";

export const appRouter = createTRPCRouter({
  auth: authRouter,
  tournament: tournamentRouter,
  participant: participantRouter,
  match: matchRouter,
  user: userRouter,
  profile: profileRouter,
});

export type AppRouter = typeof appRouter;
export const createCaller = createCallerFactory(appRouter);