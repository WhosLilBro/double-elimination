import { type NextPage } from "next";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { api } from "~/utils/api";

const MatchesPage: NextPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { id } = router.query;

  const { data: tournament, refetch: refetchTournament } = api.tournament.getById.useQuery(
    { id: id as string },
    { enabled: !!id && !!session }
  );

  const { data: matches, refetch: refetchMatches } = api.match.getByTournament.useQuery(
    { tournamentId: id as string },
    { enabled: !!id && !!session }
  );

  const drawRound = api.match.drawRound.useMutation({
    onSuccess: () => {
      void refetchMatches();
      void refetchTournament();
    },
    onError: (e) => alert(e.message),
  });

  const addGame = api.match.addGame.useMutation({
    onSuccess: () => {
      void refetchMatches();
      void refetchTournament();
    },
    onError: (e) => alert(e.message),
  });

  const removeLastGame = api.match.removeLastGame.useMutation({
    onSuccess: () => {
      void refetchMatches();
      void refetchTournament();
    },
    onError: (e) => alert(e.message),
  });

  if (status === "loading") return null;
  if (!session) { void router.push("/auth/signin"); return null; }

  const rounds = matches
    ? [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b)
    : [];

  const lastRound = rounds.length > 0 ? Math.max(...rounds) : 0;
  const pendingInCurrentRound = matches?.filter(
    (m) => m.round === lastRound && m.status === "PENDING"
  ) ?? [];

  const canDraw = tournament?.status === "ACTIVE" && pendingInCurrentRound.length === 0;
  const isAdmin = session.user.role === "ADMIN";

  const getGameLabel = (result: string, p1Name: string, p2Name: string) => {
    if (result === "P1") return `${p1Name} победил`;
    if (result === "P2") return `${p2Name} победил`;
    return "Ничья";
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-4">
            <Link
              href={`/tournaments/${id as string}`}
              className="text-gray-400 hover:text-white"
            >
              ← Назад
            </Link>
            <h1 className="text-xl font-bold">{tournament?.name} — Матчи</h1>
          </div>
          {canDraw && isAdmin && (
            <button
              onClick={() => drawRound.mutate({ tournamentId: id as string })}
              disabled={drawRound.isPending}
              className="rounded bg-green-600 px-4 py-2 font-semibold hover:bg-green-700 disabled:opacity-50"
            >
              {drawRound.isPending ? "Жеребьёвка..." : "Провести жеребьёвку"}
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8 space-y-8">
        {tournament?.status === "FINISHED" && (
          <div className="rounded-lg border border-green-600 bg-green-900/30 p-4 text-center">
            <p className="text-xl font-bold text-green-400">🏆 Турнир завершён!</p>
            <Link
              href={`/tournaments/${id as string}/results`}
              className="mt-2 inline-block rounded bg-green-600 px-4 py-2 font-semibold hover:bg-green-700"
            >
              Посмотреть результаты
            </Link>
          </div>
        )}

        {rounds.length === 0 && (
          <div className="rounded-lg border border-gray-700 bg-gray-800 p-8 text-center">
            <p className="mb-4 text-gray-400">Матчи ещё не сгенерированы.</p>
            {isAdmin && (
              <button
                onClick={() => drawRound.mutate({ tournamentId: id as string })}
                disabled={drawRound.isPending}
                className="rounded bg-green-600 px-4 py-2 font-semibold hover:bg-green-700"
              >
                Провести первую жеребьёвку
              </button>
            )}
          </div>
        )}

        {rounds.map((round) => (
          <section key={round} className="rounded-lg border border-gray-700 bg-gray-800 p-6">
            <h2 className="mb-4 text-lg font-semibold">Тур {round}</h2>
            <div className="space-y-4">
              {matches
                ?.filter((m) => m.round === round)
                .map((match) => {
                  const p1Name = `${match.player1?.firstName} ${match.player1?.lastName}`;
                  const p2Name = `${match.player2?.firstName} ${match.player2?.lastName}`;
                  const gamesPlayed = match.games?.length ?? 0;
                  const maxGames = tournament?.gamesPerMatch ?? 1;
                  const tiebreak = tournament?.tiebreakType ?? "NONE";
                  const scoreP1 = match.scoreP1 ?? 0;
                  const scoreP2 = match.scoreP2 ?? 0;
                  const maxWins = Math.ceil(maxGames / 2);
                  const canAddGame = match.status === "PENDING" && isAdmin;
                  const maxTotal = tiebreak === "EXTRA_GAME" ? maxGames + 1 : maxGames;
                  const isExtraGame = tiebreak === "EXTRA_GAME" && gamesPlayed >= maxGames && scoreP1 === scoreP2;

                  return (
                    <div key={match.id} className="rounded border border-gray-600 bg-gray-700 p-4">
                      {/* Заголовок */}
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs text-gray-400">
                          {match.bracket === "WINNER" ? "Верхняя сетка" :
                           match.bracket === "LOSER" ? "Нижняя сетка" : "Гранд-финал"}
                        </span>
                        {match.status === "FINISHED" && (
                          <span className="text-xs text-green-400">✓ Завершён</span>
                        )}
                      </div>

                      {/* Счёт */}
                      <div className="mb-3 flex items-center justify-between">
                        <span className={`text-lg font-bold ${match.winnerId === match.player1Id ? "text-green-400" : ""}`}>
                          {p1Name}
                        </span>
                        <div className="text-center">
                          <div className="text-2xl font-bold">
                            <span className={scoreP1 > scoreP2 ? "text-green-400" : scoreP1 < scoreP2 ? "text-red-400" : "text-yellow-400"}>
                              {scoreP1}
                            </span>
                            <span className="mx-2 text-gray-400">:</span>
                            <span className={scoreP2 > scoreP1 ? "text-green-400" : scoreP2 < scoreP1 ? "text-red-400" : "text-yellow-400"}>
                              {scoreP2}
                            </span>
                          </div>
                          <div className="text-xs text-gray-400">
                            Партий: {gamesPlayed}/{maxTotal}
                          </div>
                        </div>
                        <span className={`text-lg font-bold text-right ${match.winnerId === match.player2Id ? "text-green-400" : ""}`}>
                          {p2Name}
                        </span>
                      </div>

                      {/* История партий */}
                      {match.games && match.games.length > 0 && (
                        <div className="mb-3 space-y-1">
                          {match.games.map((game, idx) => (
                            <div
                              key={game.id}
                              className={`flex items-center justify-between rounded px-3 py-1 text-sm ${
                                idx >= maxGames ? "bg-orange-900/30 border border-orange-700" : "bg-gray-600"
                              }`}
                            >
                              <span className="text-gray-400">
                                {idx >= maxGames ? "Доп. партия" : `Партия ${game.gameNumber}`}
                              </span>
                              <span className={
                                game.result === "P1" ? "text-blue-400" :
                                game.result === "P2" ? "text-orange-400" :
                                "text-yellow-400"
                              }>
                                {getGameLabel(game.result, p1Name, p2Name)}
                              </span>
                              <span className="text-gray-400">
                                {game.result === "P1" ? "1 : 0" :
                                 game.result === "P2" ? "0 : 1" : "½ : ½"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Подсказка при ничье и доп. партии */}
                      {isExtraGame && canAddGame && (
                        <div className="mb-3 rounded border border-orange-600 bg-orange-900/20 px-3 py-2 text-sm text-orange-300">
                          ⚡ Ничья {scoreP1}:{scoreP2} — играется дополнительная партия!
                        </div>
                      )}

                      {/* Ввод результата */}
                      {canAddGame && (
                        <div className="space-y-2">
                          <p className="text-sm text-gray-400">
                            {isExtraGame ? "Доп. партия" : `Партия ${gamesPlayed + 1}`} — выберите результат:
                          </p>
                          <div className="flex gap-2 flex-wrap">
                            <button
                              onClick={() => addGame.mutate({ matchId: match.id, result: "P1" })}
                              disabled={addGame.isPending}
                              className="rounded bg-blue-600 px-3 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                            >
                              {match.player1?.firstName} победил (1:0)
                            </button>
                            <button
                              onClick={() => addGame.mutate({ matchId: match.id, result: "DRAW" })}
                              disabled={addGame.isPending || isExtraGame}
                              className="rounded bg-yellow-600 px-3 py-2 text-sm font-semibold hover:bg-yellow-700 disabled:opacity-50"
                            >
                              Ничья (½:½)
                            </button>
                            <button
                              onClick={() => addGame.mutate({ matchId: match.id, result: "P2" })}
                              disabled={addGame.isPending}
                              className="rounded bg-orange-600 px-3 py-2 text-sm font-semibold hover:bg-orange-700 disabled:opacity-50"
                            >
                              {match.player2?.firstName} победил (0:1)
                            </button>
                          </div>

                          {gamesPlayed > 0 && (
                            <button
                              onClick={() => removeLastGame.mutate({ matchId: match.id })}
                              disabled={removeLastGame.isPending}
                              className="text-xs text-red-400 hover:text-red-300 disabled:opacity-50"
                            >
                              ← Отменить последнюю партию
                            </button>
                          )}

                          <p className="text-xs text-gray-500">
                            До победы нужно набрать {maxWins} очко(а) из {maxGames} партий.
                            {tiebreak === "NONE" && match.bracket === "WINNER" && " При ничье оба участника переходят в нижнюю сетку."}
                            {tiebreak === "NONE" && (match.bracket === "LOSER" || match.bracket === "GRAND_FINAL") && " При ничье победитель определяется по рейтингу эло."}
                            {tiebreak === "EXTRA_GAME" && " При ничье играется 1 доп. партия."}
                            {tiebreak === "POINTS" && " При равных очках победитель определяется по рейтингу эло."}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
};

export default MatchesPage;