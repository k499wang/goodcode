export const TOOL_DESCRIPTIONS: Record<string, string> = {
  read: `Reads a file from the local filesystem.

Usage:
- path is required and may be absolute or relative to the current working directory.
- offset and limit are optional byte offsets to read a slice of a file.
- Returns UTF-8 text. Binary files may be unreadable.
- This tool reads files only, not directories.`,
  write: `Writes a file to the local filesystem (overwrites if it exists).

Usage:
- path and content are required.
- Creates parent directories when needed.
- Prefer edit for modifying existing files; use write for new files or full rewrites.`,
  edit: `Performs an exact string replacement in a file.

Usage:
- path, old_string, and new_string are required.
- Replaces the first occurrence only.
- The edit fails if old_string is not found.
- Preserve exact whitespace and indentation.`,
  glob: `Finds files by glob pattern.

Usage:
- pattern is required (for example: **/*.ts).
- path is an optional base directory; defaults to the current working directory.
- Returns matching file paths relative to the base directory.`,
  grep: `Searches file contents for a pattern across the workspace.

Usage:
- pattern is required.
- path is an optional base directory; defaults to the current working directory.
- options.regex enables regular expression matching.
- options.caseSensitive controls case sensitivity (default: false).
- options.maxResults limits the number of matches (default: 200).
- Returns matches as "file:line: content".
- Ignores node_modules and .git.`,
  bash: `Executes a shell command.

Usage:
- command is required.
- timeout is optional (milliseconds). Default is 60000.
- cwd is optional; defaults to the current working directory.
- Use this for system commands (git, npm, etc). For file operations use read, write, edit, glob, or grep.
- Quote paths with spaces.
- If you need multiple independent commands, use multiple bash tool calls; for dependent commands, chain with &&.`,
  git_status: `Shows git status in porcelain v2 format for the current working directory.`,
  git_diff: `Shows git diff.

Usage:
- staged: include staged changes when true.
- file: optionally limit to a single path.`,
  git_commit: `Creates a git commit.

Usage:
- message is required.
- files: optional list of paths to stage before commit.
- amend: when true, amends the last commit.
- signoff: when true, adds Signed-off-by.`,
  web_search: `Searches the web via the configured search endpoint.

Usage:
- query is required.
- Requires CORETHINK_SEARCH_URL to be set.
- Returns the raw response from the search provider.
- When you use results in an answer, include sources if URLs are provided.`,
  web_fetch: `Fetches URL content over HTTP/HTTPS.

Usage:
- url is required.
- prompt is optional and currently not used for extraction.
- Returns raw response text (trimmed to 50k characters).`
}
