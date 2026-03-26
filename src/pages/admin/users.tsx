import { type NextPage } from "next";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { api } from "~/utils/api";

const AdminUsersPage: NextPage = () => {
  const { data: session, status } = useSession();
  const router = useRouter();

  const { data: users, refetch } = api.user.getAll.useQuery(
    undefined,
    { enabled: !!session && session.user.role === "ADMIN" }
  );

  const setRole = api.user.setRole.useMutation({
    onSuccess: () => void refetch(),
    onError: (e) => alert(e.message),
  });

  const deleteUser = api.user.delete.useMutation({
    onSuccess: () => void refetch(),
    onError: (e) => alert(e.message),
  });

  if (status === "loading") return null;
  if (!session) { void router.push("/auth/signin"); return null; }
  if (session.user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-900">
        <div className="text-center">
          <p className="text-2xl font-bold text-red-400">Нет доступа</p>
          <p className="mt-2 text-gray-400">Эта страница доступна только администраторам</p>
          <Link href="/" className="mt-4 inline-block text-blue-400 hover:underline">
            На главную
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-gray-400 hover:text-white">← Назад</Link>
            <h1 className="text-xl font-bold">Управление пользователями</h1>
          </div>
          <span className="rounded bg-red-700 px-2 py-1 text-xs font-bold">ADMIN</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="rounded-lg border border-gray-700 bg-gray-800 p-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700 text-left text-gray-400">
                <th className="pb-3">Имя</th>
                <th className="pb-3">Email</th>
                <th className="pb-3">Роль</th>
                <th className="pb-3">Дата регистрации</th>
                <th className="pb-3"></th>
              </tr>
            </thead>
            <tbody>
              {users?.map((user) => (
                <tr key={user.id} className="border-b border-gray-700">
                  <td className="py-3 font-medium">{user.name ?? "—"}</td>
                  <td className="py-3 text-gray-400">{user.email}</td>
                  <td className="py-3">
                    <span className={`rounded px-2 py-1 text-xs font-bold ${
                      user.role === "ADMIN" ? "bg-red-700" : "bg-gray-600"
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="py-3 text-gray-400">
                    {new Date(user.createdAt).toLocaleDateString("ru-RU")}
                  </td>
                  <td className="py-3">
                    {user.id !== session.user.id && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => setRole.mutate({
                            userId: user.id,
                            role: user.role === "ADMIN" ? "USER" : "ADMIN",
                          })}
                          className="rounded bg-blue-600 px-2 py-1 text-xs hover:bg-blue-700"
                        >
                          {user.role === "ADMIN" ? "Сделать USER" : "Сделать ADMIN"}
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Удалить пользователя ${user.email}?`)) {
                              deleteUser.mutate({ userId: user.id });
                            }
                          }}
                          className="rounded bg-red-700 px-2 py-1 text-xs hover:bg-red-600"
                        >
                          Удалить
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
};

export default AdminUsersPage;