import { type NextPage } from "next";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { api } from "~/utils/api";

const ResultsPage: NextPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { id } = router.query;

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

  const stats = tournament?.participants.map((p) => {
    const playerMatches = matches?.filter(
      (m) => (m.player1Id === p.id || m.player2Id === p.id) && m.status === "FINISHED"
    ) ?? [];
    const wins = playerMatches.filter((m) => m.winnerId === p.id).length;
    const losses = playerMatches.filter((m) => m.winnerId !== p.id).length;
    return { ...p, wins, matchLosses: losses, played: playerMatches.length };
  }) ?? [];

  const sorted = [...stats].sort((a, b) => {
    if (!a.isEliminated && b.isEliminated) return -1;
    if (a.isEliminated && !b.isEliminated) return 1;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.matchLosses - b.matchLosses;
  });

  const getStatus = (p: typeof sorted[0], index: number) => {
    if (index === 0 && tournament?.status === "FINISHED") {
      return <span className="font-bold text-yellow-400">🏆 Победитель</span>;
    }
    if (!p.isEliminated) return <span className="text-green-400">В игре</span>;
    if (p.bracket === "WINNER") return <span className="text-red-400">Выбыл (верхняя)</span>;
    return <span className="text-orange-400">Выбыл (нижняя)</span>;
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <Link href={`/tournaments/${id as string}/matches`} className="text-gray-400 hover:text-white">
            ← Назад
          </Link>
          <h1 className="text-xl font-bold">{tournament?.name} — Результаты</h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {tournament?.status === "FINISHED" && (
          <div className="mb-6 rounded-lg border border-yellow-600 bg-yellow-900/20 p-4 text-center">
            <p className="text-2xl font-bold text-yellow-400">🏆 Победитель турнира</p>
            <p className="mt-1 text-xl text-white">
              {sorted[0]?.firstName} {sorted[0]?.lastName}
            </p>
          </div>
        )}

        <div className="rounded-lg border border-gray-700 bg-gray-800 p-6">
          <p className="mb-3 text-sm text-gray-400">Нажмите на имя участника для просмотра подробной статистики</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700 text-left text-gray-400">
                <th className="pb-3">Место</th>
                <th className="pb-3">Участник</th>
                <th className="pb-3">Рейтинг</th>
                <th className="pb-3">Победы</th>
                <th className="pb-3">Поражения</th>
                <th className="pb-3">Сыграно</th>
                <th className="pb-3">Статус</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p, i) => (
                <tr key={p.id} className="border-b border-gray-700">
                  <td className="py-3">
                    {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                  </td>
                  <td className="py-3 font-medium">
                    <Link
                      href={`/tournaments/${id as string}/participants/${p.id}`}
                      className="hover:text-blue-400 hover:underline"
                    >
                      {p.firstName} {p.lastName}
                    </Link>
                  </td>
                  <td className="py-3 text-gray-400">{p.rating}</td>
                  <td className="py-3 text-green-400">{p.wins}</td>
                  <td className="py-3 text-red-400">{p.matchLosses}</td>
                  <td className="py-3 text-gray-400">{p.played}</td>
                  <td className="py-3">{getStatus(p, i)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
};

export default ResultsPage;