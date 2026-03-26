import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";

export const tournamentRouter = createTRPCRouter({
  getAll: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.tournament.findMany({
      orderBy: { createdAt: "desc" },
    });
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.tournament.findFirst({
        where: { id: input.id },
        include: { participants: true, matches: true },
      });
    }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1),
        gamesPerMatch: z.number().min(1).max(7),
        tiebreakType: z.enum(["NONE", "EXTRA_GAME", "POINTS"]),
        bracketType: z.enum(["FIXED", "RESEED", "DRAW_EACH_ROUND"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new Error("Нет доступа");
      }
      return ctx.db.tournament.create({
        data: {
          ...input,
          userId: ctx.session.user.id,
        },
      });
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new Error("Нет доступа");
      }
      // Сначала удаляем партии, потом матчи, потом участников, потом турнир
      const matches = await ctx.db.match.findMany({
        where: { tournamentId: input.id },
      });
      for (const match of matches) {
        await ctx.db.game.deleteMany({ where: { matchId: match.id } });
      }
      await ctx.db.match.deleteMany({ where: { tournamentId: input.id } });
      await ctx.db.participant.deleteMany({ where: { tournamentId: input.id } });
      return ctx.db.tournament.delete({ where: { id: input.id } });
    }),

  start: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new Error("Нет доступа");
      }
      const tournament = await ctx.db.tournament.findFirst({
        where: { id: input.id },
        include: { participants: true },
      });
      if (!tournament) throw new Error("Турнир не найден");
      if (tournament.participants.length < 4) throw new Error("Минимум 4 участника");

      await ctx.db.tournament.update({
        where: { id: input.id },
        data: { status: "ACTIVE" },
      });

      return { success: true };
    }),
});