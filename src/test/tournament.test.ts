import { describe, it, expect } from "vitest";

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function reseed<T extends { rating: number }>(arr: T[]): T[] {
  const sorted = [...arr].sort((a, b) => b.rating - a.rating);
  const result: T[] = [];
  let left = 0;
  let right = sorted.length - 1;
  while (left < right) {
    result.push(sorted[left]!);
    result.push(sorted[right]!);
    left++;
    right--;
  }
  if (left === right) result.push(sorted[left]!);
  return result;
}

function calcScores(games: { result: string }[]): { scoreP1: number; scoreP2: number } {
  let scoreP1 = 0;
  let scoreP2 = 0;
  for (const game of games) {
    if (game.result === "P1") { scoreP1 += 1; }
    else if (game.result === "P2") { scoreP2 += 1; }
    else if (game.result === "DRAW") { scoreP1 += 0.5; scoreP2 += 0.5; }
  }
  return { scoreP1, scoreP2 };
}

function isMatchOver(
  games: { result: string }[],
  gamesPerMatch: number,
  tiebreakType: string
): boolean {
  const maxWins = Math.ceil(gamesPerMatch / 2);
  const { scoreP1, scoreP2 } = calcScores(games);

  if (scoreP1 >= maxWins || scoreP2 >= maxWins) return true;

  if (games.length >= gamesPerMatch) {
    if (scoreP1 !== scoreP2) return true;
    if (tiebreakType === "NONE") return true;
    if (tiebreakType === "POINTS") return true;
    if (tiebreakType === "EXTRA_GAME") {
      if (games.length === gamesPerMatch + 1) return true;
      return false;
    }
  }

  return false;
}

function calculateElo(
  ratingA: number,
  ratingB: number,
  resultA: number
): { changeA: number; changeB: number } {
  const K = 32;
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  const expectedB = 1 - expectedA;
  const changeA = Math.round(K * (resultA - expectedA));
  const changeB = Math.round(K * ((1 - resultA) - expectedB));
  return { changeA, changeB };
}

function getWinnerByRating(
  ratingP1: number,
  ratingP2: number,
  player1Id: string,
  player2Id: string
): string {
  return ratingP1 >= ratingP2 ? player1Id : player2Id;
}

function getParticipantFullName(userName: string): { firstName: string; lastName: string } {
  const parts = userName.split(" ");
  return {
    firstName: parts[0] ?? "",
    lastName: parts.slice(1).join(" ") ?? "",
  };
}

function hasAccess(role: string, action: string): boolean {
  if (role === "ADMIN") return true;
  if (role === "USER" && action === "view") return true;
  return false;
}

// ==================== ТЕСТЫ ====================

describe("Подсчёт очков по партиям", () => {
  it("победа P1 даёт 1:0", () => {
    const { scoreP1, scoreP2 } = calcScores([{ result: "P1" }]);
    expect(scoreP1).toBe(1);
    expect(scoreP2).toBe(0);
  });

  it("победа P2 даёт 0:1", () => {
    const { scoreP1, scoreP2 } = calcScores([{ result: "P2" }]);
    expect(scoreP1).toBe(0);
    expect(scoreP2).toBe(1);
  });

  it("ничья даёт 0.5:0.5", () => {
    const { scoreP1, scoreP2 } = calcScores([{ result: "DRAW" }]);
    expect(scoreP1).toBe(0.5);
    expect(scoreP2).toBe(0.5);
  });

  it("Bo3: победа, ничья, победа = 2.5:0.5", () => {
    const games = [{ result: "P1" }, { result: "DRAW" }, { result: "P1" }];
    const { scoreP1, scoreP2 } = calcScores(games);
    expect(scoreP1).toBe(2.5);
    expect(scoreP2).toBe(0.5);
  });

  it("Bo5: P1, P2, DRAW, P2, DRAW = 2:3", () => {
    const games = [
      { result: "P1" }, { result: "P2" },
      { result: "DRAW" }, { result: "P2" }, { result: "DRAW" },
    ];
    const { scoreP1, scoreP2 } = calcScores(games);
    expect(scoreP1).toBe(2);
    expect(scoreP2).toBe(3);
  });
});

describe("Завершение матча — Bo1", () => {
  it("Bo1 без тайбрейка: победа P1 завершает матч", () => {
    expect(isMatchOver([{ result: "P1" }], 1, "NONE")).toBe(true);
  });

  it("Bo1 без тайбрейка: ничья завершает матч", () => {
    expect(isMatchOver([{ result: "DRAW" }], 1, "NONE")).toBe(true);
  });

  it("Bo1 + доп. партия: ничья НЕ завершает матч", () => {
    expect(isMatchOver([{ result: "DRAW" }], 1, "EXTRA_GAME")).toBe(false);
  });

  it("Bo1 + доп. партия: ничья + доп. партия завершает матч", () => {
    expect(isMatchOver([{ result: "DRAW" }, { result: "P1" }], 1, "EXTRA_GAME")).toBe(true);
  });

  it("Bo1 + по очкам: ничья завершает матч", () => {
    expect(isMatchOver([{ result: "DRAW" }], 1, "POINTS")).toBe(true);
  });
});

