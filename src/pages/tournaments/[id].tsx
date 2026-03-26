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

  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedUserName, setSelectedUserName] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);

  const { data: tournament, refetch } = api.tournament.getById.useQuery(
    { id: id as string },
    { enabled: !!id && !!session, refetchInterval: 2000 }
  );

  const { data: availableUsers, refetch: refetchUsers } = api.participant.getAvailableUsers.useQuery(
    { tournamentId: id as string },
    { enabled: !!id && !!session && tournament?.status === "DRAFT" }
  );

  const addParticipant = api.participant.add.useMutation({
    onSuccess: () => {
      setSearch("");
      setSelectedUserId("");
      setSelectedUserName("");
      setShowDropdown(false);
      void refetch();
      void refetchUsers();
    },
    onError: (e) => alert(e.message),
  });

  const removeParticipant = api.participant.remove.useMutation({
    onSuccess: () => {
      void refetch();
      void refetchUsers();
    },
  });

  const startTournament = api.tournament.start.useMutation({
    onSuccess: () => void refetch(),
    onError: (e) => alert(e.message),
  });

  if (status === "loading") return null;
  if (!session) { void router.push("/auth/signin"); return null; }
  if (!tournament) return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900">
      <p className="text-white">Загрузка...</p>
    </div>
  );

  const isAdmin = session.user.role === "ADMIN";
  const canStart = tournament.participants.length >= 4 && tournament.status === "DRAFT" && isAdmin;

  const filteredUsers = availableUsers?.filter((u) =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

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
              {tournament.gamesPerMatch === 1 ? "1 партия" : `До ${Math.ceil(tournament.gamesPerMatch / 2)} побед`} ·{" "}
              Тайбрейк: {tournament.tiebreakType === "NONE" ? "нет" :
                         tournament.tiebreakType === "EXTRA_GAME" ? "доп. партия" : "по очкам"}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8 space-y-8">
        {/* Добавление участников */}
        {tournament.status === "DRAFT" && isAdmin && (
          <section className="rounded-lg border border-gray-700 bg-gray-800 p-6">
            <h2 className="mb-4 text-lg font-semibold">Добавить участника</h2>
            {availableUsers?.length === 0 ? (
              <p className="text-gray-400 text-sm">Все зарегистрированные пользователи уже добавлены.</p>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Поиск по имени или email..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setSelectedUserId("");
                      setSelectedUserName("");
                      setShowDropdown(true);
                    }}
                    onFocus={() => setShowDropdown(true)}
                    className="w-full rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {showDropdown && search && filteredUsers.length > 0 && (
                    <div className="absolute z-10 mt-1 w-full rounded border border-gray-600 bg-gray-700 shadow-lg">
                      {filteredUsers.map((user) => (
                        <button
                          key={user.id}
                          onClick={() => {
                            setSelectedUserId(user.id);
                            setSelectedUserName(user.name ?? user.email);
                            setSearch(user.name ?? user.email);
                            setShowDropdown(false);
                          }}
                          className="flex w-full items-center justify-between px-4 py-2 text-left hover:bg-gray-600"
                        >
                          <span>{user.name}</span>
                          <span className="text-xs text-gray-400">
                            {user.email} · Рейтинг: {user.rating}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {showDropdown && search && filteredUsers.length === 0 && (
                    <div className="absolute z-10 mt-1 w-full rounded border border-gray-600 bg-gray-700 px-4 py-2 text-sm text-gray-400">
                      Пользователи не найдены
                    </div>
                  )}
                </div>

                {selectedUserName && (
                  <div className="flex items-center justify-between rounded bg-blue-900/30 border border-blue-700 px-4 py-2">
                    <span className="text-sm text-blue-300">Выбран: <strong>{selectedUserName}</strong></span>
                    <button
                      onClick={() => addParticipant.mutate({
                        tournamentId: tournament.id,
                        userId: selectedUserId,
                      })}
                      disabled={addParticipant.isPending}
                      className="rounded bg-blue-600 px-4 py-1 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                    >
                      {addParticipant.isPending ? "..." : "Добавить"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Список участников */}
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
            <p className="text-gray-400">
              {isAdmin ? "Участников пока нет. Добавьте минимум 4." : "Участников пока нет."}
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700 text-left text-gray-400">
                  <th className="pb-2">#</th>
                  <th className="pb-2">Имя</th>
                  <th className="pb-2">Фамилия</th>
                  <th className="pb-2">Рейтинг</th>
                  <th className="pb-2">Сетка</th>
                  {isAdmin && <th className="pb-2"></th>}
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
                    {isAdmin && (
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
                    )}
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