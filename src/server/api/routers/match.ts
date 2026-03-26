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

function calculateElo(
  ratingA: number,
  ratingB: number,
  resultA: number
): { changeA: number; changeB: number } {
  const K = 32;
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  const expectedB = 1 - expectedA;
  const changeA = Math.round(K * (resultA - expectedA));
  const changeB = Math.round(K * ((1 - resultA) - expectedB));
  return { changeA, changeB };
}

function calcScores(games: { result: string }[]): { scoreP1: number; scoreP2: number } {
  let scoreP1 = 0;
  let scoreP2 = 0;
  for (const game of games) {
    if (game.result === "P1") { scoreP1 += 1; }
    else if (game.result === "P2") { scoreP2 += 1; }
    else if (game.result === "DRAW") { scoreP1 += 0.5; scoreP2 += 0.5; }
  }
  return { scoreP1, scoreP2 };
}

function isMatchOver(
  games: { result: string }[],
  gamesPerMatch: number,
  tiebreakType: string
): boolean {
  const maxWins = Math.ceil(gamesPerMatch / 2);
  const { scoreP1, scoreP2 } = calcScores(games);

  if (scoreP1 >= maxWins || scoreP2 >= maxWins) return true;

  if (games.length >= gamesPerMatch) {
    if (scoreP1 !== scoreP2) return true;
    if (tiebreakType === "NONE") return true;
    if (tiebreakType === "POINTS") return true;
    if (tiebreakType === "EXTRA_GAME") {
      if (games.length === gamesPerMatch + 1) return true;
      return false;
    }
  }

  return false;
}

