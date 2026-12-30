# Translating Mochi Hollow

The game speaks 26 languages. English is written in the code; every other language is one file in `src/i18n/` (25 files). The owner's list had 27: on 2026-12-23 they left Traditional Chinese out.
The method is the owner's (`TRANSLATING_A_GAME.md`, the one used for Cyber Operative).

## How a line gets translated

1. In the code a player-facing line stays English inside `tr('…')`, or `` tr`… ${x} …` `` when it holds a value. Names are not wrapped (see below).
2. `I18N_WRITE=1 node --test tests/i18n.test.ts` scans the source and writes `i18n/en.properties`. Never edit that file by hand.
   A line's key is `t_` + the CRC-32 of its English text, so a changed English line is a new line and loses its translations.
3. `src/i18n/<tag>.properties` holds the same keys for one language. A missing line shows English.
4. `tests/i18n.test.ts` fails on a missing line, a lost `{0}`, a lost sign (`◆ 🔒 ✓ ★ ‹ › ♪`, a line break), a space lost at an end, and on a line the game no longer has.

## The bench: `node tools/i18n/work.ts …`

| Command | What it does |
|---|---|
| `todo [tag]` | which line numbers a language still lacks |
| `print 131 217` | the English lines as `number|text` |
| `find "Hatch"` | the numbers of the lines that hold a text |
| `row 1306 1624` | how those lines read in every language so far |
| `files` | which numbers come from which source file |
| `take file.txt` | reads `### de` blocks of `number|translation`, checks them, writes the language files |

The numbers live in `i18n/.work/index.json` (not in git). `take` copies the spaces at the ends from the English line, gives French its no-break space before `! ? : ;`, and keeps a number written with spaces (2 500) in one piece.

## Rules

- **Names stay English, also inside a translated sentence:** Mochi, Mochipedia, Mochi Hollow, every Mochi's name, the rarities (Common … Glitched Encrypted, Star), the families (Angel, Fairy, Elemental), towns, lands and characters, buildings (Berry Patch, Flower Bed …), the machines (Mochi Mart, Mochi Capsules, Mochi Push, Bunny Claw), dishes, ingredients as the pantry lists them, decorations, Starter Pack and Supporter Pack. Made-up things in running text stay English too (Glowcaps, Starberries, Moonmelons).
- **Common words are translated:** Hatchery, Egg Merchant, Food Cart, Decoration shop, Card Display, Concert Stage, Goals, Awards, Bag, Shop, Menu, Settings, Decorate, Adventure, Friends, coins, Crystals, Hearts, egg, pack, and the second word of "Mochi Towns" and "Mochi Cards".
- Informal "you" (du, tu, ты). Spanish without vosotros forms (Latin American Spanish is derived from it). Portuguese is Brazilian. No gendered past forms for the player.
- Keep `{0}`, line breaks, signs and UPPERCASE. Keep it short: German, Finnish and Russian run a third longer than English.
- The two lines of an a/an pair ("a {0} egg" / "an {0} egg") get the same translation. A line with a count comes twice, for one and for many.
- Numbers follow the language (2.500, 2 500, 2,500); the short forms the game prints itself stay (1K, 1M, 1e15).
- One word for one thing, in every line. Before translating a button's name inside a sentence, look the button up with `find` and `row`.
  Decided so far: **Hatch** (button) de Schlüpfen, fr Éclore, es Eclosionar, it Schiudi, pt Chocar, nl Uitbroeden, sv Kläck, da Udklæk, nb Klekk, fi Haudo, pl Wykluj, cs Vylíhnout, ru Вылупить, uk Вилупити, bg Излюпи, tr Çatlat, id Tetaskan, vi Ấp nở, th ฟัก, hi सेओ, ar فقّس, ja かえす, ko 부화, zh 孵化.
  **Drop** (claw and pusher button) de Loslassen, fr Lâcher, es Soltar, it Lascia, pt Soltar, nl Laat los, sv Släpp, da Slip, nb Slipp, fi Pudota, pl Upuść, cs Pustit, ru Сбросить, uk Скинути, bg Пусни, tr Bırak, id Jatuhkan, vi Thả, th ปล่อย, hi गिराओ, ar أسقِط, ja おとす, ko 떨어뜨리기, zh 投下.
  **town** de Stadt, fr ville, es pueblo, it città, pt cidade, nl stad, sv stad, da by, nb by, fi kaupunki, pl miasteczko, cs městečko, ru городок, uk містечко, bg град, tr kasaba, id kota, vi thị trấn, th เมือง, hi कस्बा, ar بلدة, ja タウン, ko 마을, zh 小镇.
  **job** (what a Mochi does for coins) de Arbeit, fr tâche, es tarea, it lavoro, pt tarefa, nl klusje, sv jobb, da opgave, nb jobb, fi työ, pl praca, cs práce, ru работа, uk робота, bg задача, tr iş, id pekerjaan, vi công việc, th งาน, hi काम, ar عمل, ja 仕事, ko 일, zh 工作.
  **upgrade** de Ausbau/ausbauen, fr amélioration, es mejora, it potenziamento, pt melhoria, nl upgrade, sv uppgradering, da opgradering, nb oppgradering, fi päivitys, pl ulepszenie, cs vylepšení, ru улучшение, uk покращення, bg подобрение, tr yükseltme, id peningkatan, vi nâng cấp, th อัปเกรด, hi अपग्रेड, ar ترقية, ja 強化, ko 업그레이드, zh 升级.
  **card pack** de Kartenpack, fr paquet de cartes, es sobre de cartas, it bustina di carte, pt pacote de cartas, nl pakje kaarten, sv kortpaket, da kortpakke, nb kortpakke, fi korttipakkaus, pl paczka kart, cs balíček karet, ru набор карт, uk набір карток, bg пакет карти, tr kart paketi, id paket kartu, vi gói thẻ, th ซองการ์ด, hi कार्ड पैक, ar حزمة بطاقات, ja カードパック, ko 카드 팩, zh 卡包.
  **binder** (the card book) de Album, fr classeur, es álbum, it raccoglitore, pt fichário, nl album, sv pärm, da mappe, nb perm, fi kansio, pl klaser, cs album, ru альбом, uk альбом, bg албум, tr albüm, id album, vi album, th แฟ้ม, hi बाइंडर, ar ألبوم, ja バインダー, ko 바인더, zh 卡册.

