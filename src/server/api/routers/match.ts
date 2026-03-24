import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function reseed<T extends { rating: number }>(arr: T[]): T[] {
  const sorted = [...arr].sort((a, b) => b.rating - a.rating);
  const result: T[] = [];
  let left = 0;
  let right = sorted.length - 1;
  while (left < right) {
    result.push(sorted[left]!);
    result.push(sorted[right]!);
    left++;
    right--;
  }
  if (left === right) result.push(sorted[left]!);
  return result;
}

function getFixedPairs<T extends { id: string }>(
  participants: T[],
  firstRoundMatches: { player1Id: string | null; player2Id: string | null }[]
): T[] {
  const result: T[] = [];
  for (const match of firstRoundMatches) {
    const p1 = participants.find((p) => p.id === match.player1Id);
    const p2 = participants.find((p) => p.id === match.player2Id);
    if (p1) result.push(p1);
    if (p2) result.push(p2);
  }
  for (const p of participants) {
    if (!result.find((r) => r.id === p.id)) result.push(p);
  }
  return result;
}

export const matchRouter = createTRPCRouter({
  drawRound: protectedProcedure
    .input(z.object({ tournamentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const tournament = await ctx.db.tournament.findFirst({
        where: { id: input.tournamentId, userId: ctx.session.user.id },
        include: { participants: true, matches: true },
      });
      if (!tournament) throw new Error("Турнир не найден");

      const currentRound = tournament.matches.length > 0
        ? Math.max(...tournament.matches.map((m) => m.round))
        : 0;

      const pendingMatches = tournament.matches.filter(
        (m) => m.round === currentRound && m.status === "PENDING"
      );
      if (pendingMatches.length > 0) {
        throw new Error("Сначала завершите все матчи текущего тура");
      }

      const nextRound = currentRound + 1;

      const winnerBracket = tournament.participants.filter(
        (p) => !p.isEliminated && p.bracket === "WINNER"
      );
      const loserBracket = tournament.participants.filter(
        (p) => !p.isEliminated && p.bracket === "LOSER"
      );

      // Гранд-финал
      if (winnerBracket.length === 1 && loserBracket.length === 1) {
        await ctx.db.match.create({
          data: {
            round: nextRound,
            bracket: "GRAND_FINAL",
            tournamentId: input.tournamentId,
            player1Id: winnerBracket[0]!.id,
            player2Id: loserBracket[0]!.id,
          },
        });
        return { round: nextRound, count: 1 };
      }

      const newMatches: {
        round: number;
        bracket: string;
        tournamentId: string;
        player1Id: string;
        player2Id: string;
      }[] = [];

      let orderedWinners: typeof winnerBracket;
      if (tournament.bracketType === "FIXED" && currentRound > 0) {
        const firstRoundMatches = tournament.matches.filter(
          (m) => m.round === 1 && m.bracket === "WINNER"
        );
        orderedWinners = getFixedPairs(winnerBracket, firstRoundMatches);
      } else if (tournament.bracketType === "RESEED") {
        orderedWinners = reseed(winnerBracket);
      } else {
        orderedWinners = shuffle(winnerBracket);
      }

      for (let i = 0; i + 1 < orderedWinners.length; i += 2) {
        newMatches.push({
          round: nextRound,
          bracket: "WINNER",
          tournamentId: input.tournamentId,
          player1Id: orderedWinners[i]!.id,
          player2Id: orderedWinners[i + 1]!.id,
        });
      }

      const orderedLosers = tournament.bracketType === "RESEED"
        ? reseed(loserBracket)
        : shuffle(loserBracket);

      for (let i = 0; i + 1 < orderedLosers.length; i += 2) {
        newMatches.push({
          round: nextRound,
          bracket: "LOSER",
          tournamentId: input.tournamentId,
          player1Id: orderedLosers[i]!.id,
          player2Id: orderedLosers[i + 1]!.id,
        });
      }

      if (newMatches.length === 0) {
        throw new Error("Некого жеребьевать");
      }

      await ctx.db.match.createMany({ data: newMatches });
      return { round: nextRound, count: newMatches.length };
    }),

  getByTournament: protectedProcedure
    .input(z.object({ tournamentId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.match.findMany({
        where: { tournamentId: input.tournamentId },
        include: { player1: true, player2: true },
        orderBy: [{ round: "asc" }, { bracket: "asc" }],
      });
    }),

  submitResult: protectedProcedure
    .input(z.object({
      matchId: z.string(),
      scoreP1: z.number().min(0),
      scoreP2: z.number().min(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const match = await ctx.db.match.findUnique({
        where: { id: input.matchId },
        include: { player1: true, player2: true, tournament: true },
      });
      if (!match) throw new Error("Матч не найден");
      if (match.status === "FINISHED") throw new Error("Матч уже завершён");

      const baseMax = Math.ceil(match.tournament.gamesPerMatch / 2);

      if (match.tournament.tiebreakType === "NONE") {
      // Победитель должен набрать ровно baseMax побед
        const maxScore = Math.max(input.scoreP1, input.scoreP2);
        const minScore = Math.min(input.scoreP1, input.scoreP2);
  
        if (maxScore !== baseMax) {
          throw new Error(`Победитель должен набрать ${baseMax} побед (например ${baseMax}:0, ${baseMax}:1)`);
        }
        if (minScore >= baseMax) {
          throw new Error(`Победитель должен набрать ${baseMax} побед`);
        }
      }

      if (input.scoreP1 === input.scoreP2) {
        if (match.tournament.tiebreakType === "NONE") {
          throw new Error("Ничья невозможна — должен быть победитель");
        }
        if (match.tournament.tiebreakType === "EXTRA_GAME") {
          throw new Error("Ничья! Сыграйте дополнительную партию и введите итоговый счёт");
        }
        if (match.tournament.tiebreakType === "POINTS") {
          throw new Error("Ничья по партиям! Введите дробный счёт (например 1.5 : 0.5)");
        }
      }

      const winnerId = input.scoreP1 > input.scoreP2
        ? match.player1Id
        : match.player2Id;
      const loserId = input.scoreP1 > input.scoreP2
        ? match.player2Id
        : match.player1Id;

      await ctx.db.match.update({
        where: { id: input.matchId },
        data: {
          scoreP1: input.scoreP1,
          scoreP2: input.scoreP2,
          winnerId,
          status: "FINISHED",
        },
      });

      if (loserId) {
        const loser = await ctx.db.participant.findUnique({ where: { id: loserId } });
        if (loser) {
          if (match.bracket === "LOSER" || match.bracket === "GRAND_FINAL" || loser.losses >= 1) {
            await ctx.db.participant.update({
              where: { id: loserId },
              data: { isEliminated: true, losses: loser.losses + 1 },
            });
          } else {
            await ctx.db.participant.update({
              where: { id: loserId },
              data: { bracket: "LOSER", losses: 1 },
            });
          }
        }
      }

      const remaining = await ctx.db.participant.count({
        where: { tournamentId: match.tournamentId, isEliminated: false },
      });

      if (remaining <= 1 || match.bracket === "GRAND_FINAL") {
        await ctx.db.tournament.update({
          where: { id: match.tournamentId },
          data: { status: "FINISHED" },
        });
      }

      return { winnerId, loserId };
    }),
});