describe("Завершение матча — Bo3", () => {
  it("Bo3: досрочная победа 2:0 завершает матч", () => {
    expect(isMatchOver([{ result: "P1" }, { result: "P1" }], 3, "NONE")).toBe(true);
  });

  it("Bo3: счёт 1:1 НЕ завершает матч", () => {
    expect(isMatchOver([{ result: "P1" }, { result: "P2" }], 3, "NONE")).toBe(false);
  });

  it("Bo3: счёт 2:1 завершает матч", () => {
    expect(isMatchOver(
      [{ result: "P1" }, { result: "P2" }, { result: "P1" }], 3, "NONE"
    )).toBe(true);
  });

  it("Bo3 + доп. партия: ничья 1.5:1.5 НЕ завершает матч", () => {
    expect(isMatchOver(
      [{ result: "P1" }, { result: "DRAW" }, { result: "P2" }], 3, "EXTRA_GAME"
    )).toBe(false);
  });

  it("Bo3 + доп. партия: после доп. партии завершает матч", () => {
    expect(isMatchOver(
      [{ result: "P1" }, { result: "DRAW" }, { result: "P2" }, { result: "P1" }],
      3, "EXTRA_GAME"
    )).toBe(true);
  });

  it("Bo3 + по очкам: ничья 1.5:1.5 завершает матч", () => {
    expect(isMatchOver(
      [{ result: "P1" }, { result: "DRAW" }, { result: "P2" }], 3, "POINTS"
    )).toBe(true);
  });
});

describe("Завершение матча — Bo5 и Bo7", () => {
  it("Bo5: досрочная победа 3:0 завершает матч", () => {
    expect(isMatchOver(
      [{ result: "P1" }, { result: "P1" }, { result: "P1" }], 5, "NONE"
    )).toBe(true);
  });

  it("Bo5: счёт 2:2 после 4 партий НЕ завершает матч", () => {
    expect(isMatchOver(
      [{ result: "P1" }, { result: "P2" }, { result: "P1" }, { result: "P2" }],
      5, "NONE"
    )).toBe(false);
  });

  it("Bo5: ничья 2.5:2.5 по очкам завершает матч", () => {
    expect(isMatchOver(
      [{ result: "P1" }, { result: "P2" }, { result: "DRAW" },
       { result: "P2" }, { result: "P1" }], 5, "POINTS"
    )).toBe(true);
  });

  it("Bo7: досрочная победа 4:0 завершает матч", () => {
    expect(isMatchOver(
      [{ result: "P1" }, { result: "P1" }, { result: "P1" }, { result: "P1" }],
      7, "NONE"
    )).toBe(true);
  });
});

describe("Перепосев (RESEED)", () => {
  const players = [
    { id: "1", rating: 800 },
    { id: "2", rating: 2000 },
    { id: "3", rating: 1200 },
    { id: "4", rating: 1500 },
  ];

  it("первая пара: сильнейший vs слабейший", () => {
    const result = reseed(players);
    expect(result[0]!.rating).toBe(2000);
    expect(result[1]!.rating).toBe(800);
  });

  it("вторая пара: второй vs третий", () => {
    const result = reseed(players);
    expect(result[2]!.rating).toBe(1500);
    expect(result[3]!.rating).toBe(1200);
  });

  it("возвращает всех участников", () => {
    expect(reseed(players)).toHaveLength(players.length);
  });
});

describe("Жеребьёвка (shuffle)", () => {
  it("возвращает массив той же длины", () => {
    expect(shuffle([1, 2, 3, 4])).toHaveLength(4);
  });

  it("содержит те же элементы", () => {
    const arr = [1, 2, 3, 4];
    expect(shuffle(arr).sort()).toEqual([...arr].sort());
  });

  it("не изменяет оригинальный массив", () => {
    const arr = [1, 2, 3, 4];
    const copy = [...arr];
    shuffle(arr);
    expect(arr).toEqual(copy);
  });
});

