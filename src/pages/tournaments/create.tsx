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
    onError: (e) => alert(e.message),
  });

  if (status === "loading") return null;
  if (!session) { void router.push("/auth/signin"); return null; }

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
              placeholder="Например: Чемпионат по шахматам 2026"
              required
            />
          </div>

          {/* Формат серии */}
          <div>
            <label className="mb-2 block text-sm text-gray-300">Формат серии</label>
            <div className="space-y-2">
              {[
                { value: 1, label: "Bo1", desc: "Одна партия, победитель определяется сразу" },
                { value: 3, label: "Bo3", desc: "Матч до 2 побед (счета: 2:0 или 2:1)" },
                { value: 5, label: "Bo5", desc: "Матч до 3 побед (счета: 3:0, 3:1, 3:2)" },
                { value: 7, label: "Bo7", desc: "Матч до 4 побед (счета: 4:0, 4:1, 4:2, 4:3)" },
              ].map((f) => (
                <label
                  key={f.value}
                  className={`flex cursor-pointer items-center gap-3 rounded border px-4 py-3 ${
                    gamesPerMatch === f.value
                      ? "border-blue-500 bg-blue-900/20"
                      : "border-gray-600 bg-gray-700 hover:border-gray-500"
                  }`}
                >
                  <input
                    type="radio"
                    name="gamesPerMatch"
                    value={f.value}
                    checked={gamesPerMatch === f.value}
                    onChange={() => setGamesPerMatch(f.value)}
                    className="accent-blue-500"
                  />
                  <div>
                    <span className="font-semibold">{f.label}</span>
                    <span className="ml-2 text-sm text-gray-400">{f.desc}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Тайбрейк при ничье */}
          <div>
            <label className="mb-2 block text-sm text-gray-300">
              При ничейном результате
            </label>
            <div className="space-y-2">
              {[
                { value: "NONE", label: "Нет тайбрейка", desc: "Ничья невозможна — всегда есть победитель" },
                { value: "EXTRA_GAME", label: "Дополнительная партия", desc: "При ничье играется решающая партия" },
                { value: "POINTS", label: "По очкам", desc: "При ничье победитель определяется по очкам (дробный счёт)" },
              ].map((t) => (
                <label
                  key={t.value}
                  className={`flex cursor-pointer items-center gap-3 rounded border px-4 py-3 ${
                    tiebreakType === t.value
                      ? "border-blue-500 bg-blue-900/20"
                      : "border-gray-600 bg-gray-700 hover:border-gray-500"
                  }`}
                >
                  <input
                    type="radio"
                    name="tiebreakType"
                    value={t.value}
                    checked={tiebreakType === t.value}
                    onChange={() => setTiebreakType(t.value)}
                    className="accent-blue-500"
                  />
                  <div>
                    <span className="font-semibold">{t.label}</span>
                    <span className="ml-2 text-sm text-gray-400">{t.desc}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Тип сетки */}
          <div>
            <label className="mb-2 block text-sm text-gray-300">Тип сетки</label>
            <div className="space-y-2">
              {[
                { value: "FIXED", label: "Жёсткая сетка", desc: "Пары фиксируются в первом туре и не меняются" },
                { value: "RESEED", label: "Перепосев", desc: "Каждый тур сильнейший играет со слабейшим по рейтингу" },
                { value: "DRAW_EACH_ROUND", label: "Жеребьёвка после каждого тура", desc: "Пары формируются случайно перед каждым туром" },
              ].map((b) => (
                <label
                  key={b.value}
                  className={`flex cursor-pointer items-center gap-3 rounded border px-4 py-3 ${
                    bracketType === b.value
                      ? "border-blue-500 bg-blue-900/20"
                      : "border-gray-600 bg-gray-700 hover:border-gray-500"
                  }`}
                >
                  <input
                    type="radio"
                    name="bracketType"
                    value={b.value}
                    checked={bracketType === b.value}
                    onChange={() => setBracketType(b.value)}
                    className="accent-blue-500"
                  />
                  <div>
                    <span className="font-semibold">{b.label}</span>
                    <span className="ml-2 text-sm text-gray-400">{b.desc}</span>
                  </div>
                </label>
              ))}
            </div>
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