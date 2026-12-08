
import { useState, useEffect, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import { searchPlayers, searchTeams } from "./lib/footballApi";
import Auth from "./components/Auth";
import "./App.css";

type Player = {
  idPlayer: string;
  strPlayer: string;
  strTeam: string;
  strPosition: string;
  strThumb: string;
};

type Team = {
  idTeam: string;
  strTeam: string;
  strLeague: string;
  strCountry: string;
  strBadge: string;
};

type Favorite = {
  id: string;
  name: string;
  type: string;
};

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [page, setPage] = useState("Home");
  const [search, setSearch] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const [savingFavorite, setSavingFavorite] = useState(false);

  const userId = session?.user.id;

  // Check authentication session
  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error(error.message);
      }

      setSession(data.session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load saved favorites from Supabase
  useEffect(() => {
    let cancelled = false;

    setFavorites([]);
    setFavoritesLoading(Boolean(userId));

    async function loadFavorites() {
      if (!userId) return;

      const { data, error } = await supabase
        .from("favorites")
        .select("item_id, item_name, item_type")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (cancelled) return;

      if (error) {
        alert(error.message);
        setFavoritesLoading(false);
        return;
      }

      setFavorites(
        (data ?? []).map((item) => ({
          id: item.item_id,
          name: item.item_name,
          type: item.item_type,
        }))
      );

      setFavoritesLoading(false);
    }

    loadFavorites();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Logout
  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      alert(error.message);
    } else {
      setFavorites([]);
      setPlayers([]);
      setTeams([]);
      setSearch("");
      setError("");
      setHasSearched(false);
      setPage("Home");
    }
  }

  // Search football players and teams
  async function handleSearch(event: FormEvent) {
    event.preventDefault();

    if (!search.trim()) return;

    setLoading(true);
    setError("");
    setPlayers([]);
    setTeams([]);
    setHasSearched(true);

    try {
      if (page === "Teams") {
        const results = await searchTeams(search);
        setTeams(results);
      } else {
        const results = await searchPlayers(search);
        setPlayers(results);
      }
    } catch {
      setError("Unable to retrieve data. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // Check whether an item is a favorite
  function isFavorite(id: string, type: string) {
    return favorites.some(
      (item) => item.id === id && item.type === type
    );
  }

  // Add or remove favorites from Supabase
  async function toggleFavorite(
    id: string,
    name: string,
    type: string
  ) {
    if (!userId || savingFavorite || favoritesLoading) return;

    setSavingFavorite(true);

    try {
      const exists = isFavorite(id, type);

      if (exists) {
        const { error } = await supabase
          .from("favorites")
          .delete()
          .eq("user_id", userId)
          .eq("item_id", id)
          .eq("item_type", type);

        if (error) throw error;

        setFavorites((current) =>
          current.filter(
            (item) =>
              !(item.id === id && item.type === type)
          )
        );
      } else {
        const { error } = await supabase
          .from("favorites")
          .insert({
            user_id: userId,
            item_id: id,
            item_name: name,
            item_type: type,
          });

        if (error) throw error;

        setFavorites((current) => [
          { id, name, type },
          ...current,
        ]);
      }
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : (error as { message?: string })?.message ||
            "Unable to update favorites."
      );
    } finally {
      setSavingFavorite(false);
    }
  }

  // Wait for authentication
  if (authLoading) {
    return <p>Loading Football Hub...</p>;
  }

  // Display login page if not authenticated
  if (!session) {
    return <Auth />;
  }

  return (
    <div className="app">
      <header className="navbar">
        <h2>⚽ Football Hub</h2>

        <nav>
          {["Home", "Players", "Teams", "Favorites"].map(
            (item) => (
              <button
                key={item}
                className={page === item ? "active" : ""}
                disabled={loading}
                onClick={() => {
                  setPage(item);
                  setSearch("");
                  setPlayers([]);
                  setTeams([]);
                  setError("");
                  setHasSearched(false);
                }}
              >
                {item}
              </button>
            )
          )}

          <button
            className="logout-button"
            onClick={handleLogout}
            disabled={savingFavorite || loading}
          >
            Logout
          </button>
        </nav>
      </header>

      <main className="container">
        <section className="welcome">
          <h1>Welcome to Football Hub</h1>

          <p>
            Discover football players, teams, and your
            favorites.
          </p>

          <p>Logged in as: {session.user.email}</p>
        </section>

        {page !== "Favorites" && (
          <form
            className="search-form"
            onSubmit={handleSearch}
          >
            <input
              className="search"
              type="text"
              placeholder={
                page === "Teams"
                  ? "Search for a football team..."
                  : "Search for a football player..."
              }
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />

            <button
              className="search-button"
              type="submit"
              disabled={loading}
            >
              {loading ? "Searching..." : "Search"}
            </button>
          </form>
        )}

        {loading && (
          <p>Searching football database...</p>
        )}

        {error && <p className="error">{error}</p>}

        {page === "Favorites" ? (
          <>
            <h2>Your Favorite Items</h2>

            {favoritesLoading && (
              <p>Loading your saved favorites...</p>
            )}

            {!favoritesLoading &&
              favorites.length === 0 && (
                <p>You haven't added any favorites yet.</p>
              )}

            <div className="player-grid">
              {favorites.map((item) => (
                <div
                  className="player-card"
                  key={`${item.type}-${item.id}`}
                >
                  <div className="player-icon">⚽</div>

                  <h3>{item.name}</h3>

                  <p>{item.type}</p>

                  <button
                    className="favorite-button"
                    disabled={
                      savingFavorite || favoritesLoading
                    }
                    onClick={() =>
                      toggleFavorite(
                        item.id,
                        item.name,
                        item.type
                      )
                    }
                  >
                    ★ Remove Favorite
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : page === "Teams" ? (
          <>
            <h2>Football Teams</h2>

            <div className="player-grid">
              {teams.map((team) => (
                <div
                  className="player-card"
                  key={team.idTeam}
                >
                  {team.strBadge ? (
                    <img
                      className="team-image"
                      src={team.strBadge}
                      alt={team.strTeam}
                    />
                  ) : (
                    <div className="player-icon">⚽</div>
                  )}

                  <h3>{team.strTeam}</h3>

                  <p>
                    {team.strLeague || "League unavailable"}
                  </p>

                  <span>{team.strCountry}</span>

                  <button
                    className="favorite-button"
                    disabled={
                      savingFavorite || favoritesLoading
                    }
                    onClick={() =>
                      toggleFavorite(
                        team.idTeam,
                        team.strTeam,
                        "Team"
                      )
                    }
                  >
                    {isFavorite(team.idTeam, "Team")
                      ? "★ Remove Favorite"
                      : "☆ Add Favorite"}
                  </button>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2>Football Players</h2>

            <div className="player-grid">
              {players.map((player) => (
                <div
                  className="player-card"
                  key={player.idPlayer}
                >
                  {player.strThumb ? (
                    <img
                      className="player-image"
                      src={player.strThumb}
                      alt={player.strPlayer}
                    />
                  ) : (
                    <div className="player-icon">⚽</div>
                  )}

                  <h3>{player.strPlayer}</h3>

                  <p>
                    {player.strTeam || "Team unavailable"}
                  </p>

                  <span>
                    {player.strPosition ||
                      "Position unavailable"}
                  </span>

                  <button
                    className="favorite-button"
                    disabled={
                      savingFavorite || favoritesLoading
                    }
                    onClick={() =>
                      toggleFavorite(
                        player.idPlayer,
                        player.strPlayer,
                        "Player"
                      )
                    }
                  >
                    {isFavorite(player.idPlayer, "Player")
                      ? "★ Remove Favorite"
                      : "☆ Add Favorite"}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {page !== "Favorites" &&
          !loading &&
          !error &&
          hasSearched &&
          players.length === 0 &&
          teams.length === 0 && (
            <p>No results found. Try another search.</p>
          )}
      </main>

      <footer>
        <p>
          Football Hub © 2026 | Built with React and TypeScript
        </p>
      </footer>
    </div>
  );
}

export default App;
