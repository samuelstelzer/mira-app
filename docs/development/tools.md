# Project tools

Use mise from the repository root. Inspect [mise.toml](../../mise.toml) and other active configurations with `mise trust --show` before running project code. Stop if anything is unexpected. Running a project task can grant trust before the task body starts.

```sh
mise trust mise.toml
mise install
```

With mise 2026.11.14 in normal mode this grants trust to the directory, including neighbouring configurations. For per-file approval set `MISE_PARANOID=1` in the shell before the first command. Review changed files again before renewing trust. Never approve a whole tree.

Check the selected Node and pnpm versions with `mise exec -- node --version` and `mise exec -- pnpm --version`. Repeating installation reuses installed versions. Keep global defaults unchanged.
