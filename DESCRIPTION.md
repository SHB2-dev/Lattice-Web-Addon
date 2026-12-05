**Unofficial add-on.** Not made or endorsed by the authors of Lattice or AE2 Web Integration — please report problems on [GitHub](https://github.com/SHB2-dev/Lattice-Web-Addon/issues), not to them.

Requires **Applied Energistics 2**, **[AE2 Web Integration](https://github.com/kuba6000/AE2-Web-Integration) 2.0.x** and **[Lattice](https://www.curseforge.com/minecraft/mc-mods/lattice-for-ae2) 1.0.x** (Forge 1.20.1). Lattice is not on Modrinth — get it from CurseForge. / Lattice は CurseForge から入手してください。

## English

Shows Lattice's live crafting tree in the AE2 Web Integration browser UI, and adds a Japanese translation of that UI.

- A **Crafting tree** button appears on a CPU page. It opens a tree of the job that refreshes every second: the state of each step (crafting, scheduled, waiting for a machine, problem…), runs left, and machine progress.
- Click a step to see its machines, why they are stuck, and where they are.
- Requests use AE2 Web Integration's own login and permissions: you only see networks you are allowed to open.
- Adds **日本語 (Japanese)** to the web UI's language setting.
- Posts a clickable link to the web UI in chat when you join a world.
- Lets Lattice and AE2 Web Integration run together (without it, the game crashes when a crafting CPU loads).

**Setup:** put the jar in `mods` next to the required mods. The web theme is copied to `config/ae2webintegration/themes/lattice-web.zip` on start. Choose **Lattice Web** under *Web settings → Choose a theme*, or set `default_theme = 'server:lattice-web'` in `config/ae2webintegration/config.toml`. On a server it is only needed server-side.

## 日本語

Lattice のクラフトツリーを AE2 Web Integration のブラウザ画面で見られるようにする非公式アドオンです。Web画面の日本語訳も追加します。

- CPU画面の右下に「クラフトツリー」ボタンが出ます。工程ごとの状態（クラフト中・予定・順番待ち・問題あり など）、残り回数、機械の進み具合が1秒ごとに更新されます。
- 工程をクリックすると、担当している機械・止まっている理由・座標が見られます。
- AE2 Web Integration のログインと権限をそのまま使うので、見られるのは自分がアクセスできるネットワークだけです。
- Web設定の言語で「日本語」を選べます（ブラウザが日本語なら最初から日本語）。
- ワールドに入るとチャットにWeb画面のリンクが出ます。
- Lattice と AE2 Web Integration を一緒に入れたときのクラッシュ（クラフトCPU読み込み時）を防ぎます。

**使い方:** 前提MODと一緒に `mods` に入れて起動すると、テーマが自動で `config/ae2webintegration/themes/` に入ります。Web画面の「Web設定 → テーマを選ぶ」で「Lattice Web」を選ぶか、`config.toml` の `default_theme` を `server:lattice-web` にしてください。サーバーではサーバー側だけに入れれば動きます。

Lattice と AE2 Web Integration の作者には問い合わせないでください。不具合は [GitHub](https://github.com/SHB2-dev/Lattice-Web-Addon/issues) へ。

---
MIT License · Source: https://github.com/SHB2-dev/Lattice-Web-Addon · The tree layout is a port of Lattice's TreeModel (MIT, © aaronmahlke).
