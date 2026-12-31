// Shared by the one-phone game and the room version.
// [level, category, English term, English meaning, Chinese term, Chinese meaning]
const CATS={sci:["Science","科學"],psy:["Psychology","心理學"],hist:["History","歷史"],math:["Maths","數學"],geo:["Geography","地理"],bio:["Biology","生物"],who:["A person","人物"],food:["Food","飲食"],med:["Medicine","醫學"],econ:["Economics","經濟"],art:["Film and art","影視藝術"],sport:["Sport","體育"],phil:["Philosophy","哲學"],lang:["Language","語言"],pol:["Politics","政治"],net:["Internet","網絡"]};
const CARDS=[
[1,"sci","Mpemba effect","Hot water can sometimes freeze faster than cold water. Named after Erasto Mpemba, a Tanzanian student who noticed it while making ice cream in the 1960s.","姆潘巴效應","熱水有時會比冷水更快結冰。以坦桑尼亞學生姆潘巴命名，他在1960年代做雪糕時發現這個現象。"],
[1,"sci","Leidenfrost effect","A water drop on a very hot pan floats on a layer of its own steam, so it skates around instead of boiling away at once.","萊頓弗羅斯特效應","水滴落在極熱的鍋上，會浮在自己的蒸氣上滑動，而不會立即蒸發。"],
[2,"sci","Kessler syndrome","Space junk collides and makes more junk, which causes more collisions, until some orbits become unusable. Proposed by a NASA scientist in 1978.","凱斯勒現象","太空垃圾互相碰撞，產生更多碎片和碰撞，最終令某些軌道無法使用。由NASA科學家於1978年提出。"],
[2,"sci","Kármán line","The commonly used boundary between the atmosphere and space, 100 km above sea level.","卡門線","一般公認的大氣層與太空分界線，位於海拔100公里。"],
[2,"sci","Lichtenberg figure","A branching, fern-like pattern left by an electrical discharge. It can appear on the skin of people struck by lightning.","利希滕貝格圖","放電後留下的樹枝狀花紋，有時會出現在被雷擊中的人的皮膚上。"],
[2,"sci","Wow! signal","A strong radio signal from space picked up in Ohio in 1977. An astronomer wrote 'Wow!' beside it on the printout. It has never been detected again.","Wow!訊號","1977年美國俄亥俄州收到的強烈太空無線電訊號。天文學家在紀錄紙旁寫下「Wow!」，之後再沒有出現過。"],
[3,"sci","Coandă effect","A jet of fluid tends to cling to a curved surface next to it. You can see it when water bends around the back of a spoon.","康達效應","流體會傾向貼着旁邊的彎曲表面流動，例如水流會沿着匙羹背面轉彎。"],
[3,"sci","Dzhanibekov effect","A spinning object suddenly flips over again and again in mid-air. A Soviet cosmonaut noticed it in 1985 with a wing nut in zero gravity.","賈尼別科夫效應","旋轉中的物件會在空中反覆突然翻轉。1985年一名蘇聯太空人在失重環境下從一顆蝶形螺帽發現。"],
[1,"psy","Dunbar's number","The idea that one person can keep up only about 150 stable relationships. Proposed by the anthropologist Robin Dunbar.","鄧巴數","指一個人最多只能維持約150段穩定人際關係，由人類學家鄧巴提出。"],
[1,"psy","Pareidolia","Seeing faces or other familiar shapes in random things, like a face in a plug socket or a cloud.","空想性錯視","在隨機事物中看見熟悉的圖像，例如覺得插座或雲朵像人臉。"],
[3,"psy","Baader–Meinhof phenomenon","Once you learn about something, you seem to see it everywhere. Named after a German militant group that a newspaper reader kept coming across.","巴德爾－邁因霍夫現象","剛認識某件事後，便覺得它隨處可見。名稱來自一個德國武裝組織，因為有報紙讀者不斷碰到它的名字。"],
[3,"psy","Zeigarnik effect","People remember unfinished tasks better than finished ones. It was inspired by waiters who remembered only unpaid orders.","蔡加尼克效應","人對未完成的事記得比已完成的更清楚。靈感來自只記得未結帳單的侍應。"],
[3,"psy","Ringelmann effect","People put in less effort as their group gets bigger. A French engineer found it by measuring people pulling on a rope.","林格曼效應","團隊人數越多，每人付出的力就越少。由一名法國工程師在拉繩實驗中發現。"],
[2,"hist","Great Emu War","In 1932 Australia sent soldiers with machine guns to stop emus from wrecking crops. The emus largely got away.","鴯鶓戰爭","1932年澳洲派士兵帶機關槍對付破壞農作物的鴯鶓，結果大部分鴯鶓都逃脫了。"],
[1,"hist","Tunguska event","A huge blast over Siberia in 1908 that flattened about 2,000 square km of forest. The likely cause was a space rock exploding in the air.","通古斯事件","1908年西伯利亞上空的巨大爆炸，夷平約2,000平方公里森林，很可能是太空岩石在空中爆炸造成。"],
[1,"hist","Voynich manuscript","A 15th-century illustrated book in an unknown script that nobody has convincingly decoded. It is kept at Yale University.","伏尼契手稿","一本15世紀的插圖書，用未知文字寫成，至今無人能確實破解，現藏於耶魯大學。"],
[1,"hist","War of Jenkins' Ear","A war between Britain and Spain that began in 1739. It is named after a captain who said Spanish coastguards cut off his ear.","詹金斯的耳朵戰爭","1739年爆發的英國與西班牙戰爭，以一名聲稱被西班牙海岸警衛割掉耳朵的船長命名。"],
[2,"hist","Antikythera mechanism","An ancient Greek device with bronze gears that predicted eclipses and the positions of the Sun and Moon. Found in a shipwreck in 1901.","安提基特拉機械","古希臘的青銅齒輪裝置，可預測日月位置和日月食，1901年在沉船中發現。"],
[1,"hist","Potemkin village","A fake front that makes things look better than they are. It comes from the story of sham villages built to impress Catherine the Great.","波坦金村","用來粉飾太平的假象。源自有人搭建假村莊，討好俄國女皇葉卡捷琳娜二世的故事。"],
[2,"hist","Cargo cult","Movements on Pacific islands around the Second World War. Some followers built mock airstrips, hoping planes full of goods would come.","貨物崇拜","二戰前後太平洋島嶼上的信仰運動，有信眾搭建假機場跑道，希望載滿物資的飛機會來。"],
[2,"hist","Mary Celeste","A ship found drifting in the Atlantic in 1872 with its cargo mostly intact and nobody on board. The crew was never found.","瑪麗·賽勒斯特號","1872年在大西洋漂流時被發現的船，貨物大致完好，但船上空無一人，船員從此下落不明。"],
[2,"math","Banach–Tarski paradox","A proof that a solid ball can be split into a few pieces and rebuilt into two balls, each the same size as the first. It works only in theory.","巴拿赫－塔斯基悖論","數學上證明可以把一個實心球分成幾份，再拼成兩個與原來一樣大的球，只在理論上成立。"],
[3,"math","Kaprekar's constant","The number 6174. Take a four-digit number with at least two different digits, sort the digits high to low and low to high, subtract and repeat. You always reach 6174.","卡布列克常數","即6174。任取一個數字不全相同的四位數，把數字由大至小和由小至大排列後相減，重複下去必定得到6174。"],
[3,"math","Gömböc","A solid shape with only one stable resting position, so it always rolls back upright. Two Hungarians built the first one in 2006.","岡布茨","只有一個穩定平衡點的立體，無論怎樣放都會自己轉回原位。2006年由兩名匈牙利人製成。"],
[2,"geo","Point Nemo","The spot in the ocean furthest from any land, in the South Pacific. Space agencies crash old spacecraft near it.","尼莫點","海洋中離陸地最遠的一點，位於南太平洋。太空機構會讓退役太空船墜落在附近。"],
[3,"geo","Bir Tawil","A patch of desert between Egypt and Sudan that neither country claims, because claiming it would weaken their claim to better land nearby.","比爾泰維勒","埃及與蘇丹之間的一片沙漠，兩國都不肯認領，因為認領會削弱他們對附近更好土地的主權主張。"],
[1,"bio","Schmidt sting pain index","A scale that ranks how much insect stings hurt. The scientist who made it was stung by many of the insects himself.","施密特刺痛指數","為昆蟲螫刺的疼痛程度評級的指數，制定它的科學家親身被多種昆蟲螫過。"],
[2,"bio","Hallucigenia","A tiny spiny sea creature from about 500 million years ago. Scientists first drew it upside down, thinking its spines were legs.","怪誕蟲","約5億年前身上有刺的細小海洋生物。科學家最初把牠上下倒轉，誤以為背刺是腳。"],
[3,"who","Tarrare","An 18th-century Frenchman famous for his endless hunger. He ate huge meals as a street act, and later served in the army.","塔拉爾","18世紀的法國人，以永遠吃不飽聞名，曾在街頭表演大食，後來當過兵。"],
[2,"who","Phineas Gage","An American railway foreman. In 1848 an iron rod shot through his skull and he survived, but friends said his personality changed.","菲尼亞斯·蓋吉","美國鐵路工頭，1848年被鐵棒貫穿頭顱仍然生還，但朋友說他性情大變。"],
[2,"who","Emperor Norton","A San Francisco man who declared himself Emperor of the United States in 1859. Some local businesses even accepted his homemade banknotes.","諾頓一世","1859年自封為美國皇帝的三藩市居民，當地有些商店甚至接受他自製的鈔票。"],
[2,"food","Casu martzu","A sheep's cheese from Sardinia that contains live maggots. The maggots break down the fat and make it very soft.","卡蘇馬蘇","意大利薩丁島的羊奶芝士，內有活蛆。蛆蟲會分解脂肪，令芝士變得非常軟。"],
[3,"food","Hákarl","Icelandic shark meat that is fermented and then hung to dry for months. It smells strongly of ammonia.","哈卡爾","冰島的發酵鯊魚肉，發酵後再風乾數個月，有強烈的阿摩尼亞氣味。"],
[2,"med","Stendhal syndrome","Dizziness, a racing heart or even fainting after seeing great art. It is linked to visitors to Florence and named after a French writer.","司湯達症候群","看到偉大藝術品後出現頭暈、心跳加速甚至暈倒，常與佛羅倫斯遊客相關，以法國作家命名。"],
[3,"med","Capgras delusion","The belief that someone close to you has been replaced by an identical impostor. Named after a French psychiatrist.","卡普格拉妄想症","患者相信身邊親近的人被長得一模一樣的冒充者取代，以法國精神科醫生命名。"],
[2,"econ","Veblen good","A product that people want more when its price goes up, such as some luxury bags and watches.","韋伯倫商品","價格越高反而越多人想買的商品，例如某些名牌手袋和手錶。"],
[2,"econ","Cobra effect","When a reward makes the problem worse. In the story, a bounty on cobras in colonial Delhi led people to breed them.","眼鏡蛇效應","獎勵措施反而令問題惡化。傳說殖民時期的德里懸賞捕殺眼鏡蛇，結果有人養蛇領賞。"],
[2,"econ","Goodhart's law","When a measure becomes a target, it stops being a good measure. Named after a British economist.","古德哈特定律","當一個指標變成目標，它就不再是好指標，以英國經濟學家命名。"],
[1,"econ","Peter principle","People get promoted for doing well until they reach a job they are bad at, and then they stay there.","彼得原理","員工因表現好而不斷晉升，直到升上自己不能勝任的職位，然後一直留在那裏。"],
[1,"art","Chekhov's gun","The rule that every detail in a story must matter. If a gun hangs on the wall in act one, it should go off later.","契訶夫之槍","故事中每個細節都要有作用的原則：第一幕牆上掛着的槍，之後就應該要開火。"],
[2,"art","MacGuffin","An object that drives a film's plot though what it is hardly matters, like a mystery briefcase. Alfred Hitchcock made the term famous.","麥高芬","推動電影劇情但本身並不重要的東西，例如神秘手提箱，因希治閣而廣為人知。"],
[2,"art","Droste effect","A picture that contains a smaller copy of itself, again and again. Named after a Dutch cocoa tin.","德羅斯特效應","圖片中包含縮小了的自己，不斷重複下去，以荷蘭可可粉罐命名。"],
[1,"art","Wilhelm scream","A stock scream recorded in the 1950s and reused in hundreds of films, including Star Wars.","威廉尖叫","1950年代錄製的尖叫聲效，被數百部電影重用，包括《星球大戰》。"],
[2,"sport","Fosbury Flop","Going over the high jump bar backwards and head first. An American won Olympic gold with it in 1968, and now nearly everyone does it.","福斯貝里式","跳高時背向橫桿、頭先過桿的技術。1968年一名美國選手以此奪得奧運金牌，如今幾乎人人採用。"],
[2,"phil","Buridan's ass","A donkey stands exactly between two identical piles of hay and cannot choose, so it never eats. It is a puzzle about free will.","布里丹之驢","一頭驢站在兩堆一模一樣的乾草正中間，無法選擇，結果一直沒有吃。這是關於自由意志的難題。"],
[2,"lang","Tsundoku","A Japanese word for buying books and letting them pile up unread.","積讀","來自日文，指買了書卻不讀，任由它們堆積。"],
[3,"lang","Sator Square","Five Latin words in a square that reads the same in four directions. Examples were found in the ruins of Pompeii.","薩托爾方陣","由五個拉丁文單字組成的方陣，從四個方向讀都一樣，在龐貝遺址也有發現。"],
[1,"lang","Nüshu","A script from Jiangyong in Hunan, China, that was used almost only by women. They wrote it in letters, songs and embroidery.","女書","源自湖南江永、幾乎只有女性使用的文字，用於書信、歌謠和刺繡。"],
[2,"pol","Overton window","The range of ideas the public finds acceptable at a given time. Politicians usually stay inside it, and it can shift.","奧弗頓之窗","某段時間內大眾可接受的政策範圍，政客通常不會超出它，而這個範圍可以移動。"],
[1,"net","Streisand effect","Trying to hide something makes more people see it. Named after a singer who sued over a photo of her house.","史翠珊效應","越想隱藏某件事，反而越多人知道。以一名因豪宅照片提告的歌手命名。"],
[3,"net","Bielefeld conspiracy","A running joke in Germany that the city of Bielefeld does not exist. It began online in the 1990s, and the city later offered 1 million euros for proof.","比勒費爾德陰謀論","德國的網絡笑話，聲稱比勒費爾德這個城市並不存在。始於1990年代，市政府後來更懸賞100萬歐元徵求證據。"]
];
const pickOne=a=>a[Math.floor(Math.random()*a.length)];
const mix=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
// langs: ["en"], ["zh"] or both, which prints both on one card
function builtIn(langs){
  const e=langs.includes("en"),z=langs.includes("zh"),two=(a,b)=>[z&&b,e&&a].filter(Boolean).join("\n");
  return e||z?CARDS.map(([l,c,et,em,zt,zm])=>({id:et,l,cat:catName(CATS[c],langs),t:two(et,zt),m:two(em,zm)})):[];
}
const catName=(c,langs)=>[langs.includes("zh")&&c[1],(langs.includes("en")||!langs.includes("zh"))&&c[0]].filter(Boolean).join(" ");
// Level 1 names the category, level 2 gives three with one true, level 3 gives nothing
function hints(card,langs){
  if(card.l>2)return [];if(card.l===1)return [card.cat];
  const other=mix(Object.values(CATS).map(c=>catName(c,langs)).filter(c=>c!==card.cat)).slice(0,2);
  return mix([card.cat,...other]);
}
const hintLine=r=>`Difficulty ${r.l}, worth ${r.l} point${r.l>1?"s":""}. `+(!r.hints.length?"No hint.":r.hints.length===1?`Hint: ${r.hints[0]}`:`Only one hint is true: ${r.hints.join(", ")}`);
// add(id, points) is called for every change
function settle(r,add){
  if(r.pick===r.truth){add(r.thinker,r.l);add(r.truth,r.l)}else add(r.pick,r.l);
  if(r.call!=null){if(r.call===r.truth)add(r.thinker,-3);else{add(r.thinker,1);add(r.call,-1)}}
}
