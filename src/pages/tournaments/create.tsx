import { type NextPage } from "next";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import { useState } from "react";
import Link from "next/link";
import { api } from "~/utils/api";

const CreateTournament: NextPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [name, setName] = useState("");
  const [gamesPerMatch, setGamesPerMatch] = useState(1);
  const [tiebreakType, setTiebreakType] = useState("NONE");
  const [bracketType, setBracketType] = useState("FIXED");

  const createTournament = api.tournament.create.useMutation({
    onSuccess: (data) => {
      void router.push(`/tournaments/${data.id}`);
    },
  });

  if (status === "loading") return null;
  if (!session) void router.push("/auth/signin");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createTournament.mutate({
      name,
      gamesPerMatch,
      tiebreakType: tiebreakType as "NONE" | "EXTRA_GAME" | "POINTS",
      bracketType: bracketType as "FIXED" | "RESEED" | "DRAW_EACH_ROUND",
    });
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center gap-4">
          <Link href="/" className="text-gray-400 hover:text-white">← Назад</Link>
          <h1 className="text-xl font-bold">Создать турнир</h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="mb-1 block text-sm text-gray-300">Название турнира</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Например: Чемпионат по шахматам 2025"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm text-gray-300">
              Партий на каждом этапе (до скольких побед)
            </label>
            <select
              value={gamesPerMatch}
              onChange={(e) => setGamesPerMatch(Number(e.target.value))}
              className="w-full rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={1}>1 партия (до 1 победы)</option>
              <option value={3}>Best of 3 (до 2 побед)</option>
              <option value={5}>Best of 5 (до 3 побед)</option>
              <option value={7}>Best of 7 (до 4 побед)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm text-gray-300">Тип тайбрейка</label>
            <select
              value={tiebreakType}
              onChange={(e) => setTiebreakType(e.target.value)}
              className="w-full rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="NONE">Нет тайбрейка</option>
              <option value="EXTRA_GAME">Дополнительная партия</option>
              <option value="POINTS">По очкам</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm text-gray-300">Тип сетки</label>
            <select
              value={bracketType}
              onChange={(e) => setBracketType(e.target.value)}
              className="w-full rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="FIXED">Жёсткая сетка</option>
              <option value="RESEED">Перепосев</option>
              <option value="DRAW_EACH_ROUND">Жеребьёвка после каждого тура</option>
            </select>
          </div>

          {createTournament.error && (
            <p className="text-sm text-red-400">{createTournament.error.message}</p>
          )}

          <button
            type="submit"
            disabled={createTournament.isPending}
            className="w-full rounded bg-blue-600 py-2 font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            {createTournament.isPending ? "Создание..." : "Создать турнир"}
          </button>
        </form>
      </main>
    </div>
  );
};

export default CreateTournament;