# Lattice Web Addon (Unofficial)

Minecraft Forge 1.20.1 · Requires **AE2**, **AE2 Web Integration 2.0.x** and **Lattice 1.0.x**

## 日本語

[Lattice](https://www.curseforge.com/minecraft/mc-mods/lattice-for-ae2) のクラフトツリーを
[AE2 Web Integration](https://github.com/kuba6000/AE2-Web-Integration) のブラウザ画面で見られるようにする非公式アドオンです。
あわせて、Web画面の日本語訳を追加します。

- CPU画面の右下に「クラフトツリー」ボタンが出ます。押すと、工程ごとの状態（クラフト中・予定・順番待ち・問題あり など）、
  残り回数、機械の稼働状況と進み具合が1秒ごとに更新されるツリーで表示されます。
- 工程をクリックすると、担当している機械・止まっている理由・座標が見られます。
- Web設定の言語で「日本語」を選べます（ブラウザが日本語なら最初から日本語）。
- データはAE2 Web Integrationのログインと権限をそのまま使います。見られるのは、自分がアクセスできるネットワークだけです。

### 使い方

1. 3つの前提MODと一緒に `mods` フォルダーに入れて起動します。テーマは自動で `config/ae2webintegration/themes/lattice-web.zip` に入ります。
2. Web画面の **Web設定 → テーマを選ぶ** で「Lattice Web」を選びます。
   サーバー全体の既定にする場合は `config/ae2webintegration/config.toml` の `default_theme` を `server:lattice-web` にします。
3. サーバーでは、サーバー側にだけ入れれば動きます（クライアント側は不要ですが、入れても問題ありません）。

非公式のMODです。Lattice と AE2 Web Integration の作者には問い合わせないでください。不具合は https://github.com/SHB2-dev/Lattice-Web-Addon/issues へ。

## English

An unofficial add-on that shows [Lattice](https://www.curseforge.com/minecraft/mc-mods/lattice-for-ae2)'s live
crafting tree in the [AE2 Web Integration](https://github.com/kuba6000/AE2-Web-Integration) browser UI, and adds
a Japanese translation of that UI.

- A **Crafting tree** button appears on a CPU page. It opens a tree of the job that refreshes every second: the
  state of each step (crafting, scheduled, waiting for a machine, problem…), runs left, machines and their progress.
- Click a step to see its machines, why they are stuck and where they are.
- Requests use AE2 Web Integration's own login and permissions: you only see networks you can open.

Install it next to the three required mods. The theme is copied to `config/ae2webintegration/themes/` on start;
pick **Lattice Web** under **Web settings → Choose a theme**, or set `default_theme = 'server:lattice-web'`.
On a server it is only needed server-side.

This is not an official Lattice or AE2 Web Integration project; please report problems at https://github.com/SHB2-dev/Lattice-Web-Addon/issues, not to their authors.

## Building

Put the target jars in `libs/` (`ae2webintegration-2.0.0-forge-1.20.1.jar`, `ae2lattice-1.20.1-1.0.0.jar`) and run
`gradlew build` with JDK 17. The jar is in `build/libs/`.

## License

MIT. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).
