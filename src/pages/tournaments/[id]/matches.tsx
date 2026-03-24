import { type NextPage } from "next";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { useState } from "react";
import { api } from "~/utils/api";

const MatchesPage: NextPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { id } = router.query;

  const [scores, setScores] = useState<Record<string, { p1: number; p2: number }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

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

  const submitResult = api.match.submitResult.useMutation({
    onSuccess: () => {
      void refetchMatches();
      void refetchTournament();
      setSavingId(null);
    },
    onError: (e) => {
      alert(e.message);
      setSavingId(null);
    },
  });

  if (status === "loading") return null;
  if (!session) { void router.push("/auth/signin"); return null; }

  const baseMax = Math.ceil((tournament?.gamesPerMatch ?? 1) / 2);
  const tiebreakType = tournament?.tiebreakType ?? "NONE";

  // При доп. партии убираем лимит
  const maxScore = tiebreakType === "EXTRA_GAME" || tiebreakType === "POINTS" ? 999 : baseMax;
  const step = tiebreakType === "POINTS" ? 0.5 : 1;

  const rounds = matches
    ? [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b)
    : [];

  const lastRound = rounds.length > 0 ? Math.max(...rounds) : 0;
  const pendingInCurrentRound = matches?.filter(
    (m) => m.round === lastRound && m.status === "PENDING"
  ) ?? [];

  const canDraw = tournament?.status === "ACTIVE" && pendingInCurrentRound.length === 0;

  const handleSave = (matchId: string, p1: number, p2: number) => {
    if (savingId) return;
    setSavingId(matchId);
    submitResult.mutate({ matchId, scoreP1: p1, scoreP2: p2 });
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href={`/tournaments/${id as string}`} className="text-gray-400 hover:text-white">
              ← Назад
            </Link>
            <h1 className="text-xl font-bold">{tournament?.name} — Матчи</h1>
          </div>
          {canDraw && (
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

        {tiebreakType !== "NONE" && rounds.length > 0 && tournament?.status === "ACTIVE" && (
          <div className="rounded-lg border border-yellow-700 bg-yellow-900/20 px-4 py-3 text-sm text-yellow-300">
            {tiebreakType === "EXTRA_GAME" && (
              <>⚡ Тайбрейк: при ничье сыграйте дополнительные партии до победителя</>
            )}
            {tiebreakType === "POINTS" && (
              <>⚡ Тайбрейк: при ничье по партиям введите дробный счёт (например 1.5 : 0.5)</>
            )}
          </div>
        )}

        {rounds.length === 0 && (
          <div className="rounded-lg border border-gray-700 bg-gray-800 p-8 text-center">
            <p className="mb-4 text-gray-400">Матчи ещё не сгенерированы.</p>
            <button
              onClick={() => drawRound.mutate({ tournamentId: id as string })}
              disabled={drawRound.isPending}
              className="rounded bg-green-600 px-4 py-2 font-semibold hover:bg-green-700"
            >
              Провести первую жеребьёвку
            </button>
          </div>
        )}

        {rounds.map((round) => (
          <section key={round} className="rounded-lg border border-gray-700 bg-gray-800 p-6">
            <h2 className="mb-4 text-lg font-semibold">
              Тур {round}
              {tiebreakType === "NONE" && baseMax > 1 && (
                <span className="ml-2 text-sm font-normal text-gray-400">
                  (до {baseMax} побед — счёт: {Array.from({ length: baseMax }, (_, i) => `${baseMax}:${i}`).join(", ")})
                </span>
              )}
            </h2>
            <div className="space-y-3">
              {matches
                ?.filter((m) => m.round === round)
                .map((match) => {
                  const s = scores[match.id] ?? { p1: 0, p2: 0 };
                  const isSaving = savingId === match.id;
                  return (
                    <div
                      key={match.id}
                      className="flex items-center gap-4 rounded border border-gray-600 bg-gray-700 px-4 py-3"
                    >
                      <span className="w-24 text-xs text-gray-400">
                        {match.bracket === "WINNER" ? "Верхняя" :
                         match.bracket === "LOSER" ? "Нижняя" : "Гранд-финал"}
                      </span>

                      <div className="flex flex-1 items-center gap-2">
                        <span className={`flex-1 font-medium ${match.winnerId === match.player1Id ? "text-green-400" : ""}`}>
                          {match.player1?.firstName} {match.player1?.lastName}
                        </span>

                        {match.status === "FINISHED" ? (
                          <span className="text-xl font-bold text-gray-300">
                            {match.scoreP1} : {match.scoreP2}
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={maxScore === 999 ? undefined : maxScore}
                              step={step}
                              value={s.p1}
                              onChange={(e) => setScores((prev) => ({
                                ...prev,
                                [match.id]: {
                                  ...s,
                                  p1: Math.max(0, Number(e.target.value)),
                                },
                              }))}
                              className="w-14 rounded bg-gray-600 px-2 py-1 text-center text-white"
                            />
                            <span className="text-gray-400">:</span>
                            <input
                              type="number"
                              min={0}
                              max={maxScore === 999 ? undefined : maxScore}
                              step={step}
                              value={s.p2}
                              onChange={(e) => setScores((prev) => ({
                                ...prev,
                                [match.id]: {
                                  ...s,
                                  p2: Math.max(0, Number(e.target.value)),
                                },
                              }))}
                              className="w-14 rounded bg-gray-600 px-2 py-1 text-center text-white"
                            />
                          </div>
                        )}

                        <span className={`flex-1 text-right font-medium ${match.winnerId === match.player2Id ? "text-green-400" : ""}`}>
                          {match.player2?.firstName} {match.player2?.lastName}
                        </span>
                      </div>

                      {match.status === "PENDING" && (
                        <button
                          onClick={() => handleSave(match.id, s.p1, s.p2)}
                          disabled={
                            (s.p1 === s.p2 && tiebreakType === "NONE") ||
                            isSaving ||
                            !!savingId
                          }
                          className="rounded bg-blue-600 px-3 py-1 text-sm hover:bg-blue-700 disabled:opacity-50"
                        >
                          {isSaving ? "..." : "Сохранить"}
                        </button>
                      )}

                      {match.status === "FINISHED" && (
                        <span className="text-sm text-green-400">✓</span>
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