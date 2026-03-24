import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";

export const participantRouter = createTRPCRouter({
  add: protectedProcedure
    .input(z.object({
      tournamentId: z.string(),
      firstName: z.string().min(1),
      lastName: z.string().min(1),
      rating: z.number().default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.participant.create({ data: input });
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.participant.delete({ where: { id: input.id } });
    }),
});