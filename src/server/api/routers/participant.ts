import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";

export const participantRouter = createTRPCRouter({
  getAvailableUsers: protectedProcedure
    .input(z.object({ tournamentId: z.string() }))
    .query(async ({ ctx, input }) => {
      const existing = await ctx.db.participant.findMany({
        where: { tournamentId: input.tournamentId },
        select: { userId: true },
      });
      const existingIds = existing
        .map((p) => p.userId)
        .filter((id): id is string => id !== null);

      return ctx.db.user.findMany({
        where: { id: { notIn: existingIds } },
        select: { id: true, name: true, email: true, rating: true },
        orderBy: { name: "asc" },
      });
    }),

  add: protectedProcedure
    .input(z.object({
      tournamentId: z.string(),
      userId: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Нет доступа" });
      }

      const user = await ctx.db.user.findUnique({
        where: { id: input.userId },
      });
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "Пользователь не найден" });

      const exists = await ctx.db.participant.findFirst({
        where: { tournamentId: input.tournamentId, userId: input.userId },
      });
      if (exists) throw new TRPCError({ code: "BAD_REQUEST", message: "Участник уже добавлен" });

      return ctx.db.participant.create({
        data: {
          tournamentId: input.tournamentId,
          userId: input.userId,
          firstName: user.name?.split(" ")[0] ?? "",
          lastName: user.name?.split(" ").slice(1).join(" ") ?? "",
          rating: user.rating,
        },
      });
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Нет доступа" });
      }
      return ctx.db.participant.delete({ where: { id: input.id } });
    }),
});