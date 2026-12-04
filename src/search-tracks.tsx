import {
    Action,
    ActionPanel,
    closeMainWindow,
    getPreferenceValues,
    Icon,
    List,
    showToast,
    Toast,
} from "@vicinae/api";
import { ChildProcess, execFile } from "node:child_process";
import { useEffect, useState } from "react";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

interface Preferences {
    spotifyPlayerPath: string;
}

interface Track {
    id: string;
    name: string;
    artists: { name: string }[];
    album: { name: string };
    duration: { secs: number };
}

interface Album {
    id: string;
    name: string;
    artists: { name: string }[];
    release_date: string;
}

interface Playlist {
    id: string;
    name: string;
    owner: string[];
}

interface SearchResult {
    tracks: Track[];
    albums: Album[];
    playlists: Playlist[];
}

const emptyResult: SearchResult = {
    tracks: [],
    albums: [],
    playlists: [],
};

function cliEnv(): NodeJS.ProcessEnv {
    const extra = "/opt/homebrew/bin:/usr/local/bin";
    return {
        ...process.env,
        PATH: `${extra}:${process.env.PATH ?? ""}`,
    };
}

function cliPath(): string {
    const prefs = getPreferenceValues<Preferences>();
    return prefs.spotifyPlayerPath?.trim() || "spotify_player";
}

let activeSearch: ChildProcess | null = null;
let playing = false;

function killActiveSearch(): void {
    activeSearch?.kill();
    activeSearch = null;
}

function killAllSearches(): Promise<void> {
    killActiveSearch();
    return new Promise((resolve) => {
        execFile(
            "/usr/bin/pkill",
            ["-f", "spotify_player search"],
            { env: cliEnv() },
            () => {
                resolve();
            },
        );
    });
}

function searchTracks(query: string): Promise<SearchResult> {
    killActiveSearch();
    return new Promise((resolve, reject) => {
        if (playing) {
            reject(new Error("playback in progress"));
            return;
        }
        const child = execFile(
            cliPath(),
            ["search", query],
            { env: cliEnv(), maxBuffer: 10 * 1024 * 1024 },
            (err, stdout) => {
                if (activeSearch === child) {
                    activeSearch = null;
                }
                if (err) {
                    reject(err);
                    return;
                }
                try {
                    const parsed = JSON.parse(
                        stdout,
                    ) as Partial<SearchResult>;
                    resolve({
                        tracks: parsed.tracks ?? [],
                        albums: parsed.albums ?? [],
                        playlists: parsed.playlists ?? [],
                    });
                } catch (e) {
                    reject(e);
                }
            },
        );
        activeSearch = child;
    });
}

async function playTrack(track: Track): Promise<void> {
    playing = true;
    await killAllSearches();
    try {
        await execFileAsync(
            cliPath(),
            ["playback", "start", "track", "--id", track.id],
            { env: cliEnv() },
        );
        await killAllSearches();
        await showToast({
            style: Toast.Style.Success,
            title: "Playing track",
            message: track.name,
        });
        await closeMainWindow();
    } catch (e) {
        playing = false;
        await showToast({
            style: Toast.Style.Failure,
            title: "Failed to start playback",
            message: e instanceof Error ? e.message : String(e),
        });
    }
}

async function playContext(
    item: Album | Playlist,
    kind: "album" | "playlist",
): Promise<void> {
    playing = true;
    await killAllSearches();
    try {
        await execFileAsync(
            cliPath(),
            ["playback", "start", "context", "--id", item.id, kind],
            { env: cliEnv() },
        );
        await killAllSearches();
        await showToast({
            style: Toast.Style.Success,
            title: `Playing ${kind}`,
            message: item.name,
        });
        await closeMainWindow();
    } catch (e) {
        playing = false;
        await showToast({
            style: Toast.Style.Failure,
            title: "Failed to start playback",
            message: e instanceof Error ? e.message : String(e),
        });
    }
}

function formatDuration(secs: number): string {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function SearchTracks() {
    const [query, setQuery] = useState("");
    const [result, setResult] = useState<SearchResult>(emptyResult);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        const trimmed = query.trim();
        if (!trimmed) {
            setResult(emptyResult);
            setIsLoading(false);
            return;
        }

        let cancelled = false;
        setIsLoading(true);

        const timer = setTimeout(async () => {
            if (playing) {
                return;
            }
            try {
                const found = await searchTracks(trimmed);
                if (!cancelled) {
                    setResult(found);
                }
            } catch (e) {
                if (!cancelled) {
                    setResult(emptyResult);
                    await showToast({
                        style: Toast.Style.Failure,
                        title: "Search failed",
                        message: e instanceof Error ? e.message : String(e),
                    });
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        }, 300);

        return () => {
            cancelled = true;
            clearTimeout(timer);
            killActiveSearch();
        };
    }, [query]);

    const isEmpty =
        result.tracks.length === 0 &&
        result.albums.length === 0 &&
        result.playlists.length === 0;

    return (
        <List
            isLoading={isLoading}
            onSearchTextChange={setQuery}
            searchBarPlaceholder="Search Spotify..."
            navigationTitle="Search Spotify"
        >
            {isEmpty && !isLoading ? (
                <List.EmptyView
                    icon={Icon.MagnifyingGlass}
                    title={query.trim() ? "No results found" : "Search Spotify"}
                    description={
                        query.trim()
                            ? `Nothing matched "${query.trim()}"`
                            : "Type something to search tracks, albums and playlists"
                    }
                />
            ) : null}
            {result.tracks.length > 0 ? (
                <List.Section title="Tracks">
                    {result.tracks.map((track) => (
                        <List.Item
                            key={track.id}
                            title={track.name}
                            subtitle={track.artists.map((a) => a.name).join(", ")}
                            accessories={[
                                { text: track.album.name },
                                { text: formatDuration(track.duration.secs) },
                            ]}
                            actions={
                                <ActionPanel>
                                    <Action
                                        title="Play Track"
                                        icon={Icon.Play}
                                        onAction={() => playTrack(track)}
                                    />
                                </ActionPanel>
                            }
                        />
                    ))}
                </List.Section>
            ) : null}
            {result.albums.length > 0 ? (
                <List.Section title="Albums">
                    {result.albums.map((album) => (
                        <List.Item
                            key={album.id}
                            title={album.name}
                            subtitle={album.artists.map((a) => a.name).join(", ")}
                            accessories={[{ text: album.release_date }]}
                            actions={
                                <ActionPanel>
                                    <Action
                                        title="Play Album"
                                        icon={Icon.Play}
                                        onAction={() => playContext(album, "album")}
                                    />
                                </ActionPanel>
                            }
                        />
                    ))}
                </List.Section>
            ) : null}
            {result.playlists.length > 0 ? (
                <List.Section title="Playlists">
                    {result.playlists.map((playlist) => (
                        <List.Item
                            key={playlist.id}
                            title={playlist.name}
                            subtitle={playlist.owner[0] ?? ""}
                            actions={
                                <ActionPanel>
                                    <Action
                                        title="Play Playlist"
                                        icon={Icon.Play}
                                        onAction={() => playContext(playlist, "playlist")}
                                    />
                                </ActionPanel>
                            }
                        />
                    ))}
                </List.Section>
            ) : null}
        </List>
    );
}
