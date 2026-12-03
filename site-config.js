// このサイトで「いま開催中の大会」。トップページや viewer.html をそのまま開くと、この大会が表示される。
// ここに書くのは公開してよい値だけ（共有コードと Firebase の公開設定）。書き込み用の鍵は絶対に書かない。
// 別の大会に切り替えるときは code を書き換える（空にすると、従来どおりリンクで開く方式に戻る）。
window.CM_DEFAULT = {
  code: "xje94sqp",
  fb: {
    apiKey: "AIzaSyD7sQU3cOH0DudS-NqyXgLNaai4IMz5OIk",
    authDomain: "classmatch-2026.firebaseapp.com",
    databaseURL: "https://classmatch-2026-default-rtdb.firebaseio.com",
    projectId: "classmatch-2026",
  },
};
