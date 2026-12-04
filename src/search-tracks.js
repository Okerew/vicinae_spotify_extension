"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = SearchTracks;
const jsx_runtime_1 = require("react/jsx-runtime");
const api_1 = require("@vicinae/api");
const node_child_process_1 = require("node:child_process");
const react_1 = require("react");
const node_util_1 = require("node:util");
const execFileAsync = (0, node_util_1.promisify)(node_child_process_1.execFile);
const emptyResult = {
    tracks: [],
    albums: [],
    playlists: [],
};
function cliEnv() {
    const extra = "/opt/homebrew/bin:/usr/local/bin";
    return {
        ...process.env,
        PATH: `${extra}:${process.env.PATH ?? ""}`,
    };
}
function cliPath() {
    const prefs = (0, api_1.getPreferenceValues)();
    return prefs.spotifyPlayerPath?.trim() || "spotify_player";
}
async function searchTracks(query) {
    const { stdout } = await execFileAsync(cliPath(), ["search", query], { env: cliEnv(), maxBuffer: 10 * 1024 * 1024 });
    const parsed = JSON.parse(stdout);
    return {
        tracks: parsed.tracks ?? [],
        albums: parsed.albums ?? [],
        playlists: parsed.playlists ?? [],
    };
}
async function playTrack(track) {
    try {
        await execFileAsync(cliPath(), ["playback", "start", "track", "--id", track.id], { env: cliEnv() });
        await (0, api_1.showToast)({
            style: api_1.Toast.Style.Success,
            title: "Playing track",
            message: track.name,
        });
        await (0, api_1.closeMainWindow)();
    }
    catch (e) {
        await (0, api_1.showToast)({
            style: api_1.Toast.Style.Failure,
            title: "Failed to start playback",
            message: e instanceof Error ? e.message : String(e),
        });
    }
}
async function playContext(item, kind) {
    try {
        await execFileAsync(cliPath(), ["playback", "start", "context", "--id", item.id, kind], { env: cliEnv() });
        await (0, api_1.showToast)({
            style: api_1.Toast.Style.Success,
            title: `Playing ${kind}`,
            message: item.name,
        });
        await (0, api_1.closeMainWindow)();
    }
    catch (e) {
        await (0, api_1.showToast)({
            style: api_1.Toast.Style.Failure,
            title: "Failed to start playback",
            message: e instanceof Error ? e.message : String(e),
        });
    }
}
function formatDuration(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
}
function SearchTracks() {
    const [query, setQuery] = (0, react_1.useState)("");
    const [result, setResult] = (0, react_1.useState)(emptyResult);
    const [isLoading, setIsLoading] = (0, react_1.useState)(false);
    (0, react_1.useEffect)(() => {
        const trimmed = query.trim();
        if (!trimmed) {
            setResult(emptyResult);
            setIsLoading(false);
            return;
        }
        let cancelled = false;
        setIsLoading(true);
        const timer = setTimeout(async () => {
            try {
                const found = await searchTracks(trimmed);
                if (!cancelled) {
                    setResult(found);
                }
            }
            catch (e) {
                if (!cancelled) {
                    setResult(emptyResult);
                    await (0, api_1.showToast)({
                        style: api_1.Toast.Style.Failure,
                        title: "Search failed",
                        message: e instanceof Error ? e.message : String(e),
                    });
                }
            }
            finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        }, 300);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [query]);
    const isEmpty = result.tracks.length === 0 &&
        result.albums.length === 0 &&
        result.playlists.length === 0;
    return ((0, jsx_runtime_1.jsxs)(api_1.List, { isLoading: isLoading, onSearchTextChange: setQuery, searchBarPlaceholder: "Search Spotify...", navigationTitle: "Search Spotify", children: [isEmpty && !isLoading ? ((0, jsx_runtime_1.jsx)(api_1.List.EmptyView, { icon: api_1.Icon.MagnifyingGlass, title: query.trim() ? "No results found" : "Search Spotify", description: query.trim()
                    ? `Nothing matched "${query.trim()}"`
                    : "Type something to search tracks, albums and playlists" })) : null, result.tracks.length > 0 ? ((0, jsx_runtime_1.jsx)(api_1.List.Section, { title: "Tracks", children: result.tracks.map((track) => ((0, jsx_runtime_1.jsx)(api_1.List.Item, { title: track.name, subtitle: track.artists.map((a) => a.name).join(", "), accessories: [
                        { text: track.album.name },
                        { text: formatDuration(track.duration.secs) },
                    ], actions: (0, jsx_runtime_1.jsx)(api_1.ActionPanel, { children: (0, jsx_runtime_1.jsx)(api_1.Action, { title: "Play Track", icon: api_1.Icon.Play, onAction: () => playTrack(track) }) }) }, track.id))) })) : null, result.albums.length > 0 ? ((0, jsx_runtime_1.jsx)(api_1.List.Section, { title: "Albums", children: result.albums.map((album) => ((0, jsx_runtime_1.jsx)(api_1.List.Item, { title: album.name, subtitle: album.artists.map((a) => a.name).join(", "), accessories: [{ text: album.release_date }], actions: (0, jsx_runtime_1.jsx)(api_1.ActionPanel, { children: (0, jsx_runtime_1.jsx)(api_1.Action, { title: "Play Album", icon: api_1.Icon.Play, onAction: () => playContext(album, "album") }) }) }, album.id))) })) : null, result.playlists.length > 0 ? ((0, jsx_runtime_1.jsx)(api_1.List.Section, { title: "Playlists", children: result.playlists.map((playlist) => ((0, jsx_runtime_1.jsx)(api_1.List.Item, { title: playlist.name, subtitle: playlist.owner[0] ?? "", actions: (0, jsx_runtime_1.jsx)(api_1.ActionPanel, { children: (0, jsx_runtime_1.jsx)(api_1.Action, { title: "Play Playlist", icon: api_1.Icon.Play, onAction: () => playContext(playlist, "playlist") }) }) }, playlist.id))) })) : null] }));
}
