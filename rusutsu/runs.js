// Run facts from the resort's trail map page (rusutsu.com/en/trail-map), checked December 2026.
// [mountain, English, Japanese, length m, average slope, max slope, level, flags]
// level: b beginner, i intermediate, a advanced, e expert. flags: u ungroomed, n night skiing.
const RUNS = [
["West","Family","ファミリー",650,10,12,"b",""],
["West","White Lover","ホワイトラバー",650,10,11,"b",""],
["West","Bambi","バンビ",650,18,21,"i","n"],
["West","Eva","エバー",650,14,21,"i","n"],
["West","Elite","エリート",600,16,26,"a",""],
["West","Natural","林間",750,16,26,"a","u"],
["West","Tiger","タイガー",300,22,29,"e","u"],
["West","Rainbow","レインボー",2000,8,13,"b","n"],
["West","Dynamic","ダイナミック",650,17,25,"a","n"],
["West","Sky","スカイ",500,15,27,"a","un"],
["West","Giant","ジャイアント",1200,13,26,"a",""],
["East","East Vivaldi","イーストビバルディ",2300,11,24,"i",""],
["East","Easy Trail","イージートレイル",750,7,8,"b",""],
["East","Fuboru","フーボル",1200,8,16,"b",""],
["East","East Tignes","イーストティーニュ",2500,11,19,"i",""],
["East","Super East","スーパーイースト",500,32,40,"e","u"],
["East","Across A","アクロスA",300,29,33,"a","u"],
["East","Across B","アクロスB",200,22,33,"a","u"],
["East","Joint","連絡",200,7,8,"b",""],
["Isola","Furikozawa","フリコ沢",2100,7,10,"b",""],
["Isola","Isola Grand","イゾラグラン",3500,12,20,"i",""],
["Isola","Isola A","イゾラA",1000,24,27,"e","u"],
["Isola","Isola B","イゾラB",800,22,25,"a","u"],
["Isola","Isola C","イゾラC",550,17,25,"i",""],
["Isola","Isola D","イゾラD",800,13,21,"i",""],
["Isola","Isola D Bypass","イゾラD迂回",380,12,14,"b",""],
["Isola","Isola Summit Bypass","イゾラ山頂迂回",350,6,10,"b",""],
["Isola","Isola Grand Bypass","イゾラグラン迂回",690,10,16,"b",""],
["Isola","Steamboat A","スティームボートA",2200,12,26,"i",""],
["Isola","Steamboat B","スティームボートB",2100,12,26,"i",""],
["Isola","Rusutsu No. 1","ルスツNo.1",380,22,35,"e","u"],
["Isola","Heavenly Canyon","ヘブンリーキャニオン",1850,13,29,"a","u"],
["Isola","Heavenly Spirit","ヘブンリースピリット",550,19,22,"a","u"],
["Isola","Heavenly View","ヘブンリービュー",2700,9,16,"i",""],
["Isola","Heavenly Ridge A","ヘブンリーリッジA",1250,14,30,"a",""],
["Isola","Heavenly Ridge B","ヘブンリーリッジB",1000,12,20,"i",""],
["Isola","Heavenly Trail","ヘブンリートレイル",350,15,18,"i",""]
].map(([mt,en,ja,len,avg,max,level,f],id)=>({id,mt,en,ja,len,avg,max,level,un:f.includes("u"),night:f.includes("n"),lines:[]}));

const LIFTS = [
["West Gondola","ウエストゴンドラ"],["West No.1 Quad","ウエスト第1クワッド"],["West No.2 Quad","ウエスト第2クワッド"],["West Tiger Pair","ウエストタイガーペア"],["Tower Pair","タワーペア"],
["East No.1 Gondola","イーストゴンドラ1号線"],["East No.2 Gondola","イーストゴンドラ2号線"],["East Quad","イーストクワッド"],["East No.1 Pair","イースト第1ペア"],["East No.2 Pair","イースト第2ペア"],
["Across No.1 Pair","アクロス第1ペア"],["Across No.2 Pair","アクロス第2ペア"],
["Isola Gondola","イゾラゴンドラ"],["Isola No.1 Quad","イゾラ第1クワッド"],["Isola No.2 Quad","イゾラ第2クワッド"],["Isola No.3 Quad","イゾラ第3クワッド"],["Isola No.4 Quad","イゾラ第4クワッド"],["Isola No.5 Pair","イゾラ第5ペア"]
].map(([en,ja])=>({en,ja}));