## Order of work and what is derived

- The interface first (everything but `data/lands.ts` and `data/isle.ts`), the Adventure stories last.
- Written by hand: de fr es it pt nl sv da · nb fi pl cs ru uk bg tr · id vi th hi ar ja ko zh-CN.
- Made by a tool, never edited by hand: `es-419` from `es`. Run `node tools/i18n/derive.ts` after every change to `es.properties` (the tests fail until then); `derive.ts show` prints the lines that differ. The word list is `tools/i18n/es419.ts`: phrases first (where a word's gender changes, such as la caseta → el puesto), then single words (ratón → mouse, móvil → celular, melocotón → durazno, tarta → pastel, gafas → lentes, setas → hongos and so on). Spain's past tense ("has encontrado") stays: an honest limit.
- Traditional Chinese (`zh-TW`) is not in the game (owner, 2026-12-23). To add it: put its line back into `LANGUAGES` in `src/core/i18n.ts` (the comment there says how) and write `src/i18n/zh-TW.properties`. It needs a word table and a look at every line: Windows' own Simplified-to-Traditional table alone is not good enough (tested 2026-12-23).

## Honest limits

The translations are machine-written and no native speaker has read them. Arabic is drawn right to left line by line, but the screens are not mirrored. Thai, Hindi, Arabic, Chinese, Japanese and Korean use the device's own fonts.

## Names of buttons and places, as the help cards quote them

Keep these exactly: the help cards (`data/tips.ts`) name the buttons in quotes, so a button and its card must read the same.
Order in every row: Menu · Shop · Settings · Goals · Decorate · Eggs (button) · Machines (button) · Adventure · Pause · Prev / Next · Mochi on map · Duplicate Mochis · Send Mochi on a journey · Rearrange buttons on screen · Button Labels · Crystal Shop · food cart · bag · card book · card display · signpost · visitor · Hearts · journey · Mochi fruit · awards / rewards

- de: Menü · Shop · Einstellungen · Ziele · Dekorieren · Eier · Automaten · Abenteuer (Abenteuermodus) · Pause · Zurück / Weiter · Mochi auf der Karte · Doppelte Mochi · Mochi auf Reise schicken · Knöpfe auf dem Bildschirm anordnen · Knopfbeschriftung · Kristall-Shop · Imbisswagen · Tasche · Kartenalbum · Kartenvitrine · Wegweiser · Besucher · Herzen · Reise · Mochi-Frucht · Auszeichnungen / Belohnungen
- fr: Menu · Boutique · Paramètres · Objectifs · Décorer · Œufs · Machines · Aventure (mode Aventure) · Pause · Préc. / Suiv. · Mochi sur la carte · Mochi en double · Envoyer des Mochi en voyage · Réorganiser les boutons à l'écran · Texte des boutons · Boutique de Cristaux · chariot gourmand · sac · classeur de cartes · vitrine de cartes · panneau · visiteur · Cœurs · voyage · fruit Mochi · trophées / récompenses
- es: Menú · Tienda · Ajustes · Objetivos · Decorar · Huevos · Máquinas · Aventura (modo Aventura) · Pausa · Ant. / Sig. · Mochi en el mapa · Mochi repetidos · Enviar Mochi de viaje · Recolocar los botones en pantalla · Texto de los botones · Tienda de Cristales · carrito de comida · bolsa · álbum de cartas · expositor de cartas · poste indicador · visitante · Corazones · viaje · fruta Mochi · premios / recompensas
- it: Menu · Negozio · Impostazioni · Obiettivi · Decora · Uova · Macchine · Avventura (modalità Avventura) · Pausa · Prec. / Succ. · Mochi sulla mappa · Mochi doppi · Manda i Mochi in viaggio · Riordina i pulsanti sullo schermo · Etichette dei pulsanti · Negozio dei Cristalli · carretto del cibo · borsa · raccoglitore di carte · espositore di carte · cartello · visitatore · Cuori · viaggio · frutto Mochi · premi / ricompense
- pt: Menu · Loja · Configurações · Metas · Decorar · Ovos · Máquinas · Aventura (modo Aventura) · Pausa · Ant. / Próx. · Mochi no mapa · Mochi repetidos · Enviar Mochi em jornada · Reorganizar os botões na tela · Texto dos botões · Loja de Cristais · carrinho de comida · bolsa · álbum de cartas · expositor de cartas · placa · visitante · Corações · jornada · fruta Mochi · prêmios / recompensas
- nl: Menu · Winkel · Instellingen · Doelen · Decoreren · Eieren · Automaten · Avontuur (Avontuurmodus) · Pauze · Vorige / Volgende · Mochi op de kaart · Dubbele Mochi · Mochi op reis sturen · Knoppen op het scherm verplaatsen · Knoplabels · Kristallenwinkel · eetkraam · tas · kaartenboek · kaartenvitrine · wegwijzer · bezoeker · Harten · reis · Mochi-fruit · prijzen / beloningen
- sv: Meny · Butik · Inställningar · Mål · Dekorera · Ägg · Maskiner · Äventyr (Äventyrsläget) · Paus · Föreg. / Nästa · Mochi på kartan · Dubbletter av Mochi · Skicka Mochi på resa · Flytta knapparna på skärmen · Knapptext · Kristallbutiken · matvagn · väska · kortpärm · kortmonter · vägvisare · besökare · Hjärtan · resa · Mochi-frukt · utmärkelser / belöningar
- da: Menu · Butik · Indstillinger · Mål · Dekorér · Æg · Maskiner · Eventyr (Eventyrtilstand) · Pause · Forrige / Næste · Mochi på kortet · Dubletter af Mochi · Send Mochi på rejse · Flyt knapperne på skærmen · Knaptekst · Krystalbutikken · madvogn · taske · kortmappe · kortmontre · vejviser · besøgende · Hjerter · rejse · Mochi-frugt · priser / belønninger

A batch for `take` that is longer than about 30,000 characters does not fit a shell command on Windows: write it with the editor's file tool (four languages a file for long lines) and run `take` on the file.
- nb: Meny · Butikk · Innstillinger · Mål · Dekorer · Egg · Maskiner · Eventyr (Eventyrmodus) · Pause · Forrige / Neste · Mochi på kartet · Duplikater av Mochi · Send Mochi på reise · Flytt knappene på skjermen · Knappetekst · Krystallbutikken · matvogn · veske · kortperm · kortmonter · veiviser · besøkende · Hjerter · reise · Mochi-frukt · utmerkelser / belønninger
- fi: Valikko · Kauppa · Asetukset · Tavoitteet · Koristele · Munat · Koneet · Seikkailu (Seikkailutila) · Tauko · Edell. / Seur. · Mochit kartalla · Tupla-Mochit · Lähetä Mocheja matkalle · Järjestä painikkeet näytöllä · Painikkeiden tekstit · Kristallikauppa · ruokakärry · laukku · korttikansio · korttivitriini · tienviitta · vierailija · Sydämet · matka · Mochi-hedelmä · palkinnot / palkkiot
- pl: Menu · Sklep · Ustawienia · Cele · Dekoruj · Jajka · Automaty · Przygoda (tryb Przygody) · Pauza · Poprz. / Nast. · Mochi na mapie · Zdublowane Mochi · Wyślij Mochi w podróż · Przestaw przyciski na ekranie · Podpisy przycisków · Sklep z Kryształami · wózek z jedzeniem · torba · klaser · gablota na karty · drogowskaz · gość · Serca · podróż · owoc Mochi · wyróżnienia / nagrody
- cs: Menu · Obchod · Nastavení · Cíle · Zdobit · Vejce · Automaty · Dobrodružství (režim Dobrodružství) · Pauza · Předchozí / Další · Mochi na mapě · Duplicitní Mochi · Poslat Mochi na cestu · Přeskládat tlačítka na obrazovce · Popisky tlačítek · Obchod s Krystaly · vozík s jídlem · taška · album karet · vitrína na karty · rozcestník · návštěvník · Srdce · cesta · ovoce Mochi · ocenění / odměny
- ru: Меню · Магазин · Настройки · Цели · Украсить · Яйца · Автоматы · Приключение (режим приключений) · Пауза · Назад / Далее · Mochi на карте · Дубликаты Mochi · Отправить Mochi в путешествие · Переставить кнопки на экране · Подписи кнопок · Магазин Кристаллов · тележка с едой · сумка · альбом карт · витрина карт · указатель · гость · Сердца · путешествие · фрукт Mochi · награды / призы
- uk: Меню · Крамниця · Налаштування · Цілі · Прикрасити · Яйця · Автомати · Пригода (режим пригод) · Пауза · Назад / Далі · Mochi на мапі · Дублікати Mochi · Відправити Mochi в подорож · Переставити кнопки на екрані · Підписи кнопок · Крамниця Кристалів · візок з їжею · сумка · альбом карток · вітрина карток · вказівник · гість · Серця · подорож · фрукт Mochi · нагороди / призи
- bg: Меню · Магазин · Настройки · Цели · Украси · Яйца · Автомати · Приключение (режим Приключение) · Пауза · Назад / Напред · Mochi на картата · Дубликати Mochi · Изпрати Mochi на пътешествие · Пренареди бутоните на екрана · Надписи на бутоните · Магазин за Кристали · количка за храна · чанта · албум с карти · витрина за карти · пътепоказател · посетител · Сърца · пътешествие · плод Mochi · отличия / награди
- tr: Menü · Mağaza · Ayarlar · Hedefler · Süsle · Yumurtalar · Makineler · Macera (Macera Modu) · Duraklat · Önceki / Sonraki · Haritadaki Mochi · Çift Mochi'ler · Mochi'leri yolculuğa gönder · Düğmeleri ekranda yeniden diz · Düğme yazıları · Kristal Mağazası · yemek arabası · çanta · kart albümü · kart vitrini · yön tabelası · ziyaretçi · Kalpler · yolculuk · Mochi meyvesi · başarılar / ödüller
- id: Menu · Toko · Pengaturan · Tujuan · Hias · Telur · Mesin · Petualangan (Mode Petualangan) · Jeda · Sebelumnya / Berikutnya · Mochi di peta · Mochi Duplikat · Kirim Mochi dalam perjalanan · Atur ulang tombol di layar · Label tombol · Toko Kristal · gerobak makanan · tas · album kartu · etalase kartu · papan penunjuk · tamu · Hati · perjalanan · buah Mochi · penghargaan / hadiah
- vi: Menu · Cửa hàng · Cài đặt · Mục tiêu · Trang trí · Trứng · Máy · Phiêu lưu (Chế độ Phiêu lưu) · Tạm dừng · Trước / Sau · Mochi trên bản đồ · Mochi trùng lặp · Cho Mochi đi xa · Sắp xếp lại các nút trên màn hình · Chữ trên nút · Cửa hàng Pha lê · xe đồ ăn · túi · album thẻ · tủ trưng bày thẻ · biển chỉ đường · khách · Trái tim · chuyến đi xa · quả Mochi · giải thưởng / phần thưởng
- th: เมนู · ร้านค้า · ตั้งค่า · เป้าหมาย · ตกแต่ง · ไข่ · เครื่องเล่น · ผจญภัย (โหมดผจญภัย) · หยุดชั่วคราว · ก่อนหน้า / ถัดไป · Mochi บนแผนที่ · Mochi ตัวซ้ำ · ส่ง Mochi ออกเดินทาง · จัดปุ่มบนหน้าจอใหม่ · ข้อความบนปุ่ม · ร้านคริสตัล · รถเข็นอาหาร · กระเป๋า · แฟ้มการ์ด · ตู้โชว์การ์ด · ป้ายบอกทาง · แขก · หัวใจ · การเดินทาง · ผลไม้ Mochi · รางวัลความสำเร็จ / ของรางวัล
- hi: मेनू · दुकान · सेटिंग्स · लक्ष्य · सजाओ · अंडे · मशीनें · एडवेंचर (एडवेंचर मोड) · पॉज़ · पिछला / अगला · नक्शे पर Mochi · डुप्लिकेट Mochi · Mochi को यात्रा पर भेजो · स्क्रीन पर बटन फिर से लगाओ · बटन के नाम · क्रिस्टल दुकान · खाने का ठेला · बैग · कार्ड बाइंडर · कार्ड डिस्प्ले · साइनपोस्ट · मेहमान · दिल · यात्रा · Mochi फल · पुरस्कार / इनाम
- ar: القائمة · المتجر · الإعدادات · الأهداف · زيّن · البيض · الآلات · المغامرة (وضع المغامرة) · إيقاف مؤقت · السابق / التالي · Mochi على الخريطة · Mochi المكررة · أرسل Mochi في رحلة · أعد ترتيب الأزرار على الشاشة · تسميات الأزرار · متجر البلورات · عربة الطعام · الحقيبة · ألبوم البطاقات · واجهة عرض البطاقات · لافتة الطريق · زائر · القلوب · رحلة · فاكهة Mochi · الجوائز / المكافآت
- ja: メニュー · ショップ · 設定 · 目標 · かざる · タマゴ · マシン · アドベンチャー (アドベンチャーモード) · ポーズ · まえへ / つぎへ · マップのMochi · ダブりMochi · Mochiを旅に出す · ボタンを画面に並べ直す · ボタンの文字 · クリスタルショップ · フードカート · バッグ · カードバインダー · カードディスプレイ · 道しるべ · お客さん · ハート · 旅 · Mochiフルーツ · アワード / ごほうび
- ko: 메뉴 · 상점 · 설정 · 목표 · 꾸미기 · 알 · 기계 · 모험 (모험 모드) · 일시정지 · 이전 / 다음 · 지도의 Mochi · 중복 Mochi · Mochi 여행 보내기 · 화면의 버튼 재배치 · 버튼 글자 · 크리스탈 상점 · 푸드 카트 · 가방 · 카드 바인더 · 카드 진열장 · 이정표 · 손님 · 하트 · 여행 · Mochi 열매 · 업적 / 보상 (village = 고향, so it never reads like 마을 = town)
- zh-CN: 菜单 · 商店 · 设置 · 目标 · 装饰 · 蛋 · 机器 · 冒险 (冒险模式) · 暂停 · 上一页 / 下一页 · 地图上的Mochi · 重复的Mochi · 派Mochi去旅行 · 重新排列屏幕上的按钮 · 按钮文字 · 水晶商店 · 美食车 · 背包 · 卡册 · 卡牌展示架 · 路标 · 来客 · 爱心 · 旅行 · Mochi果 · 奖项 / 奖励

Adventure "lands" (not the plots of a town): pl kraina, tr diyar, id negeri, hi देश; the other languages use one word for both.

## Story lines (data/isle.ts, data/lands.ts): rules used

Written 2026-12-23 while translating lines 218-1094. Input files: `s01a`-`s01d` and following in the scratch folder `i18n/in/`.

- **Names stay English inside the sentences:** people (Captain Coco, Chef Mango, Nana Pearl, Postmaster Pelly, Auntie Papaya, Drummer Kiwi, Finn, Old Shelly, Lily, Dabble, Mellow ...), places (Palm Village, Lagoon ...) and every keepsake that is written with capitals (Lucky Float, Golden Ladle, Lullaby Shell, Shell Whistle, Morning Dew Can, Lucky Drumsticks, Rainbow Wand, Wishing Net, Seagrass Straw ...), because the game shows them in English as "Keepsake: {0}". A gift written in small letters ("my spare goggles", "this compass") is translated.
- **"village"** must not be the word used for a Mochi town: es aldea (town = pueblo), da/nb landsby (town = by), sv by (town = stad), de Dorf, fr village, it villaggio, pt vila, nl dorp, fi kylä, pl wioska, cs vesnice, ru деревня, uk/bg село, tr köy, id desa, vi làng, th หมู่บ้าน, hi गाँव, ar قرية, ja 村, zh 村子; ko 마을 (same word as town, no better one).
- **pier** as in line 1756: de Steg, fr jetée, es muelle, it molo, pt píer, nl pier, sv brygga, da mole, nb brygge, fi laituri, pl pomost, cs molo, ru пирс, uk пірс, bg кей, tr iskele, id dermaga, vi cầu tàu, th ท่าเทียบเรือ, hi घाट, ar الرصيف, ja 桟橋, ko 부두, zh 码头.
- **The player has no gender.** Where a language marks it, the line is turned so it does not show: hi uses commands and "... दो न?" instead of future or "can you" forms, and replies such as "मैं साथ हूँ!", "मिल जाएँगी!"; ru/uk "Всегда пожалуйста!", "солнышко моё"; es "¡Un placer ayudar!"; cs "drž a táhni".
- **Who speaks:** Captain Coco, Chef Mango, Postmaster Pelly, Drummer Kiwi, Finn, Grandpa Basalt, Professor Hootle, Baron Bonbon are written as he; Nana Pearl, Auntie Papaya, Old Shelly, Lily, Nonna Flake, Queen Marina as she (my reading of the names; the pictures were not checked). Thai uses family words for the elders (ยาย, ป้า, ปู่) and เธอ for the player in speech; Japanese gives the elders わたし and soft endings, the young ones ぼく.
- A Mochi's one-line description (255-262 and the like) has no subject; in languages with gender the Mochi is "he" (de er/ihn, fr il/le, ru он).
- Chinese and Japanese keep a single "…" where English has one.
- "To Palm Village!" (345) is a toast at the feast, not a direction: de Auf ..., fr À ..., es ¡Por ...!, nl Op ..., sv/da/nb Skål for ..., ru/uk/bg За ..., ja ...にかんぱい, ko ...를 위하여, zh 敬....
- **the Great Clam** (a creature, she sings): de die Große Muschel, fr le Grand Coquillage, es la Gran Almeja, it la Grande Conchiglia, pt a Grande Ostra, nl de Grote Schelp, sv Stora Musslan, da Den Store Musling, nb Den store muslingen, fi Suuri Simpukka, pl Wielka Muszla, cs Velká Mušle, tr Büyük Midye, id Kerang Agung, vi Sò Lớn, ru Великая Ракушка, uk Велика Мушля, bg Голямата мида, th หอยกาบยักษ์, hi महा सीप, ar المحارة العظيمة, ja オオシャコガイ, ko 대왕조개, zh 大蚌.
- **lagoon** in small letters: Lagune/lagon/laguna/lagoa/lagune/lagun/laguuni/laguna/lagün/laguna/đầm phá/лагуна/ลากูน/लैगून/البحيرة/ラグーン/석호/泻湖. "Lagoon" with a capital is the place name and stays English.
- Animal calls: the frog and the duck use each language's own sound (de Quaak / Quak, fr Coâ / Coin, ru Ква / Кря, ja ケロ / グワッ, ko 개굴 / 꽥, zh 呱 / 嘎 ...).
