import { type NextPage } from "next";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { api } from "~/utils/api";

const ParticipantPage: NextPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { id, participantId } = router.query;

  const { data: tournament } = api.tournament.getById.useQuery(
    { id: id as string },
    { enabled: !!id && !!session }
  );

  const { data: matches } = api.match.getByTournament.useQuery(
    { tournamentId: id as string },
    { enabled: !!id && !!session }
  );

  if (status === "loading") return null;
  if (!session) { void router.push("/auth/signin"); return null; }

  const participant = tournament?.participants.find((p) => p.id === participantId);

  if (!participant) return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900">
      <p className="text-white">Загрузка...</p>
    </div>
  );

  const playerMatches = matches?.filter(
    (m) => (m.player1Id === participantId || m.player2Id === participantId) &&
            m.status === "FINISHED"
  ) ?? [];

  const wins = playerMatches.filter((m) => m.winnerId === participantId).length;
  const losses = playerMatches.filter((m) => m.winnerId !== participantId).length;

  const totalRatingChange = playerMatches.reduce((sum, match) => {
    const isPlayer1 = match.player1Id === participantId;
    const change = isPlayer1 ? (match.ratingChangeP1 ?? 0) : (match.ratingChangeP2 ?? 0);
    return sum + change;
  }, 0);

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <Link
            href={`/tournaments/${id as string}/results`}
            className="text-gray-400 hover:text-white"
          >
            ← Назад
          </Link>
          <h1 className="text-xl font-bold">
            {participant.firstName} {participant.lastName}
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8 space-y-6">
        {/* Карточка участника */}
        <section className="rounded-lg border border-gray-700 bg-gray-800 p-6">
          <h2 className="mb-4 text-lg font-semibold">Информация</h2>
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-5">
            <div className="rounded bg-gray-700 p-3 text-center">
              <p className="text-gray-400">Рейтинг</p>
              <p className="text-xl font-bold">{participant.rating}</p>
            </div>
            <div className="rounded bg-gray-700 p-3 text-center">
              <p className="text-gray-400">Изменение</p>
              <p className={`text-xl font-bold ${totalRatingChange >= 0 ? "text-green-400" : "text-red-400"}`}>
                {totalRatingChange >= 0 ? "+" : ""}{totalRatingChange}
              </p>
            </div>
            <div className="rounded bg-gray-700 p-3 text-center">
              <p className="text-gray-400">Победы</p>
              <p className="text-xl font-bold text-green-400">{wins}</p>
            </div>
            <div className="rounded bg-gray-700 p-3 text-center">
              <p className="text-gray-400">Поражения</p>
              <p className="text-xl font-bold text-red-400">{losses}</p>
            </div>
            <div className="rounded bg-gray-700 p-3 text-center">
              <p className="text-gray-400">Сыграно</p>
              <p className="text-xl font-bold">{playerMatches.length}</p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <span className="text-gray-400 text-sm">Сетка:</span>
            <span className={
              participant.isEliminated ? "text-red-400 font-semibold" :
              participant.bracket === "WINNER" ? "text-green-400 font-semibold" :
              "text-yellow-400 font-semibold"
            }>
              {participant.isEliminated ? "Выбыл" :
               participant.bracket === "WINNER" ? "Верхняя" : "Нижняя"}
            </span>
          </div>
        </section>

        {/* История матчей */}
        <section className="rounded-lg border border-gray-700 bg-gray-800 p-6">
          <h2 className="mb-4 text-lg font-semibold">История матчей</h2>

          {playerMatches.length === 0 ? (
            <p className="text-gray-400">Матчи ещё не сыграны.</p>
          ) : (
            <div className="space-y-2">
              {playerMatches.map((match) => {
                const isPlayer1 = match.player1Id === participantId;
                const opponent = isPlayer1 ? match.player2 : match.player1;
                const myScore = isPlayer1 ? match.scoreP1 : match.scoreP2;
                const oppScore = isPlayer1 ? match.scoreP2 : match.scoreP1;
                const isWin = match.winnerId === participantId;
                const ratingChange = isPlayer1
                  ? (match.ratingChangeP1 ?? 0)
                  : (match.ratingChangeP2 ?? 0);

                return (
                  <div
                    key={match.id}
                    className={`flex items-center justify-between rounded border px-4 py-3 ${
                      isWin
                        ? "border-green-700 bg-green-900/20"
                        : "border-red-700 bg-red-900/20"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`text-sm font-bold ${isWin ? "text-green-400" : "text-red-400"}`}>
                        {isWin ? "Победа" : "Поражение"}
                      </span>
                      <span className="text-gray-400 text-xs">
                        Тур {match.round} ·{" "}
                        {match.bracket === "WINNER" ? "Верхняя" :
                         match.bracket === "LOSER" ? "Нижняя" : "Гранд-финал"}
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="text-gray-300 text-sm">
                        vs {opponent?.firstName} {opponent?.lastName}
                      </span>
                      <span className={`font-bold ${isWin ? "text-green-400" : "text-red-400"}`}>
                        {myScore} : {oppScore}
                      </span>
                      <span className={`text-sm font-semibold ${ratingChange >= 0 ? "text-green-400" : "text-red-400"}`}>
                        {ratingChange >= 0 ? "+" : ""}{ratingChange}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default ParticipantPage;