export const matchRouter = createTRPCRouter({
  drawRound: protectedProcedure
    .input(z.object({ tournamentId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const tournament = await ctx.db.tournament.findFirst({
        where: { id: input.tournamentId },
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
        include: {
          player1: true,
          player2: true,
          games: { orderBy: { gameNumber: "asc" } },
        },
        orderBy: [{ round: "asc" }, { bracket: "asc" }],
      });
    }),

  addGame: protectedProcedure
    .input(z.object({
      matchId: z.string(),
      result: z.enum(["P1", "P2", "DRAW"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const match = await ctx.db.match.findUnique({
        where: { id: input.matchId },
        include: {
          games: true,
          tournament: true,
          player1: true,
          player2: true,
        },
      });
      if (!match) throw new Error("Матч не найден");
      if (match.status === "FINISHED") throw new Error("Матч уже завершён");

      const gamesPerMatch = match.tournament.gamesPerMatch;
      const tiebreakType = match.tournament.tiebreakType;
      const maxExtra = tiebreakType === "EXTRA_GAME" ? 1 : 0;
      const maxTotal = gamesPerMatch + maxExtra;

      if (match.games.length >= maxTotal) {
        throw new Error("Все партии уже сыграны");
      }

      const gameNumber = match.games.length + 1;

      await ctx.db.game.create({
        data: { matchId: input.matchId, gameNumber, result: input.result },
      });

      const allGames = [...match.games, { result: input.result }];
      const { scoreP1, scoreP2 } = calcScores(allGames);
      const matchOver = isMatchOver(allGames, gamesPerMatch, tiebreakType);

      if (matchOver) {
        let winnerId: string | null = null;
        let loserId: string | null = null;

        if (scoreP1 > scoreP2) {
          winnerId = match.player1Id;
          loserId = match.player2Id;
        } else if (scoreP2 > scoreP1) {
          winnerId = match.player2Id;
          loserId = match.player1Id;
        } else {
          // Ничья — определяем победителя
          if (tiebreakType === "POINTS") {
            // По рейтингу эло
            const ratingP1 = match.player1?.rating ?? 1000;
            const ratingP2 = match.player2?.rating ?? 1000;
            if (ratingP1 >= ratingP2) {
              winnerId = match.player1Id;
              loserId = match.player2Id;
            } else {
              winnerId = match.player2Id;
              loserId = match.player1Id;
            }
          } else if (match.bracket === "LOSER" || match.bracket === "GRAND_FINAL") {
            // В нижней сетке и гранд-финале ничья невозможна — по рейтингу
            const ratingP1 = match.player1?.rating ?? 1000;
            const ratingP2 = match.player2?.rating ?? 1000;
            if (ratingP1 >= ratingP2) {
              winnerId = match.player1Id;
              loserId = match.player2Id;
            } else {
              winnerId = match.player2Id;
              loserId = match.player1Id;
            }
          }
          // В верхней сетке при NONE — оба падают в нижнюю (winnerId = null)
        }

        const ratingP1 = match.player1?.rating ?? 1000;
        const ratingP2 = match.player2?.rating ?? 1000;
        const resultForElo = scoreP1 > scoreP2 ? 1 : scoreP1 < scoreP2 ? 0 : 0.5;
        const { changeA: changeP1, changeB: changeP2 } = calculateElo(
          ratingP1, ratingP2, resultForElo
        );

        await ctx.db.match.update({
          where: { id: input.matchId },
          data: {
            scoreP1,
            scoreP2,
            winnerId,
            status: "FINISHED",
            ratingChangeP1: changeP1,
            ratingChangeP2: changeP2,
          },
        });

        if (match.player1Id) {
          await ctx.db.participant.update({
            where: { id: match.player1Id },
            data: { rating: { increment: changeP1 } },
          });
          const p1 = await ctx.db.participant.findUnique({ where: { id: match.player1Id } });
          if (p1?.userId) {
            await ctx.db.user.update({
              where: { id: p1.userId },
              data: { rating: { increment: changeP1 } },
            });
          }
        }

        if (match.player2Id) {
          await ctx.db.participant.update({
            where: { id: match.player2Id },
            data: { rating: { increment: changeP2 } },
          });
          const p2 = await ctx.db.participant.findUnique({ where: { id: match.player2Id } });
          if (p2?.userId) {
            await ctx.db.user.update({
              where: { id: p2.userId },
              data: { rating: { increment: changeP2 } },
            });
          }
        }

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

        // При ничье в верхней сетке без тайбрейка — оба падают в нижнюю
        if (!winnerId && match.bracket === "WINNER") {
          for (const pid of [match.player1Id, match.player2Id]) {
            if (!pid) continue;
            const p = await ctx.db.participant.findUnique({ where: { id: pid } });
            if (p) {
              if (p.losses >= 1) {
                await ctx.db.participant.update({
                  where: { id: pid },
                  data: { isEliminated: true, losses: p.losses + 1 },
                });
              } else {
                await ctx.db.participant.update({
                  where: { id: pid },
                  data: { bracket: "LOSER", losses: 1 },
                });
              }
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
      } else {
        await ctx.db.match.update({
          where: { id: input.matchId },
          data: { scoreP1, scoreP2 },
        });
      }

      return { scoreP1, scoreP2, matchOver };
    }),

  removeLastGame: protectedProcedure
    .input(z.object({ matchId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const match = await ctx.db.match.findUnique({
        where: { id: input.matchId },
        include: { games: { orderBy: { gameNumber: "asc" } } },
      });
      if (!match) throw new Error("Матч не найден");
      if (match.status === "FINISHED") throw new Error("Матч уже завершён");
      if (match.games.length === 0) throw new Error("Нет партий для отмены");

      const lastGame = match.games[match.games.length - 1]!;
      await ctx.db.game.delete({ where: { id: lastGame.id } });

      const remaining = match.games.slice(0, -1);
      const { scoreP1, scoreP2 } = calcScores(remaining);

      await ctx.db.match.update({
        where: { id: input.matchId },
        data: { scoreP1, scoreP2 },
      });

      return { scoreP1, scoreP2 };
    }),
});