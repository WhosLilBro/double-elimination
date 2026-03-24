import { type NextPage } from "next";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { useState } from "react";
import { api } from "~/utils/api";

const TournamentPage: NextPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { id } = router.query;

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [rating, setRating] = useState(1000);

  const { data: tournament, refetch } = api.tournament.getById.useQuery(
    { id: id as string },
    { enabled: !!id && !!session, refetchInterval: 2000 }
  );

  const addParticipant = api.participant.add.useMutation({
    onSuccess: () => {
      setFirstName("");
      setLastName("");
      setRating(1000);
      void refetch();
    },
  });

  const removeParticipant = api.participant.remove.useMutation({
    onSuccess: () => void refetch(),
  });

  const startTournament = api.tournament.start.useMutation({
    onSuccess: () => void refetch(),
  });

  if (status === "loading") return null;
  if (!session) { void router.push("/auth/signin"); return null; }
  if (!tournament) return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900">
      <p className="text-white">Загрузка...</p>
    </div>
  );

  const canStart = tournament.participants.length >= 4 && tournament.status === "DRAFT";

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <Link href="/" className="text-gray-400 hover:text-white">← Назад</Link>
          <div>
            <h1 className="text-xl font-bold">{tournament.name}</h1>
            <p className="text-sm text-gray-400">
              {tournament.bracketType === "FIXED" ? "Жёсткая сетка" :
               tournament.bracketType === "RESEED" ? "Перепосев" : "Жеребьёвка каждый тур"} ·{" "}
              {tournament.gamesPerMatch === 1 ? "1 партия" : `До ${tournament.gamesPerMatch} побед`} ·{" "}
              Тайбрейк: {tournament.tiebreakType === "NONE" ? "нет" :
                         tournament.tiebreakType === "EXTRA_GAME" ? "доп. партия" : "по очкам"}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8 space-y-8">
        {tournament.status === "DRAFT" && (
          <section className="rounded-lg border border-gray-700 bg-gray-800 p-6">
            <h2 className="mb-4 text-lg font-semibold">Добавить участника</h2>
            <div className="flex gap-3">
              <input
                type="text"
                placeholder="Имя"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="flex-1 rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                placeholder="Фамилия"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="flex-1 rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="number"
                placeholder="Рейтинг"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-28 rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={() => addParticipant.mutate({
                  tournamentId: tournament.id,
                  firstName,
                  lastName,
                  rating,
                })}
                disabled={!firstName || !lastName || addParticipant.isPending}
                className="rounded bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {addParticipant.isPending ? "..." : "Добавить"}
              </button>
            </div>
          </section>
        )}

        <section className="rounded-lg border border-gray-700 bg-gray-800 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Участники ({tournament.participants.length})
            </h2>
            {canStart && (
              <button
                onClick={() => startTournament.mutate({ id: tournament.id })}
                disabled={startTournament.isPending}
                className="rounded bg-green-600 px-4 py-2 font-semibold hover:bg-green-700 disabled:opacity-50"
              >
                {startTournament.isPending ? "Запуск..." : "Начать турнир"}
              </button>
            )}
          </div>

          {tournament.participants.length === 0 ? (
            <p className="text-gray-400">Участников пока нет. Добавьте минимум 4.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700 text-left text-gray-400">
                  <th className="pb-2">#</th>
                  <th className="pb-2">Имя</th>
                  <th className="pb-2">Фамилия</th>
                  <th className="pb-2">Рейтинг</th>
                  <th className="pb-2">Сетка</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody>
                {tournament.participants.map((p, i) => (
                  <tr key={p.id} className="border-b border-gray-700">
                    <td className="py-2 text-gray-400">{i + 1}</td>
                    <td className="py-2">{p.firstName}</td>
                    <td className="py-2">{p.lastName}</td>
                    <td className="py-2">{p.rating}</td>
                    <td className="py-2">
                      <span className={
                        p.isEliminated ? "text-red-400" :
                        p.bracket === "WINNER" ? "text-green-400" : "text-yellow-400"
                      }>
                        {p.isEliminated ? "Выбыл" :
                         p.bracket === "WINNER" ? "Верхняя" : "Нижняя"}
                      </span>
                    </td>
                    <td className="py-2">
                      {tournament.status === "DRAFT" && (
                        <button
                          onClick={() => removeParticipant.mutate({ id: p.id })}
                          disabled={removeParticipant.isPending}
                          className="text-red-400 hover:text-red-300 disabled:opacity-50"
                        >
                          Удалить
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {(tournament.status === "ACTIVE" || tournament.status === "FINISHED") && (
          <section className="rounded-lg border border-gray-700 bg-gray-800 p-6">
            <h2 className="mb-4 text-lg font-semibold">Матчи</h2>
            <div className="flex gap-3">
              <Link
                href={`/tournaments/${tournament.id}/matches`}
                className="rounded bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-700"
              >
                Перейти к матчам →
              </Link>
              <Link
                href={`/tournaments/${tournament.id}/results`}
                className="rounded bg-gray-600 px-4 py-2 font-semibold hover:bg-gray-500"
              >
                Результаты
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};

export default TournamentPage;