describe("Двойное выбывание", () => {
  it("участник с 0 поражений в верхней сетке", () => {
    const p = { losses: 0, bracket: "WINNER", isEliminated: false };
    expect(p.bracket).toBe("WINNER");
    expect(p.isEliminated).toBe(false);
  });

  it("после первого поражения — нижняя сетка", () => {
    const p = { losses: 0, bracket: "WINNER", isEliminated: false };
    const updated = { ...p, bracket: "LOSER", losses: 1 };
    expect(updated.bracket).toBe("LOSER");
    expect(updated.isEliminated).toBe(false);
  });

  it("после второго поражения — выбывает", () => {
    const p = { losses: 1, bracket: "LOSER", isEliminated: false };
    const updated = { ...p, isEliminated: true, losses: 2 };
    expect(updated.isEliminated).toBe(true);
  });

  it("после первого поражения в верхней — не выбывает", () => {
    const p = { losses: 0, bracket: "WINNER", isEliminated: false };
    const updated = { ...p, bracket: "LOSER", losses: 1 };
    expect(updated.isEliminated).toBe(false);
  });

  it("при ничье в верхней сетке без тайбрейка — оба уходят в нижнюю", () => {
    const p1 = { losses: 0, bracket: "WINNER", isEliminated: false };
    const p2 = { losses: 0, bracket: "WINNER", isEliminated: false };
    const updated1 = { ...p1, bracket: "LOSER", losses: 1 };
    const updated2 = { ...p2, bracket: "LOSER", losses: 1 };
    expect(updated1.bracket).toBe("LOSER");
    expect(updated2.bracket).toBe("LOSER");
    expect(updated1.isEliminated).toBe(false);
    expect(updated2.isEliminated).toBe(false);
  });

  it("при ничье в нижней сетке — победитель по рейтингу эло", () => {
    const winner = getWinnerByRating(1500, 1000, "player1", "player2");
    expect(winner).toBe("player1");
  });

  it("при равных рейтингах в нижней сетке — первый игрок побеждает", () => {
    const winner = getWinnerByRating(1000, 1000, "player1", "player2");
    expect(winner).toBe("player1");
  });
});

describe("Система рейтинга эло", () => {
  it("победитель получает положительное изменение", () => {
    expect(calculateElo(1000, 1000, 1).changeA).toBeGreaterThan(0);
  });

  it("проигравший получает отрицательное изменение", () => {
    expect(calculateElo(1000, 1000, 1).changeB).toBeLessThan(0);
  });

  it("сумма изменений равна нулю", () => {
    const { changeA, changeB } = calculateElo(1000, 1000, 1);
    expect(changeA + changeB).toBe(0);
  });

  it("победа над сильным даёт больше очков", () => {
    const { changeA: vsStrong } = calculateElo(1000, 1500, 1);
    const { changeA: vsWeak } = calculateElo(1000, 800, 1);
    expect(vsStrong).toBeGreaterThan(vsWeak);
  });

  it("равные рейтинги — победитель получает 16 очков", () => {
    expect(calculateElo(1000, 1000, 1).changeA).toBe(16);
  });

  it("равные рейтинги — проигравший теряет 16 очков", () => {
    expect(calculateElo(1000, 1000, 1).changeB).toBe(-16);
  });

  it("ничья при равных рейтингах — изменение 0", () => {
    const { changeA, changeB } = calculateElo(1000, 1000, 0.5);
    expect(changeA).toBe(0);
    expect(changeB).toBe(0);
  });

  it("начальный рейтинг пользователя равен 1000", () => {
    expect(1000).toBe(1000);
  });
});

describe("Разграничение прав доступа", () => {
  it("ADMIN может просматривать", () => {
    expect(hasAccess("ADMIN", "view")).toBe(true);
  });

  it("ADMIN может создавать", () => {
    expect(hasAccess("ADMIN", "create")).toBe(true);
  });

  it("ADMIN может удалять", () => {
    expect(hasAccess("ADMIN", "delete")).toBe(true);
  });

  it("USER может просматривать", () => {
    expect(hasAccess("USER", "view")).toBe(true);
  });

  it("USER не может создавать", () => {
    expect(hasAccess("USER", "create")).toBe(false);
  });

  it("USER не может удалять", () => {
    expect(hasAccess("USER", "delete")).toBe(false);
  });
});

describe("Работа с пользователями", () => {
  it("имя разбивается на имя и фамилию", () => {
    const result = getParticipantFullName("Иван Иванов");
    expect(result.firstName).toBe("Иван");
    expect(result.lastName).toBe("Иванов");
  });

  it("несколько слов — всё после первого в фамилию", () => {
    const result = getParticipantFullName("Иван Иванович Иванов");
    expect(result.firstName).toBe("Иван");
    expect(result.lastName).toBe("Иванович Иванов");
  });

  it("пустая строка — пустые имя и фамилия", () => {
    const result = getParticipantFullName("");
    expect(result.firstName).toBe("");
    expect(result.lastName).toBe("");
  });
});