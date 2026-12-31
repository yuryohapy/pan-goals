# きょうのパンを

毎日の目標をチェックすると、パンのキャラクターが焼けるWebアプリです。

- 目標や記録は、このリポジトリには入っていません。使う人の端末に保存されます。
- タイトルの文字の形は Mochiy Pop One(SIL Open Font License 1.1)をもとにしています。

## 2台でつなぐ

`config.js` にFirebase Realtime DatabaseのURLを入れると、2台のスマホに同じ画面が映ります。データベースのルールは次のとおりです。長い「つなぐ文字」を知っている端末だけが読み書きできます。

```json
{"rules":{"rooms":{"$k":{".read":"$k.length >= 32",".write":"$k.length >= 32"}}}}
```
