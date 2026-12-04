/// <reference types="@vicinae/api">

/*
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 */

type ExtensionPreferences = {
  /** spotify_player Binary - Path to the spotify_player CLI binary, or just its name if it is on PATH */
	"spotifyPlayerPath"?: string;
}

declare type Preferences = ExtensionPreferences

declare namespace Preferences {
  /** Command: Search Spotify */
	export type SearchTracks = Omit<ExtensionPreferences, never> & {
		
	}
}

declare namespace ToolPreferences {
  
}

declare namespace Arguments {
  /** Command: Search Spotify */
	export type SearchTracks = {
		
	}
}