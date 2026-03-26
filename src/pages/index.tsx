import { type NextPage } from "next";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { api } from "~/utils/api";

const Home: NextPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { data: tournaments, isLoading, refetch } = api.tournament.getAll.useQuery(
    undefined,
    { enabled: !!session }
  );

  const deleteTournament = api.tournament.delete.useMutation({
    onSuccess: () => void refetch(),
    onError: (e) => alert(e.message),
  });

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <p className="text-white">Загрузка...</p>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-center">
          <h1 className="mb-4 text-3xl font-bold text-white">
            Система двойного выбывания
          </h1>
          <p className="mb-6 text-gray-400">Войдите чтобы управлять турнирами или просматривать их</p>
          <Link
            href="/auth/signin"
            className="rounded bg-blue-600 px-6 py-2 font-semibold text-white hover:bg-blue-700"
          >
            Войти
          </Link>
        </div>
      </div>
    );
  }

  const isAdmin = session.user.role === "ADMIN";

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <h1 className="text-xl font-bold">🏆 Турниры</h1>
          <div className="flex items-center gap-4">
            {isAdmin && (
              <Link
                href="/admin/users"
                className="rounded bg-red-700 px-3 py-1 text-sm font-bold hover:bg-red-600"
              >
                ADMIN
              </Link>
            )}
            <Link href="/profile" className="text-gray-400 hover:text-white">
              Привет, {session.user.name}!
            </Link>
            <button
              onClick={() => void signOut()}
              className="rounded bg-gray-700 px-3 py-1 text-sm hover:bg-gray-600"
            >
              Выйти
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-semibold">
            {isAdmin ? "Все турниры" : "Турниры"}
          </h2>
          {isAdmin && (
            <Link
              href="/tournaments/create"
              className="rounded bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-700"
            >
              + Создать турнир
            </Link>
          )}
        </div>

        {!isAdmin && (
          <div className="mb-4 rounded-lg border border-yellow-700 bg-yellow-900/20 px-4 py-3 text-sm text-yellow-300">
            У вас роль USER – вы можете только просматривать турниры.
          </div>
        )}

        {isLoading && <p className="text-gray-400">Загрузка турниров...</p>}

        {!isLoading && tournaments?.length === 0 && (
          <div className="rounded-lg border border-gray-700 bg-gray-800 p-8 text-center">
            <p className="text-gray-400">Турниров пока нет</p>
            {isAdmin && (
              <Link
                href="/tournaments/create"
                className="mt-4 inline-block rounded bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-700"
              >
                Создать первый турнир
              </Link>
            )}
          </div>
        )}

        <div className="space-y-3">
          {tournaments?.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between rounded-lg border border-gray-700 bg-gray-800 px-5 py-4"
            >
              <div>
                <h3 className="font-semibold">{t.name}</h3>
                <p className="text-sm text-gray-400">
                  Статус:{" "}
                  <span className={
                    t.status === "ACTIVE" ? "text-green-400" :
                    t.status === "FINISHED" ? "text-blue-400" : "text-yellow-400"
                  }>
                    {t.status === "DRAFT" ? "Черновик" :
                     t.status === "ACTIVE" ? "Активен" : "Завершён"}
                  </span>
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href={`/tournaments/${t.id}`}
                  className="rounded bg-blue-600 px-3 py-1 text-sm hover:bg-blue-700"
                >
                  Открыть
                </Link>
                {isAdmin && (
                  <button
                    onClick={() => {
                      if (confirm(`Удалить турнир "${t.name}"?`)) {
                        deleteTournament.mutate({ id: t.id });
                      }
                    }}
                    disabled={deleteTournament.isPending}
                    className="rounded bg-red-700 px-3 py-1 text-sm hover:bg-red-600 disabled:opacity-50"
                  >
                    Удалить
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Home;