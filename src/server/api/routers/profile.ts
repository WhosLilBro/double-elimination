import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { TRPCError } from "@trpc/server";

export const profileRouter = createTRPCRouter({
  get: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.user.findUnique({
      where: { id: ctx.session.user.id },
      select: { id: true, name: true, email: true, role: true, rating: true, createdAt: true },
    });
  }),

  update: protectedProcedure
    .input(z.object({
      name: z.string().min(1),
      email: z.string().email(),
    }))
    .mutation(async ({ ctx, input }) => {
      const exists = await ctx.db.user.findFirst({
        where: { email: input.email, NOT: { id: ctx.session.user.id } },
      });
      if (exists) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Email уже занят" });
      }
      return ctx.db.user.update({
        where: { id: ctx.session.user.id },
        data: { name: input.name, email: input.email },
      });
    }),
});