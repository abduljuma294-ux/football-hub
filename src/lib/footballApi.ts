
const BASE_URL =
  "https://www.thesportsdb.com/api/v1/json/123";

export async function searchTeams(name: string) {
  const response = await fetch(
    `${BASE_URL}/searchteams.php?t=${encodeURIComponent(name)}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch teams");
  }

  const data = await response.json();
  return data.teams ?? [];
}

export async function searchPlayers(name: string) {
  const response = await fetch(
    `${BASE_URL}/searchplayers.php?p=${encodeURIComponent(name)}`
  );

  if (!response.ok) {
    throw new Error("Failed to fetch players");
  }

  const data = await response.json();
  return data.player ?? [];
}
