import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";

export const userRouter = createTRPCRouter({
  // Получить всех пользователей (только админ)
  getAll: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.session.user.role !== "ADMIN") {
      throw new TRPCError({ code: "FORBIDDEN", message: "Нет доступа" });
    }
    return ctx.db.user.findMany({
      select: { id: true, name: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
  }),

  // Изменить роль пользователя (только админ)
  setRole: protectedProcedure
    .input(z.object({
      userId: z.string(),
      role: z.enum(["USER", "ADMIN"]),
    }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Нет доступа" });
      }
      if (input.userId === ctx.session.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Нельзя изменить свою роль" });
      }
      return ctx.db.user.update({
        where: { id: input.userId },
        data: { role: input.role },
      });
    }),

  // Удалить пользователя (только админ)
  delete: protectedProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.session.user.role !== "ADMIN") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Нет доступа" });
      }
      if (input.userId === ctx.session.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Нельзя удалить себя" });
      }
      // Удаляем все турниры пользователя и связанные данные
      const tournaments = await ctx.db.tournament.findMany({
        where: { userId: input.userId },
      });
      for (const t of tournaments) {
        await ctx.db.match.deleteMany({ where: { tournamentId: t.id } });
        await ctx.db.participant.deleteMany({ where: { tournamentId: t.id } });
      }
      await ctx.db.tournament.deleteMany({ where: { userId: input.userId } });
      return ctx.db.user.delete({ where: { id: input.userId } });
    }),
});